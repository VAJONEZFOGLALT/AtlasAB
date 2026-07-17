import { useEffect, useState } from "react";
import { useAppStore } from "../../state";
import {
  Card,
  Toggle,
  Text,
  Divider,
  PrivacyScore,
  Timeline,
  AnimatedCounter,
} from "@atlas/ui";
import type { TimelineItem } from "@atlas/ui";
import { StorageService } from "@atlas/storage";
import { generateThemeCSS, applyThemeClass } from "@atlas/theme";
import { ChromeStorageBackend } from "../../backends/chromeStorage";
import { applyStyles } from "../../lib/applyStyles";
import { createStateRelay } from "../../lib/stateRelay";
import type { ReadinessInfo } from "@atlas/core";

const storage = new StorageService(new ChromeStorageBackend());
const relay = createStateRelay();
const themeStylesId = "atlas-theme-vars";

const CATEGORY_ICONS: Record<string, (cn?: string) => JSX.Element> = {
  ad: (cn = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cn}>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    </svg>
  ),
  tracker: (cn = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cn}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
  social: (cn = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cn}>
      <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  ),
};

function formatTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const STATE_LABELS: Record<string, string> = {
  starting: "Starting...",
  downloading: "Downloading filter lists...",
  parsing: "Processing filter rules...",
  optimizing: "Optimizing rules...",
  installing: "Installing protection...",
  ready: "Privacy protected",
  error: "Setup failed",
};

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

async function getBrowserInfo(): Promise<string> {
  const ua = navigator.userAgent;
  let browser = "Unknown";
  if (ua.includes("Chrome")) browser = "Chrome";
  else if (ua.includes("Firefox")) browser = "Firefox";
  else if (ua.includes("Edg")) browser = "Edge";
  else if (ua.includes("Safari")) browser = "Safari";
  let os = "Unknown";
  if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";
  else if (ua.includes("Android")) os = "Android";
  return `${browser} on ${os}`;
}

function estimateTimeRemaining(progress: number, elapsed: number): string {
  if (progress <= 0) return "";
  const rate = progress / elapsed;
  const remaining = (100 - progress) / rate;
  if (remaining < 5) return "Almost done...";
  if (remaining < 60) return `~${Math.round(remaining)}s remaining`;
  return `~${Math.round(remaining / 60)}m remaining`;
}

