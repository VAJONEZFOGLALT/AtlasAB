import type { CosmeticFilterRule } from "./rules";
import { buildHideStyleSheet, buildRemoveStyleSheet } from "./rules";
import { createDOMPatcher } from "./patcher";
import type { ScriptletRule } from "../filters/types";
import { generateScriptletCode } from "./scriptlets";

export interface CosmeticFilteringEngineConfig {
  maxSelectorsPerBatch: number;
  observeMutations: boolean;
  mutationThrottleMs: number;
  enabled: boolean;
}

export interface SiteOverrides {
  disabledDomains: Set<string>;
}

export interface CosmeticFilteringEngine {
  initialize(): void;
  setSiteRules(domain: string, rules: CosmeticFilterRule[]): void;
  setScriptletRules(domain: string, rules: ScriptletRule[]): void;
  getScriptletRules(domain: string): ScriptletRule[];
  applyForDomain(domain: string): void;
  removeForDomain(domain: string): void;
  setEnabled(domain: string, enabled: boolean): void;
  isEnabled(domain: string): boolean;
  clearCache(): void;
  getAppliedCount(): number;
}

const DEFAULT_CONFIG: CosmeticFilteringEngineConfig = {
  maxSelectorsPerBatch: 200,
  observeMutations: true,
  mutationThrottleMs: 250,
  enabled: true,
};

export function createCosmeticFilteringEngine(
  config: Partial<CosmeticFilteringEngineConfig> = {},
): CosmeticFilteringEngine {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const siteRules = new Map<string, CosmeticFilterRule[]>();
  const siteScriptletRules = new Map<string, ScriptletRule[]>();
  const siteEnabled = new Map<string, boolean>();
  const appliedDomains = new Set<string>();
  let patcher: ReturnType<typeof createDOMPatcher> | null = null;
  let appliedCount = 0;

  function getEffectiveRules(domain: string): CosmeticFilterRule[] {
    const rules = siteRules.get(domain) ?? [];
    const parentDomain = domain.split(".").slice(-2).join(".");
    const parentRules = parentDomain !== domain ? siteRules.get(parentDomain) ?? [] : [];
    return [...parentRules, ...rules];
  }

  function getEffectiveScriptletRules(domain: string): ScriptletRule[] {
    const rules = siteScriptletRules.get(domain) ?? [];
    const parentDomain = domain.split(".").slice(-2).join(".");
    const parentRules = parentDomain !== domain ? siteScriptletRules.get(parentDomain) ?? [] : [];
    return [...parentRules, ...rules];
  }

  return {
    initialize() {
      if (typeof document === "undefined") return;
      patcher = createDOMPatcher({
        mutationThrottleMs: cfg.mutationThrottleMs,
        observeMutations: cfg.observeMutations,
      });
    },

    setSiteRules(domain, rules) {
      siteRules.set(domain, rules);
    },

    setScriptletRules(domain, rules) {
      siteScriptletRules.set(domain, rules);
    },

    getScriptletRules(domain) {
      return getEffectiveScriptletRules(domain);
    },

    applyForDomain(domain) {
      if (!cfg.enabled) return;
      if ((siteEnabled.get(domain) ?? true) === false) return;
      if (appliedDomains.has(domain)) return;

      const rules = getEffectiveRules(domain);
      if (rules.length === 0) return;

      if (!patcher) {
        if (typeof document !== "undefined") {
          patcher = createDOMPatcher({
            mutationThrottleMs: cfg.mutationThrottleMs,
            observeMutations: cfg.observeMutations,
          });
        } else {
          return;
        }
      }

      const hideRules = rules.filter((r) => r.action === "hide");
      const removeRules = rules.filter((r) => r.action === "remove");
      const injectRules = rules.filter((r) => r.action === "inject");

      const hideCSS = buildHideStyleSheet(hideRules);
      const removeCSS = buildRemoveStyleSheet(removeRules);

      if (hideCSS) {
        patcher.injectStyleSheet(hideCSS, `atlas-hide-${domain}`);
      }
      if (removeCSS) {
        patcher.injectStyleSheet(removeCSS, `atlas-remove-${domain}`);
      }

      for (const rule of removeRules) {
        const count = patcher.removeElements(rule.selector);
        appliedCount += count;
      }

      for (const rule of injectRules) {
        if (rule.script) {
          patcher.injectScript(rule.script);
          appliedCount++;
        }
      }

      const scriptletRules = getEffectiveScriptletRules(domain);
      for (const sr of scriptletRules) {
        const code = generateScriptletCode(sr.scriptletName, sr.args);
        if (code) {
          patcher.injectScript(code);
          appliedCount++;
        }
      }

      appliedDomains.add(domain);
    },

    removeForDomain(domain) {
      appliedDomains.delete(domain);
      if (typeof document === "undefined") return;
      const styleIds = [`atlas-hide-${domain}`, `atlas-remove-${domain}`];
      for (const id of styleIds) {
        const el = document.getElementById(id);
        if (el) el.remove();
      }
    },

    setEnabled(domain, enabled) {
      siteEnabled.set(domain, enabled);
      if (enabled) {
        this.applyForDomain(domain);
      } else {
        this.removeForDomain(domain);
      }
    },

    isEnabled(domain) {
      return siteEnabled.get(domain) ?? true;
    },

    clearCache() {
      siteRules.clear();
      siteScriptletRules.clear();
      siteEnabled.clear();
      appliedDomains.clear();
      appliedCount = 0;
    },

    getAppliedCount() {
      return appliedCount;
    },
  };
}
