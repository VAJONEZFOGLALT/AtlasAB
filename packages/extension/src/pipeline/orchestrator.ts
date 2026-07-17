import type {
  FilterListManager,
  CompiledCosmeticRule,
  CompiledNetworkRule,
  ScoredRuleSet,
  ScoreProvider,
} from "@atlas/engine";
import {
  DEFAULT_FILTER_SOURCES,
  compileCosmeticRulesForDomain,
  compileNetworkRulesToDNR,
  optimizeRules,
  createHybridProvider,
  createStaticProvider,
  createDataDrivenProvider,
} from "@atlas/engine";
import type { InMemoryBackend } from "@atlas/storage";
import type { ReadinessInfo, ReadinessState } from "@atlas/core";

const COSMETIC_STORAGE_KEY = "atlas:cosmeticRules";
const CUSTOM_RULES_KEY = "atlas:customRules";

export interface PipelineOrchestrator {
  initialize(): Promise<PipelineReport>;
  updateAllFilters(): Promise<PipelineReport>;
  updateFilter(id: string): Promise<PipelineReport>;
  getCosmeticRulesForDomain(domain: string): CosmeticRulePayload[];
  getReport(): PipelineReport;
  getReadiness(): ReadinessInfo;
  onReadinessChange(cb: (info: ReadinessInfo) => void): () => void;
}

export interface PipelineReport {
  lists: ListReport[];
  totalNetworkRules: number;
  totalCosmeticRules: number;
  dnrRulesInstalled: number;
  initializationTimeMs: number;
  lastUpdateTime: number | null;
  errors: string[];
}

export interface ListReport {
  id: string;
  name: string;
  enabled: boolean;
  networkRules: number;
  cosmeticRules: number;
  ruleCount: number;
  lastUpdated: number | null;
  error: string | null;
}

export interface CosmeticRulePayload {
  selector: string;
  domain: string | null;
  action: "hide" | "remove";
  listId: string;
}