export function PopupApp() {
  const [currentTab, setCurrentTab] = useState<"main" | "activity">("main");
  const [readiness, setReadiness] = useState<ReadinessInfo | null>(null);
  const [currentDomain, setCurrentDomain] = useState<string>("");
  const [startTime] = useState(Date.now());
  const isEnabled = useAppStore((s) => s.extension.isEnabled);
  const setEnabled = useAppStore((s) => s.setEnabled);
  const initialize = useAppStore((s) => s.initialize);
  const totalBlocked = useAppStore((s) => s.stats.totalBlocked);
  const todayBlocked = useAppStore((s) => s.stats.todayBlocked);
  const updateFromRelay = useAppStore((s) => s.updateFromRelay);
  const activity = useAppStore((s) => s.activity);
  const disabledDomains = useAppStore((s) => s.disabledDomains);
  const setDomainDisabled = useAppStore((s) => s.setDomainDisabled);

  const isDomainDisabled = currentDomain ? disabledDomains.includes(currentDomain) : false;

  useEffect(() => {
    applyStyles(themeStylesId, generateThemeCSS("dark"));
    applyThemeClass("dark");
    initialize(storage);

    chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs?.[0];
      if (tab?.url) {
        setCurrentDomain(extractDomain(tab.url));
      }
    });

    const unsub = relay.subscribe({
      onUpdate: (state) => {
        updateFromRelay(state);
      },
    });

    const pollId = setInterval(() => {
      try {
        chrome.runtime.sendMessage(
          { source: "atlas", type: "getReadiness" },
          (response: Record<string, unknown>) => {
            const r = response?.readiness as ReadinessInfo | undefined;
            if (r) {
              setReadiness(r);
              if (r.state === "ready" || r.state === "error") {
                clearInterval(pollId);
              }
            }
          },
        );
      } catch {
        // popup may not be in extension context
      }
    }, 500);

    return () => {
      unsub();
      clearInterval(pollId);
    };
  }, [initialize, updateFromRelay]);

  const isReady = readiness?.state === "ready";
  const isError = readiness?.state === "error";
  const errorMessage = readiness?.errors?.length ? readiness.errors.join("; ") : null;

  const activityTimelineItems: TimelineItem[] = activity.slice(0, 20).map((entry) => ({
    id: entry.id,
    icon: CATEGORY_ICONS[entry.category]?.("w-4 h-4") ?? (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
        <circle cx="12" cy="12" r="10" />
      </svg>
    ),
    title: entry.domain,
    description: `${entry.category} request blocked`,
    time: formatTimeAgo(entry.timestamp),
    type: "blocked" as const,
  }));

  return (
    <div className="w-[380px] bg-surface text-text-primary animate-fade-in">
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-accent flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="currentColor">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <Text weight="semibold" size="lg">Atlas</Text>
            <Text size="2xs" color="tertiary">
              {isError ? "Setup failed" : isReady ? "Privacy protected" : (readiness ? STATE_LABELS[readiness.state] ?? "Starting..." : "Initializing...")}
            </Text>
          </div>
        </div>
        <Toggle
          checked={isEnabled}
          onChange={() => setEnabled(!isEnabled)}
          size="sm"
        />
      </div>

      {currentDomain && (
        <div className="flex items-center justify-between px-4 py-2 bg-surface-alt/50">
          <div className="flex items-center gap-2 min-w-0">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5 text-text-tertiary flex-shrink-0">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" />
            </svg>
            <Text size="xs" color="tertiary" truncate>{currentDomain}</Text>
          </div>
          <div className="flex items-center gap-2">
            <Text size="2xs" color="tertiary">{isDomainDisabled ? "Paused" : "Active"}</Text>
            <Toggle
              checked={!isDomainDisabled}
              onChange={() => setDomainDisabled(storage, currentDomain, !isDomainDisabled)}
              size="sm"
            />
          </div>
        </div>
      )}

      {currentDomain && (
        <div className="px-4 py-2">
          <button
            onClick={() => {
              chrome.tabs?.query({ active: true, currentWindow: true }, (tabs) => {
                const tab = tabs?.[0];
                if (tab?.id) {
                  chrome.tabs.sendMessage(tab.id, { source: "atlas", type: "enterPickerMode" });
                }
              });
            }}
            className="w-full flex items-center justify-center gap-1.5 h-8 rounded-lg bg-surface-alt border border-border text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all duration-150"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5">
              <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
            Pick element
          </button>
        </div>
      )}

      <Divider />

      {!isReady ? (
        <div className="px-4 py-6 space-y-4">
          {isError ? (
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-danger-muted flex items-center justify-center">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5 text-danger">
                  <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
                </svg>
              </div>
              <div className="text-center">
                <Text weight="semibold">Setup Failed</Text>
                <Text size="sm" color="tertiary" className="mt-1">
                  {errorMessage ?? "Could not initialize protection"}
                </Text>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-accent-muted flex items-center justify-center">
                <svg className="w-5 h-5 text-accent animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              </div>
              <div className="text-center">
                <Text weight="semibold">Setting up Atlas</Text>
                <Text size="sm" color="tertiary" className="mt-1">
                  {STATE_LABELS[readiness?.state ?? "starting"]}
                </Text>
              </div>
              <div className="w-full max-w-[200px] space-y-1">
                <div className="h-2 rounded-full bg-surface-active overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-500 ease-out"
                    style={{ width: `${readiness?.progress ?? 0}%` }}
                  />
                </div>
                <div className="flex justify-between">
                  <Text size="2xs" color="tertiary">
                    {readiness?.progress ?? 0}%
                  </Text>
                  {readiness && readiness.progress > 0 && (
                    <Text size="2xs" color="tertiary">
                      {estimateTimeRemaining(readiness.progress, Date.now() - startTime)}
                    </Text>
                  )}
                </div>
              </div>
              {readiness?.listsTotal && readiness.listsTotal > 0 && (
                <Text size="2xs" color="tertiary">
                  {readiness.listsCompleted}/{readiness.listsTotal} filter lists
                </Text>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="flex gap-1 px-4 pt-3 pb-2">
            <button
              onClick={() => setCurrentTab("main")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150 ${
                currentTab === "main"
                  ? "bg-accent-muted text-accent"
                  : "text-text-tertiary hover:text-text-secondary"
              }`}
            >
              Overview
            </button>
            <button
              onClick={() => setCurrentTab("activity")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all duration-150 ${
                currentTab === "activity"
                  ? "bg-accent-muted text-accent"
                  : "text-text-tertiary hover:text-text-secondary"
              }`}
            >
              Activity
            </button>
          </div>

          {currentTab === "main" ? (
            <div className="px-4 pb-4 space-y-3">
              <Card padding="md" className="flex flex-col items-center py-5">
                <PrivacyScore score={totalBlocked > 0 ? Math.min(99, 65 + Math.floor(totalBlocked / 500)) : 0} size="md" label="Privacy Score" />
              </Card>

              <div className="grid grid-cols-3 gap-2">
                <Card padding="sm" className="text-center">
                  <Text size="2xs" color="tertiary" weight="medium" className="uppercase tracking-wider">Blocked</Text>
                  <Text size="xl" weight="bold" color="accent" className="mt-0.5 tabular-nums">
                    <AnimatedCounter value={totalBlocked} />
                  </Text>
                </Card>
                <Card padding="sm" className="text-center">
                  <Text size="2xs" color="tertiary" weight="medium" className="uppercase tracking-wider">Today</Text>
                  <Text size="xl" weight="bold" className="mt-0.5 tabular-nums">
                    <AnimatedCounter value={todayBlocked} />
                  </Text>
                </Card>
                <Card padding="sm" className="text-center">
                  <Text size="2xs" color="tertiary" weight="medium" className="uppercase tracking-wider">Domains</Text>
                  <Text size="xl" weight="bold" color="success" className="mt-0.5 tabular-nums">
                    <AnimatedCounter value={Object.keys(useAppStore.getState().stats.requestsByDomain).length} />
                  </Text>
                </Card>
              </div>

              <Card padding="sm">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-surface-alt flex items-center justify-center text-text-tertiary">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="2" y1="12" x2="22" y2="12" />
                      <path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Text size="sm" weight="medium" truncate>
                        {activity.length > 0 ? activity[0]!.domain : "No activity"}
                      </Text>
                      <span className="w-1.5 h-1.5 rounded-full bg-success flex-shrink-0" />
                    </div>
                    <Text size="xs" color="tertiary">{activity.length} requests blocked</Text>
                  </div>
                </div>
              </Card>

              <div className="flex gap-2">
                <a href="/dashboard/index.html" target="_blank"
                  className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded-lg bg-surface-alt border border-border text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all duration-150">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><line x1="3" y1="9" x2="21" y2="9" /><line x1="9" y1="21" x2="9" y2="9" />
                  </svg>
                  Dashboard
                </a>
                <button
                  onClick={async () => {
                    const reportUrl = currentDomain ? `https://${currentDomain}` : "";
                    const browserInfo = await getBrowserInfo();
                    const version = chrome.runtime?.getManifest?.()?.version ?? "unknown";
                    const params = new URLSearchParams({
                      template: "issue_report.yml",
                      title: currentDomain ? `[Report] Issue with ${currentDomain}` : "[Report] Issue",
                      "labels[]": "user-report",
                      extension_version: version,
                      browser_os: browserInfo,
                      site_url: reportUrl,
                    });
                    window.open(`https://github.com/anomalyco/atlas/issues/new?${params.toString()}`, "_blank");
                  }}
                  className="flex items-center justify-center w-9 h-9 rounded-lg bg-surface-alt border border-border text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all duration-150"
                  title="Report Issue"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                    <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </button>
                <a href="/dashboard/index.html#settings" target="_blank"
                  className="flex items-center justify-center w-9 h-9 rounded-lg bg-surface-alt border border-border text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-all duration-150">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                    <circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
                  </svg>
                </a>
              </div>
            </div>
          ) : (
            <div className="px-4 pb-4 space-y-3">
              <div className="flex items-center justify-between">
                <Text size="sm" weight="semibold">Recent Activity</Text>
                <Text size="2xs" color="tertiary">Last 24 hours</Text>
              </div>
              {activityTimelineItems.length > 0 ? (
                <Timeline items={activityTimelineItems} />
              ) : (
                <div className="text-center py-8 text-text-tertiary">
                  <Text size="sm" color="tertiary">No activity yet</Text>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
