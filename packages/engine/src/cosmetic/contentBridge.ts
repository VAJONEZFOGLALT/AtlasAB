import type { CosmeticFilteringEngine } from "./engine";
import type { CosmeticFilterRule } from "./rules";

export interface CosmeticContentBridge {
  activate(domain: string): void;
  deactivate(domain: string): void;
  updateRules(domain: string, rules: CosmeticFilterRule[]): void;
  destroy(): void;
}

export function createCosmeticContentBridge(
  engine: CosmeticFilteringEngine,
): CosmeticContentBridge {
  let currentDomain: string | null = null;

  return {
    activate(domain) {
      currentDomain = domain;
      engine.initialize();
      engine.applyForDomain(domain);
    },

    deactivate(domain) {
      engine.removeForDomain(domain);
      currentDomain = null;
    },

    updateRules(domain, rules) {
      engine.setSiteRules(domain, rules);
      if (domain === currentDomain) {
        engine.removeForDomain(domain);
        engine.applyForDomain(domain);
      }
    },

    destroy() {
      if (currentDomain) {
        engine.removeForDomain(currentDomain);
      }
    },
  };
}

export function readRulesFromBackground(): Promise<CosmeticFilterRule[]> {
  return new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage(
        { source: "atlas", type: "getCosmeticRules", domain: window.location.hostname },
        (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }
          if (response && typeof response === "object") {
            resolve((response as Record<string, unknown>).rules as CosmeticFilterRule[] ?? []);
          } else {
            resolve([]);
          }
        },
      );
    } catch {
      resolve([]);
    }
  });
}