export function createPipelineOrchestrator(
  filterManager: FilterListManager,
  storage: InMemoryBackend,
  provider?: ScoreProvider,
): PipelineOrchestrator {
  let lastReport: PipelineReport | null = null;

  const MAX_DNR_RULES = 30_000;

  function getAllNetworkRules(): CompiledNetworkRule[] {
    const lists = filterManager.getLists();
    const rules: CompiledNetworkRule[] = [];
    for (const s of lists) {
      for (const r of s.compiledNetworkRules) {
        rules.push(r);
      }
    }
    return rules;
  }

  async function getCustomNetworkRules(): Promise<CompiledNetworkRule[]> {
    try {
      const customRaw = await storage.get<string[]>(CUSTOM_RULES_KEY);
      if (!customRaw || customRaw.length === 0) return [];
      return filterManager.compileCustomRules(customRaw);
    } catch {
      return [];
    }
  }

  async function getExistingDNRRuleIds(): Promise<number[]> {
    try {
      const existingRules = await chrome.declarativeNetRequest.getDynamicRules();
      return existingRules.map((r) => r.id);
    } catch {
      return [];
    }
  }

  async function syncDNR(): Promise<{
    installed: number;
    total: number;
    truncated: number;
    scored?: ScoredRuleSet;
  }> {
    const listRules = getAllNetworkRules();
    const customRules = await getCustomNetworkRules();
    const allRules = [...listRules, ...customRules];
    const total = allRules.length;

    if (total === 0) {
      const existingIds = await getExistingDNRRuleIds();
      if (existingIds.length > 0) {
        try {
          await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds: existingIds });
        } catch {
          // clearing failed — benign
        }
      }
      return { installed: 0, total: 0, truncated: 0 };
    }

    const activeProvider = provider ?? createHybridProvider([
      createStaticProvider(),
      createDataDrivenProvider(),
    ]);
    const scored = optimizeRules(allRules, activeProvider, MAX_DNR_RULES);

    const sortedRules = scored.scored.slice(0, MAX_DNR_RULES).map((s) => s.rule);

    const compiled = compileNetworkRulesToDNR(sortedRules);

    const rulesToInstall = compiled.rules;

    const existingDNRIds = await getExistingDNRRuleIds();

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: existingDNRIds,
      addRules: rulesToInstall as chrome.declarativeNetRequest.Rule[],
    });

    try {
      const activeRules = await chrome.declarativeNetRequest.getDynamicRules();
      const actualCount = activeRules.length;
      if (actualCount === 0) {
        console.warn("[DNR] Zero active rules after installation");
      } else if (actualCount !== rulesToInstall.length) {
        console.warn(`[DNR] Expected ${rulesToInstall.length} rules, got ${actualCount}`);
      }
    } catch {
      // DNR verification best-effort
    }

    return {
      installed: rulesToInstall.length,
      total,
      truncated: total > MAX_DNR_RULES ? total - MAX_DNR_RULES : 0,
      scored,
    };
  }

  async function persistCosmeticRules(): Promise<void> {
    const allRules = filterManager.getCompiledCosmeticRules();
    await storage.set(COSMETIC_STORAGE_KEY, allRules);
  }

  function getActiveCosmeticRulesForDomain(domain: string): CosmeticRulePayload[] {
    const allRules = filterManager.getCompiledCosmeticRules();
    const mapped = allRules.map((r) => ({
      id: `${r.listId}_${r.selector}`,
      selector: r.selector,
      domain: r.domain,
      action: r.action as "hide" | "remove",
      sourceListId: r.listId,
    })) as CompiledCosmeticRule[];
    const forDomain = compileCosmeticRulesForDomain(mapped, domain);
    return [
      ...forDomain.hide.map((r) => ({
        selector: r.selector,
        domain: r.domain,
        action: "hide" as const,
        listId: r.sourceListId,
      })),
      ...forDomain.remove.map((r) => ({
        selector: r.selector,
        domain: r.domain,
        action: "remove" as const,
        listId: r.sourceListId,
      })),
    ];
  }

  async function notifyActiveTabs(): Promise<void> {
    try {
      const tabs = await chrome.tabs.query({});
      for (const tab of tabs) {
        if (!tab.id || !tab.url) continue;
        try {
          const domain = new URL(tab.url).hostname;
          const rules = getActiveCosmeticRulesForDomain(domain);
          chrome.tabs.sendMessage(tab.id, {
            source: "atlas",
            type: "cosmeticRulesUpdate",
            rules,
            domain,
          }).catch(() => {
            // content script may not be injected yet
          });
        } catch {
          // ignore invalid URLs
        }
      }
    } catch {
      // tabs.query may fail
    }
  }

  function buildReport(
    startTime: number,
    errors: string[],
    dnrInstalled?: number,
  ): PipelineReport {
    const lists = filterManager.getLists().map((s) => ({
      id: s.source.id,
      name: s.source.name,
      enabled: s.source.enabled,
      networkRules: s.metadata.networkRuleCount,
      cosmeticRules: s.metadata.cosmeticRuleCount,
      ruleCount: s.metadata.ruleCount,
      lastUpdated: s.metadata.downloadTimestamp,
      error: s.metadata.error,
    }));

    const totalNetwork = lists.reduce((s, l) => s + l.networkRules, 0);
    const totalCosmetic = lists.reduce((s, l) => s + l.cosmeticRules, 0);

    const report: PipelineReport = {
      lists,
      totalNetworkRules: totalNetwork,
      totalCosmeticRules: totalCosmetic,
      dnrRulesInstalled: dnrInstalled ?? totalNetwork,
      initializationTimeMs: Date.now() - startTime,
      lastUpdateTime: Date.now(),
      errors,
    };

    lastReport = report;
    return report;
  }

  let _readinessState: ReadinessState = "starting";
  let _readinessProgress = 0;
  let _readinessErrors: string[] = [];
  let _phaseStorage = 0;
  let _phaseDownload = 0;
  let _phaseParse = 0;
  let _phaseOptimize = 0;
  let _phaseDNR = 0;
  let _phaseTotal = 0;
  let _listsTotal = 0;
  let _listsCompleted = 0;
  let _readinessListeners: Array<(info: ReadinessInfo) => void> = [];

  function setReadiness(
    state: ReadinessState,
    progress: number,
    extra?: Partial<ReadinessInfo>,
  ): void {
    _readinessState = state;
    _readinessProgress = progress;
    const info: ReadinessInfo = {
      state,
      progress,
      phaseTimes: {
        storage: _phaseStorage,
        download: _phaseDownload,
        parse: _phaseParse,
        optimize: _phaseOptimize,
        dnrInstall: _phaseDNR,
        totalStartup: _phaseTotal,
      },
      listsTotal: _listsTotal,
      listsCompleted: _listsCompleted,
      errors: _readinessErrors,
      ...extra,
    };
    for (const cb of _readinessListeners) {
      try { cb(info); } catch {
        // listener error — ignore
      }
    }
    chrome.runtime.sendMessage({ source: "atlas", type: "readinessUpdate", readiness: info }).catch(() => {});
  }

  let _startTimestamp = 0;

  return {
    getReadiness(): ReadinessInfo {
      return {
        state: _readinessState,
        progress: _readinessProgress,
        phaseTimes: {
          storage: _phaseStorage,
          download: _phaseDownload,
          parse: _phaseParse,
          optimize: _phaseOptimize,
          dnrInstall: _phaseDNR,
          totalStartup: _phaseTotal,
        },
        listsTotal: _listsTotal,
        listsCompleted: _listsCompleted,
        errors: _readinessErrors,
      };
    },

    onReadinessChange(cb: (info: ReadinessInfo) => void): () => void {
      _readinessListeners.push(cb);
      return () => {
        _readinessListeners = _readinessListeners.filter((l) => l !== cb);
      };
    },

    async initialize() {
      _startTimestamp = performance.now();
      _readinessErrors = [];
      const startTime = Date.now();
      const errors: string[] = [];
      const phaseStart = () => performance.now();
      let mark = phaseStart();

      _phaseStorage = 0;
      _phaseDownload = 0;
      _phaseParse = 0;
      _phaseOptimize = 0;
      _phaseDNR = 0;

      setReadiness("starting", 0);

      try {
        await filterManager.initialize();
        _phaseStorage = performance.now() - mark;
        mark = phaseStart();
      } catch (error) {
        _phaseStorage = performance.now() - mark;
        mark = phaseStart();
        errors.push(`Failed to initialize filter manager: ${error}`);
      }

      const existingLists = filterManager.getLists();
      _listsTotal = DEFAULT_FILTER_SOURCES.length;
      _listsCompleted = existingLists.filter((s) => s.metadata.error === null).length;

      if (existingLists.length === 0) {
        setReadiness("downloading", 10);
        for (let i = 0; i < DEFAULT_FILTER_SOURCES.length; i++) {
          const source = DEFAULT_FILTER_SOURCES[i]!;
          setReadiness("downloading", 10 + Math.round((i / DEFAULT_FILTER_SOURCES.length) * 30));
          try {
            await filterManager.addSource(source);
            _listsCompleted = i + 1;
          } catch (error) {
            errors.push(`Failed to add source ${source.id}: ${error}`);
          }
        }

        const autoEnableIds = ["fanboy-annoyances", "fanboy-social"];
        for (const list of filterManager.getLists()) {
          if (autoEnableIds.includes(list.source.id)) {
            list.source.enabled = true;
          }
        }

        _phaseDownload = performance.now() - mark;
        mark = phaseStart();
        setReadiness("parsing", 50);
      } else {
        setReadiness("parsing", 50);
      }

      setReadiness("optimizing", 65);
      const optMark = performance.now();

      let dnrResult: { installed: number; total: number; truncated: number } | null = null;
      try {
        dnrResult = await syncDNR();
        _phaseOptimize = performance.now() - optMark;
      } catch (error) {
        _phaseOptimize = performance.now() - optMark;
        errors.push(`Failed to sync DNR rules: ${error}`);
      }

      setReadiness("installing", 85);
      const dnrMark = performance.now();

      _phaseDNR = performance.now() - dnrMark;

      try {
        await persistCosmeticRules();
      } catch (error) {
        errors.push(`Failed to persist cosmetic rules: ${error}`);
      }

      _phaseTotal = performance.now() - _startTimestamp;
      setReadiness("ready", 100);

      return buildReport(startTime, errors, dnrResult?.installed);
    },

    async updateAllFilters() {
      const startTime = Date.now();
      const errors: string[] = [];
      let dnrInstalled: number | undefined;

      try {
        await filterManager.updateAll();
      } catch (error) {
        errors.push(`Filter update failed: ${error}`);
      }

      try {
        const result = await syncDNR();
        dnrInstalled = result.installed;
      } catch (error) {
        errors.push(`DNR sync failed: ${error}`);
      }

      try {
        await persistCosmeticRules();
        await notifyActiveTabs();
      } catch (error) {
        errors.push(`Cosmetic rule sync failed: ${error}`);
      }

      const report = buildReport(startTime, errors, dnrInstalled);
      return report;
    },

    async updateFilter(id: string) {
      const startTime = Date.now();
      const errors: string[] = [];
      let dnrInstalled: number | undefined;

      try {
        await filterManager.updateList(id);
      } catch (error) {
        errors.push(`Update failed for ${id}: ${error}`);
      }

      try {
        const result = await syncDNR();
        dnrInstalled = result.installed;
      } catch (error) {
        errors.push(`DNR sync failed: ${error}`);
      }

      try {
        await persistCosmeticRules();
        await notifyActiveTabs();
      } catch (error) {
        errors.push(`Cosmetic sync failed: ${error}`);
      }

      return buildReport(startTime, errors, dnrInstalled);
    },

    getCosmeticRulesForDomain(domain: string) {
      return getActiveCosmeticRulesForDomain(domain);
    },

    getReport() {
      if (lastReport) return lastReport;
      const lists = filterManager.getLists().map((s) => ({
        id: s.source.id,
        name: s.source.name,
        enabled: s.source.enabled,
        networkRules: s.metadata.networkRuleCount,
        cosmeticRules: s.metadata.cosmeticRuleCount,
        ruleCount: s.metadata.ruleCount,
        lastUpdated: s.metadata.downloadTimestamp,
        error: s.metadata.error,
      }));
      return {
        lists,
        totalNetworkRules: lists.reduce((s, l) => s + l.networkRules, 0),
        totalCosmeticRules: lists.reduce((s, l) => s + l.cosmeticRules, 0),
        dnrRulesInstalled: 0,
        initializationTimeMs: 0,
        lastUpdateTime: null,
        errors: [] as string[],
      };
    },
  };
}
