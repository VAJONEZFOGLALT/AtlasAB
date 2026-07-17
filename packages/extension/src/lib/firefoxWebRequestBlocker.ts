import type { EventBus } from "@atlas/engine";
import { EventType } from "@atlas/engine";

const blockedDomains: Set<string> = new Set();
let listenerAttached = false;

function extractDomain(url: string): string {
  try { return new URL(url).hostname; } catch { return ""; }
}

export function addBlockedDomain(domain: string): void {
  blockedDomains.add(domain);
}

export function removeBlockedDomain(domain: string): void {
  blockedDomains.delete(domain);
}

export function clearBlockedDomains(): void {
  blockedDomains.clear();
}

export function getBlockedDomains(): string[] {
  return [...blockedDomains];
}

export function attachFirefoxWebRequestBlocker(eventBus: EventBus): void {
  if (listenerAttached) return;

  const hasBlocking =
    typeof chrome.webRequest !== "undefined" &&
    typeof chrome.webRequest.onBeforeRequest !== "undefined";

  if (!hasBlocking) return;

  try {
    chrome.webRequest.onBeforeRequest.addListener(
      (details: chrome.webRequest.WebRequestBodyDetails) => {
        const domain = extractDomain(details.url);
        if (!domain) return;

        if (blockedDomains.has(domain)) {
          eventBus.emit(EventType.RequestBlocked, {
            requestId: `ff_block_${details.requestId}`,
            url: details.url,
            domain,
            type: "other",
            sourceDomain: "",
            ruleId: "firefox_webrequest_blocker",
            ruleListId: "firefox_blocking",
            category: "tracker",
            timestamp: Date.now(),
          });
          return { cancel: true };
        }
        return undefined;
      },
      { urls: ["<all_urls>"] },
      ["blocking"],
    );
    listenerAttached = true;
  } catch {
    // webRequest blocking may not be available
  }
}

export function detachFirefoxWebRequestBlocker(): void {
  if (!listenerAttached) return;
  try {
    chrome.webRequest.onBeforeRequest.removeListener(
      attachFirefoxWebRequestBlocker as unknown as (...args: unknown[]) => void,
    );
  } catch {
    // best-effort cleanup
  }
  listenerAttached = false;
}
