import type {
  FilterListSource,
  FilterListState,
  FilterListMetadata,
  FilterListDownloadResult,
  ParseResult,
  CompiledNetworkRule,
} from "./types";
import { parseFilterList } from "./parser";
import type { FilterListDownloader } from "./downloader";
import { createHttpDownloader } from "./downloader";
import type { StorageBackend } from "@atlas/storage";

export interface FilterListManager {
  initialize(): Promise<void>;
  getLists(): FilterListState[];
  getList(id: string): FilterListState | undefined;
  addSource(source: FilterListSource): Promise<void>;
  removeSource(id: string): Promise<void>;
  updateList(id: string): Promise<FilterListMetadata>;
  updateAll(): Promise<FilterListMetadata[]>;
  getCompiledNetworkRules(): NetworkRulesForDNR[];
  getCompiledCosmeticRules(): CosmeticRulesForPage[];
  getTotalRuleCount(): number;
  getParseStats(): { totalLines: number; networkRules: number; cosmeticRules: number; exceptions: number; };
  compileCustomRules(rules: string[]): CompiledNetworkRule[];
}

export interface NetworkRulesForDNR {
  pattern: string;
  domain?: string;
}

export interface CosmeticRulesForPage {
  selector: string;
  domain: string | null;
  action: "hide" | "remove";
  listId: string;
}

const STORAGE_KEY_RULES = "atlas:filterLists";

