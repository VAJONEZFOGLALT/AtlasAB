import type { EventBus, BlockingCategory } from "../events";
import { EventType } from "../events";
import type { RequestType, TrackerType } from "../events";
import { classifyRequest } from "../engine/classifier";
import { createCNAMEChecker, isKnownCNAMETracker } from "../detect";

interface ObservedRequest {
  requestId: string;
  url: string;
  domain: string;
  type: RequestType;
  sourceDomain: string;
  timestamp: number;
}

export interface ExtensionBridge {
  initialize(): Promise<void>;
  destroy(): void;
}

const MAX_OBSERVED_PER_TAB = 50;
const OBSERVED_EXPIRY_MS = 30_000;

export function createExtensionBridge(
  eventBus: EventBus,
): ExtensionBridge {
  const tabDomains = new Map<number, string>();
  const observedRequests = new Map<number, ObservedRequest[]>();
  let initialized = false;
  let webRequestAvailable = false;
  let unsubscribeRuleMatched: (() => void) | null = null;

  const cnameChecker = createCNAMEChecker({
    onDetected(result) {
      // eslint-disable-next-line no-console
      console.log(
        `[CNAME] Cloaked tracker detected: ${result.domain} -> ${result.canonicalName}`);
    },
  });

  function pruneObserved(tabId: number): void {
    const requests = observedRequests.get(tabId);
    if (!requests) return;
    const cutoff = Date.now() - OBSERVED_EXPIRY_MS;
    const filtered = requests.filter((r) => r.timestamp >= cutoff);
    if (filtered.length === 0) {
      observedRequests.delete(tabId);
    } else {
      observedRequests.set(tabId, filtered);
    }
  }

  function addObservedRequest(tabId: number, req: ObservedRequest): void {
    let requests = observedRequests.get(tabId);
    if (!requests) {
      requests = [];
      observedRequests.set(tabId, requests);
    }
    requests.unshift(req);
    if (requests.length > MAX_OBSERVED_PER_TAB) {
      requests.length = MAX_OBSERVED_PER_TAB;
    }
  }

  function getObservedForTab(tabId: number): ObservedRequest | null {
    const requests = observedRequests.get(tabId);
    if (!requests || requests.length === 0) return null;
    return requests[0]!;
  }

  function handleBeforeRequest(
    details: chrome.webRequest.WebRequestBodyDetails,
  ): void {
    if (details.tabId === -1) return;

    const sourceDomain = tabDomains.get(details.tabId);
    const type = mapRequestType(details.type);
    const domain = extractDomain(details.url);
    if (!domain) return;

    const observed: ObservedRequest = {
      requestId: `req_${details.requestId}`,
      url: details.url,
      domain,
      type,
      sourceDomain: sourceDomain ?? "unknown",
      timestamp: Date.now(),
    };

    addObservedRequest(details.tabId, observed);

    checkCNAMECloaking(observed).catch(() => {});

    const classification = classifyRequest(details.url, type);
    if (classification.confidence >= CONFIDENCE_THRESHOLD_TRACKER) {
      const basePayload = {
        requestId: observed.requestId,
        url: details.url,
        domain,
        sourceDomain: sourceDomain ?? "unknown",
        ruleId: "dnr_classifier",
        timestamp: Date.now(),
      };
      switch (classification.category) {
        case "ad":
          eventBus.emit(EventType.AdBlocked, basePayload);
          break;
        case "tracker":
          eventBus.emit(EventType.TrackerBlocked, {
            ...basePayload,
            trackerType: classification.trackerType ?? "unknown",
          });
          break;
        case "social":
          eventBus.emit(EventType.SocialBlocked, basePayload);
          break;
      }
    }
  }

  function handleBeforeRequestBlocking(
    details: chrome.webRequest.WebRequestBodyDetails,
  ): chrome.webRequest.BlockingResponse | undefined {
    if (details.tabId === -1) return;

    const sourceDomain = tabDomains.get(details.tabId);
    const type = mapRequestType(details.type);
    const domain = extractDomain(details.url);
    if (!domain) return;

    const classification = classifyRequest(details.url, type);
    if (classification.confidence >= CONFIDENCE_THRESHOLD_TRACKER) {
      const basePayload = {
        requestId: `ff_block_${details.requestId}`,
        url: details.url,
        domain,
        sourceDomain: sourceDomain ?? "unknown",
        ruleId: "ff_webrequest_blocker",
        timestamp: Date.now(),
      };
      const payload = {
        ...basePayload,
        type,
        ruleListId: "firefox_blocking",
        category: classification.category as BlockingCategory,
      };
      eventBus.emit(EventType.RequestBlocked, payload);

      return { cancel: true };
    }
  }

  async function checkCNAMECloaking(req: ObservedRequest): Promise<void> {
    const domain = req.domain;
    if (!domain) return;

    const knownTracker = isKnownCNAMETracker(domain);
    if (knownTracker) {
      eventBus.emit(EventType.TrackerBlocked, {
        requestId: req.requestId,
        url: req.url,
        domain,
        sourceDomain: req.sourceDomain,
        trackerType: knownTracker.trackerType as TrackerType,
        ruleId: "cname_inline",
        timestamp: Date.now(),
      });
      return;
    }

    try {
      const result = await cnameChecker.resolve(domain);
      if (result && result.isTracked) {
        eventBus.emit(EventType.TrackerBlocked, {
          requestId: req.requestId,
          url: req.url,
          domain,
          sourceDomain: req.sourceDomain,
          trackerType: (result.tracker?.trackerType ?? "unknown") as TrackerType,
          ruleId: `cname_${result.canonicalName}`,
          timestamp: Date.now(),
        });
      }
    } catch {
      // DNS resolution failure — non-critical
    }
  }

  function handleRuleMatched(event: {
    payload: { ruleId: string; ruleListId: string; tabId: number; url: string; category: string; timestamp: number };
  }): void {
    const { tabId, category } = event.payload;
    if (tabId === -1) return;

    pruneObserved(tabId);

    const observed = getObservedForTab(tabId);
    if (!observed) return;

    eventBus.emit(EventType.RequestBlocked, {
      requestId: observed.requestId,
      url: observed.url,
      domain: observed.domain,
      type: observed.type,
      sourceDomain: observed.sourceDomain,
      ruleId: event.payload.ruleId,
      ruleListId: event.payload.ruleListId,
      category: category as RequestBlockedCategory,
      timestamp: Date.now(),
    });
  }

  function handleTabUpdated(
    _tabId: number,
    changeInfo: chrome.tabs.TabChangeInfo,
    tab: chrome.tabs.Tab,
  ): void {
    if (tab.url) {
      const domain = extractDomain(tab.url);
      if (domain) {
        tabDomains.set(tab.id ?? 0, domain);
        if (changeInfo.status === "loading") {
          eventBus.emit(EventType.WebsiteLoaded, {
            url: tab.url,
            domain,
            timestamp: Date.now(),
          });
        }
      }
    }
  }

  function handleTabRemoved(tabId: number): void {
    tabDomains.delete(tabId);
    observedRequests.delete(tabId);
    eventBus.emit(EventType.WebsiteUnloaded, {
      url: "",
      domain: "",
      timestamp: Date.now(),
    });
  }

  function handleTabReplaced(addedTabId: number, _removedTabId: number): void {
    tabDomains.delete(addedTabId);
    observedRequests.delete(addedTabId);
  }

  return {
    async initialize() {
      if (initialized) return;
      initialized = true;

      webRequestAvailable =
        typeof chrome !== "undefined" &&
        typeof chrome.webRequest !== "undefined" &&
        typeof chrome.webRequest.onBeforeRequest !== "undefined";

      if (webRequestAvailable) {
        // Firefox MV3 supports "blocking" — use it for stronger blocking
        try {
          chrome.webRequest.onBeforeRequest.addListener(
            handleBeforeRequestBlocking,
            { urls: ["<all_urls>"] },
            ["blocking"],
          );
        } catch {
          // blocking not supported (Chrome MV3) — fall back to passive observation
          chrome.webRequest.onBeforeRequest.addListener(
            handleBeforeRequest,
            { urls: ["<all_urls>"] },
            [],
          );
        }
      }

      unsubscribeRuleMatched = eventBus.on(EventType.RuleMatched, (event) => {
        handleRuleMatched(event as { payload: { ruleId: string; ruleListId: string; tabId: number; url: string; category: string; timestamp: number } });
      });

      chrome.tabs.onUpdated.addListener(handleTabUpdated);
      chrome.tabs.onRemoved.addListener(handleTabRemoved);
      chrome.tabs.onReplaced.addListener(handleTabReplaced);

      try {
        const tabs = await chrome.tabs.query({});
        for (const tab of tabs) {
          if (tab.id && tab.url) {
            const domain = extractDomain(tab.url);
            if (domain) tabDomains.set(tab.id, domain);
          }
        }
      } catch {
        // tab query may fail during early startup — domains will be populated
        // on first tab update event
      }
    },

    destroy() {
      if (webRequestAvailable) {
        try {
          chrome.webRequest.onBeforeRequest.removeListener(handleBeforeRequestBlocking);
        } catch {
          // may not have been registered
        }
        try {
          chrome.webRequest.onBeforeRequest.removeListener(handleBeforeRequest);
        } catch {
          // may not have been registered
        }
      }
      if (unsubscribeRuleMatched) {
        unsubscribeRuleMatched();
        unsubscribeRuleMatched = null;
      }
      chrome.tabs.onRemoved.removeListener(handleTabRemoved);
      chrome.tabs.onReplaced.removeListener(handleTabReplaced);
      tabDomains.clear();
      observedRequests.clear();
    },
  };
}

const CONFIDENCE_THRESHOLD_TRACKER = 0.5;

type RequestBlockedCategory =
  | "ad"
  | "tracker"
  | "social"
  | "annoyance"
  | "fingerprinting"
  | "malware"
  | "other";

function mapRequestType(
  chromeType: chrome.webRequest.ResourceType,
): RequestType {
  const typeMap: Record<string, RequestType> = {
    main_frame: "main_frame", sub_frame: "sub_frame", stylesheet: "stylesheet",
    script: "script", image: "image", font: "font", media: "media",
    websocket: "websocket", xmlhttprequest: "xmlhttprequest", ping: "ping",
    beacon: "beacon", other: "other",
  };
  return typeMap[chromeType] ?? "other";
}

function extractDomain(url: string): string {
  try { return new URL(url).hostname; } catch { return ""; }
}
