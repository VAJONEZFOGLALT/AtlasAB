import type { EventBus } from "../events";
import { EventType } from "../events";

const DNR_POLL_STORAGE_KEY = "atlas:dnr:lastPollTime";
const DNR_POLL_INTERVAL_MS = 3000;

export interface DNRRequestSource {
  initialize(): void;
  destroy(): void;
}

export function createDNRRequestSource(
  eventBus: EventBus,
  sessionStorage?: chrome.storage.StorageArea,
): DNRRequestSource {
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  let lastPollTime = 0;
  let initialized = false;
  const storage = sessionStorage ?? chrome.storage.session;

  async function loadLastPollTime(): Promise<void> {
    try {
      const stored = await storage.get(DNR_POLL_STORAGE_KEY);
      if (stored?.[DNR_POLL_STORAGE_KEY]) {
        lastPollTime = stored[DNR_POLL_STORAGE_KEY];
      }
    } catch {
      // session storage may not be available
    }
  }

  async function persistLastPollTime(): Promise<void> {
    try {
      await storage.set({ [DNR_POLL_STORAGE_KEY]: lastPollTime });
    } catch {
      // session storage best-effort
    }
  }

  function pollMatchedRules(): void {
    try {
      chrome.declarativeNetRequest.getMatchedRules(
        { minTimeStamp: lastPollTime },
        (result) => {
          if (!result?.rulesMatchedInfo) return;
          const now = Date.now();
          lastPollTime = now;
          persistLastPollTime();
          for (const info of result.rulesMatchedInfo) {
            if (!info.rule || !info.tabId) continue;
              eventBus.emit(EventType.RuleMatched, {
                ruleId: `dnr_${info.rule.ruleId}`,
                ruleListId: info.rule.rulesetId,
                url: "",
                category: "other",
                tabId: info.tabId,
                timestamp: now,
              });
          }
        },
      );
    } catch {
      // DNR polling may not be available
    }
  }

  return {
    async initialize() {
      if (initialized) return;
      initialized = true;
      await loadLastPollTime();
      pollMatchedRules();
      pollTimer = setInterval(pollMatchedRules, DNR_POLL_INTERVAL_MS);
    },

    destroy() {
      if (pollTimer !== null) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    },
  };
}
