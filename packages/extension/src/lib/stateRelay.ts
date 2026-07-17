import type { BlockingStats, ActivityEntry } from "@atlas/core";

export interface PipelineReportPayload {
  lists: Array<{
    id: string;
    name: string;
    enabled: boolean;
    networkRules: number;
    cosmeticRules: number;
    ruleCount: number;
    lastUpdated: number | null;
    error: string | null;
  }>;
  totalNetworkRules: number;
  totalCosmeticRules: number;
  dnrRulesInstalled: number;
  lastUpdateTime: number | null;
  errors: string[];
}

export interface RelayState {
  stats: BlockingStats;
  activity: ActivityEntry[];
  pipeline?: PipelineReportPayload;
}

export interface RelaySubscription {
  onUpdate: (state: RelayState) => void;
  onError?: (error: Error) => void;
}

export function createStateRelay() {
  let pollTimer: ReturnType<typeof setInterval> | null = null;
  const subscribers = new Set<RelaySubscription>();
  let lastState: RelayState | null = null;

  async function fetchState(): Promise<RelayState> {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage(
          { source: "atlas", type: "getState" },
          (response) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
              return;
            }
            if (
              response &&
              typeof response === "object" &&
              (response as Record<string, unknown>).source === "atlas"
            ) {
              const payload = (response as Record<string, unknown>)
                .payload as RelayState;
              resolve(payload);
            } else {
              reject(new Error("Invalid response from background"));
            }
          },
        );
      } catch (error) {
        reject(error);
      }
    });
  }

  function notifySubscribers(state: RelayState): void {
    for (const sub of subscribers) {
      try {
        sub.onUpdate(state);
      } catch (error) {
        sub.onError?.(error instanceof Error ? error : new Error(String(error)));
      }
    }
  }

  return {
    subscribe(subscription: RelaySubscription): () => void {
      subscribers.add(subscription);

      if (lastState) {
        subscription.onUpdate(lastState);
      }

      fetchState()
        .then((state) => {
          if (state && (!lastState || lastState.stats.totalBlocked !== state.stats.totalBlocked || state.activity.length !== lastState.activity.length)) {
            lastState = state;
            notifySubscribers(state);
          }
        })
        .catch(() => {});

      if (!pollTimer) {
        pollTimer = setInterval(async () => {
          try {
            const state = await fetchState();
            if (
              !lastState ||
              lastState.stats.totalBlocked !== state.stats.totalBlocked ||
              state.activity.length !== lastState.activity.length
            ) {
              lastState = state;
              notifySubscribers(state);
            }
          } catch {
            // polling error — background worker may not be ready
          }
        }, 2000);
      }

      return () => {
        subscribers.delete(subscription);
        if (subscribers.size === 0 && pollTimer !== null) {
          clearInterval(pollTimer);
          pollTimer = null;
        }
      };
    },

    async fetchPipelineReport(): Promise<PipelineReportPayload> {
      return new Promise((resolve, reject) => {
        try {
          chrome.runtime.sendMessage(
            { source: "atlas", type: "getPipelineReport" },
            (response) => {
              if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
                return;
              }
              if (response && (response as Record<string, unknown>).source === "atlas") {
                resolve((response as Record<string, unknown>).report as PipelineReportPayload);
              } else {
                reject(new Error("Invalid response"));
              }
            },
          );
        } catch (error) {
          reject(error);
        }
      });
    },

    async refresh(): Promise<RelayState> {
      const [state, pipelineReport] = await Promise.all([
        fetchState(),
        this.fetchPipelineReport().catch(() => undefined),
      ]);
      const merged = { ...state, pipeline: pipelineReport };
      lastState = merged;
      notifySubscribers(merged);
      return merged;
    },

    destroy() {
      if (pollTimer !== null) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      subscribers.clear();
      lastState = null;
    },
  };
}
