import type { ActivityEntry } from "@atlas/core";
import type { StorySession, SessionSite } from "./types";

const SESSION_IDLE_MS = 5 * 60 * 1000;
const BYTES_PER_REQUEST_ESTIMATE = 50_000;

export function groupIntoSessions(
  entries: ActivityEntry[],
): StorySession[] {
  if (entries.length === 0) return [];

  const sorted = [...entries].sort((a, b) => a.timestamp - b.timestamp);

  const rawSessions: ActivityEntry[][] = [];
  let currentSession: ActivityEntry[] = [sorted[0]!];

  for (let i = 1; i < sorted.length; i++) {
    const gap = sorted[i]!.timestamp - sorted[i - 1]!.timestamp;
    if (gap > SESSION_IDLE_MS) {
      rawSessions.push(currentSession);
      currentSession = [sorted[i]!];
    } else {
      currentSession.push(sorted[i]!);
    }
  }
  rawSessions.push(currentSession);

  return rawSessions.map(buildSession);
}

function buildSession(entries: ActivityEntry[]): StorySession {
  const siteMap = new Map<string, ActivityEntry[]>();

  for (const entry of entries) {
    const domain = entry.sourceDomain || "unknown";
    const existing = siteMap.get(domain) ?? [];
    existing.push(entry);
    siteMap.set(domain, existing);
  }

  const sites: SessionSite[] = [];
  let totalBlocked = 0;

  for (const [domain, siteEntries] of siteMap) {
    const trackerCounts = new Map<string, number>();
    for (const e of siteEntries) {
      trackerCounts.set(e.domain, (trackerCounts.get(e.domain) ?? 0) + 1);
    }
    const topTrackers = [...trackerCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([domain, count]) => ({ domain, count }));

    sites.push({
      domain,
      entries: siteEntries,
      blockedCount: siteEntries.length,
      isClean: siteEntries.length === 0,
      topTrackers,
    });
    totalBlocked += siteEntries.length;
  }

  sites.sort((a, b) => b.blockedCount - a.blockedCount);

  const trackerCounts = new Map<string, number>();
  const trackerSiteAppearances = new Map<string, Set<string>>();

  for (const entry of entries) {
    trackerCounts.set(entry.domain, (trackerCounts.get(entry.domain) ?? 0) + 1);
    const sites = trackerSiteAppearances.get(entry.domain) ?? new Set();
    sites.add(entry.sourceDomain);
    trackerSiteAppearances.set(entry.domain, sites);
  }

  const topTracker = [...trackerCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 1)
    .map(([domain, count]) => ({
      domain,
      count,
    }))[0] ?? null;

  const topTrackerAppearances = topTracker
    ? trackerSiteAppearances.get(topTracker.domain)?.size ?? 0
    : 0;

  const startTime = entries[0]!.timestamp;
  const endTime = entries[entries.length - 1]!.timestamp;
  const durationMs = endTime - startTime;

  return {
    id: `session_${startTime}`,
    label: generateSessionLabel(startTime),
    startTime,
    endTime,
    sites,
    totalBlocked,
    topTracker,
    topTrackerAppearances,
    totalDataSavedBytes: totalBlocked * BYTES_PER_REQUEST_ESTIMATE,
    durationMinutes: Math.max(1, Math.round(durationMs / 60000)),
  };
}

function generateSessionLabel(timestamp: number): string {
  const date = new Date(timestamp);
  const hour = date.getHours();

  if (hour < 5) return "Late Night";
  if (hour < 8) return "Early Morning";
  if (hour < 10) return "Morning";
  if (hour < 12) return "Midday";
  if (hour < 14) return "Lunch";
  if (hour < 17) return "Afternoon";
  if (hour < 19) return "Evening";
  if (hour < 22) return "Night";
  return "Late Night";
}

export function countUniqueTrackerDomains(
  entries: ActivityEntry[],
): number {
  return new Set(entries.map((e) => e.domain)).size;
}

export function getTopTracker(
  entries: ActivityEntry[],
): { domain: string; count: number; sites: number } | null {
  const counts = new Map<string, number>();
  const siteSets = new Map<string, Set<string>>();

  for (const entry of entries) {
    counts.set(entry.domain, (counts.get(entry.domain) ?? 0) + 1);
    const sites = siteSets.get(entry.domain) ?? new Set();
    sites.add(entry.sourceDomain);
    siteSets.set(entry.domain, sites);
  }

  const top = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 1)
    .map(([domain, count]) => ({
      domain,
      count,
      sites: siteSets.get(domain)?.size ?? 0,
    }))[0] ?? null;

  return top;
}
