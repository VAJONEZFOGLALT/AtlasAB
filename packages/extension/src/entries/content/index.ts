import {
  createCosmeticFilteringEngine,
  createCosmeticContentBridge,
  readRulesFromBackground,
  enterPickerMode,
  exitPickerMode,
  saveCustomCosmeticRule,
  applyCustomCosmeticRule,
  loadAndApplyCustomCosmeticRules,
} from "@atlas/engine";

async function initialize(): Promise<void> {
  const domain = window.location.hostname;

  const engine = createCosmeticFilteringEngine({
    observeMutations: true,
    mutationThrottleMs: 250,
  });

  const bridge = createCosmeticContentBridge(engine);

  try {
    const rules = await readRulesFromBackground();
    if (rules.length > 0) {
      engine.setSiteRules(domain, rules);
    }
  } catch {
    // background worker may not be available
  }

  bridge.activate(domain);

  await loadAndApplyCustomCosmeticRules();

  chrome.runtime.onMessage.addListener((message) => {
    if (typeof message !== "object" || message === null) return;

    const msg = message as Record<string, unknown>;

    if (msg.source === "atlas") {
      if (msg.type === "cosmeticRulesUpdate") {
        const rules = msg.rules as Array<{
          selector: string;
          domain: string | null;
          action: string;
          listId: string;
        }>;

        if (rules && Array.isArray(rules)) {
          const mapped = rules.map((r) => ({
            id: `cosmetic_${r.listId}_${r.selector}`,
            selector: r.selector,
            domain: r.domain,
            action: r.action as "hide" | "remove",
            listId: r.listId,
          }));

          bridge.updateRules(domain, mapped);
        }
      } else if (msg.type === "enterPickerMode") {
        enterPickerMode({
          onSelect: async (selector: string) => {
            await saveCustomCosmeticRule(selector);
            applyCustomCosmeticRule(selector);
            exitPickerMode();
          },
          onCancel: () => {
            exitPickerMode();
          },
        });
      } else if (msg.type === "exitPickerMode") {
        exitPickerMode();
      }
    }
  });

  window.addEventListener("beforeunload", () => {
    bridge.destroy();
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initialize);
} else {
  initialize();
}