export function createFilterListManager(
  storage: StorageBackend,
  downloader?: FilterListDownloader,
): FilterListManager {
  const state = new Map<string, FilterListState>();
  const activeSources: FilterListSource[] = [];
  const dl = downloader ?? createHttpDownloader();

  function buildMetadata(
    source: FilterListSource,
    parseResult: ParseResult | null,
    downloadResult: FilterListDownloadResult | null,
    parseTimeMs: number,
  ): FilterListMetadata {
    return {
      id: source.id,
      name: source.name,
      url: source.url,
      version: null,
      ruleCount: parseResult
        ? parseResult.networkRules.length + parseResult.cosmeticRules.length
        : 0,
      networkRuleCount: parseResult?.networkRules.length ?? 0,
      cosmeticRuleCount: parseResult?.cosmeticRules.length ?? 0,
      exceptionCount: parseResult?.stats.exceptions ?? 0,
      downloadTimestamp: downloadResult?.success ? Date.now() : null,
      checksum: downloadResult?.checksum ?? null,
      parseTimeMs,
      error: downloadResult?.error ?? (parseResult ? null : "No data"),
    };
  }

  function createState(
    source: FilterListSource,
    rawContent: string | null,
    parseResult: ParseResult | null,
    downloadResult: FilterListDownloadResult | null,
    parseTimeMs: number,
  ): FilterListState {
    return {
      source,
      metadata: buildMetadata(source, parseResult, downloadResult, parseTimeMs),
      rawContent,
      compiledNetworkRules: parseResult?.networkRules ?? [],
      compiledCosmeticRules: parseResult?.cosmeticRules ?? [],
      lastApplied: downloadResult?.success ? Date.now() : null,
    };
  }

  async function persist(): Promise<void> {
    const serializable = Array.from(state.values()).map((s) => ({
      source: s.source,
      metadata: s.metadata,
      compiledNetworkRules: s.compiledNetworkRules,
      compiledCosmeticRules: s.compiledCosmeticRules,
      lastApplied: s.lastApplied,
    }));
    await storage.set(STORAGE_KEY_RULES, serializable as never);
  }

  function validateStoredState(raw: unknown): raw is Array<Record<string, unknown>> {
    if (!Array.isArray(raw)) return false;
    return raw.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        "source" in item &&
        "metadata" in item,
    );
  }

  const MAX_DOWNLOAD_RETRIES = 3;
  const RETRY_BASE_DELAY_MS = 1_000;

  async function downloadWithRetry(
    url: string,
    etag?: string | null,
    attempt: number = 1,
  ): Promise<FilterListDownloadResult> {
    const result = await dl.download(url, etag);
    if (result.success || result.statusCode === 304 || attempt >= MAX_DOWNLOAD_RETRIES) {
      return result;
    }
    const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
    await new Promise((r) => setTimeout(r, delay));
    return downloadWithRetry(url, etag, attempt + 1);
  }

  async function downloadAndParse(
    source: FilterListSource,
    etag?: string | null,
  ): Promise<{ state: FilterListState; download: FilterListDownloadResult }> {
    const downloadResult = await downloadWithRetry(source.url, etag);

    if (!downloadResult.success || !downloadResult.content) {
      const existing = state.get(source.id);
      if (existing) {
        return {
          state: {
            ...existing,
            metadata: { ...existing.metadata, error: downloadResult.error },
          },
          download: downloadResult,
        };
      }
      return {
        state: createState(source, null, null, downloadResult, 0),
        download: downloadResult,
      };
    }

    let parseResult: ParseResult | null = null;
    let parseTimeMs = 0;

    if (downloadResult.content) {
      parseResult = parseFilterList(downloadResult.content, source.id);
      parseTimeMs = 0;
    }

    const newState = createState(
      source,
      downloadResult.content ?? null,
      parseResult,
      downloadResult,
      parseTimeMs,
    );

    return { state: newState, download: downloadResult };
  }

  return {
    async initialize() {
      const stored = await storage.get<unknown>(STORAGE_KEY_RULES);
      state.clear();
      activeSources.length = 0;

      if (validateStoredState(stored)) {
        for (const entry of stored) {
          const s = entry as unknown as FilterListState;
          state.set(s.source.id, s);
          activeSources.push(s.source);
        }
      }
    },

    getLists() {
      return Array.from(state.values());
    },

    getList(id) {
      return state.get(id);
    },

    async addSource(source) {
      activeSources.push(source);
      const { state: newState } = await downloadAndParse(source);
      state.set(source.id, newState);
      await persist();
    },

    async removeSource(id) {
      state.delete(id);
      const idx = activeSources.findIndex((s) => s.id === id);
      if (idx >= 0) activeSources.splice(idx, 1);
      await persist();
    },

    async updateList(id) {
      const existing = state.get(id);
      if (!existing) throw new Error(`List ${id} not found`);

      const { state: newState } = await downloadAndParse(
        existing.source,
        existing.metadata.checksum ? `"${existing.metadata.checksum}"` : null,
      );

      state.set(id, newState);
      await persist();
      return newState.metadata;
    },

    async updateAll() {
      const results: FilterListMetadata[] = [];
      for (const source of activeSources) {
        if (!source.enabled) continue;
        try {
          const metadata = await this.updateList(source.id);
          results.push(metadata);
        } catch (error) {
          const existing = state.get(source.id);
          if (existing) {
            results.push({
              ...existing.metadata,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }
      }
      return results;
    },

    getCompiledNetworkRules() {
      const rules: NetworkRulesForDNR[] = [];
      for (const s of state.values()) {
        for (const r of s.compiledNetworkRules) {
          if (r.isException) continue;
          rules.push({
            pattern: r.pattern,
            domain: r.domain ?? undefined,
          });
        }
      }
      return rules;
    },

    getCompiledCosmeticRules() {
      const rules: CosmeticRulesForPage[] = [];
      for (const s of state.values()) {
        for (const r of s.compiledCosmeticRules) {
          if (r.action === "exception") continue;
          rules.push({
            selector: r.selector,
            domain: r.domain,
            action: r.action,
            listId: r.sourceListId,
          });
        }
      }
      return rules;
    },

    getTotalRuleCount() {
      let count = 0;
      for (const s of state.values()) {
        count += s.metadata.ruleCount;
      }
      return count;
    },

    compileCustomRules(rules: string[]): CompiledNetworkRule[] {
      const compiled: CompiledNetworkRule[] = [];
      for (let i = 0; i < rules.length; i++) {
        const line = rules[i]!;
        const result = parseFilterList(line, "custom");
        for (const r of result.networkRules) {
          compiled.push(r);
        }
      }
      return compiled;
    },

    getParseStats() {
      let totalLines = 0;
      let networkRules = 0;
      let cosmeticRules = 0;
      let exceptions = 0;

      for (const s of state.values()) {
        totalLines += s.metadata.ruleCount;
        networkRules += s.metadata.networkRuleCount;
        cosmeticRules += s.metadata.cosmeticRuleCount;
        exceptions += s.metadata.exceptionCount;
      }

      return { totalLines, networkRules, cosmeticRules, exceptions };
    },
  };
}
