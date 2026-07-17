import type { ActivityEntry } from "@atlas/core";
import type { Story, StorySession, StoryStats, StoryInput, StoryPeriod } from "./types";
import { groupIntoSessions, countUniqueTrackerDomains, getTopTracker } from "./aggregator";
import { buildStory } from "./templates";

const MS_PER_REQUEST_ESTIMATE = 50;

export interface StoryGenerator {
  generateFromEntries(input: StoryInput): Story;
  generateSessionStory(session: StorySession): Story;
  generateCombinedStory(sessions: StorySession[], period: StoryPeriod): Story;
}



export function createStoryGenerator(): StoryGenerator {
  function computeTimeSaved(entries: ActivityEntry[]): number {
    return entries.length * MS_PER_REQUEST_ESTIMATE;
  }

  function computeDataSaved(entries: ActivityEntry[]): number {
    return entries.length * 50_000;
  }

  function entriesToStats(entries: ActivityEntry[]): StoryStats {
    const sessions = groupIntoSessions(entries);
    const uniqueDomains = new Set(entries.map((e) => e.domain));
    const sourceDomains = new Set(entries.map((e) => e.sourceDomain));
    const topTracker = getTopTracker(entries);

    return {
      sitesVisited: sourceDomains.size,
      totalBlocked: entries.length,
      uniqueTrackers: uniqueDomains.size,
      topTracker: topTracker
        ? { domain: topTracker.domain, count: topTracker.count }
        : null,
      topTrackerSites: topTracker?.sites ?? 0,
      sessions: sessions.length,
    };
  }

  function sessionsToStats(sessions: StorySession[]): StoryStats {
    const allEntries = sessions.flatMap((s) =>
      s.sites.flatMap((site) => site.entries),
    );
    return entriesToStats(allEntries);
  }

  return {
    generateFromEntries(input: StoryInput) {
      const stats = entriesToStats(input.entries);
      const totalBytes = computeDataSaved(input.entries);
      const totalTimeMs = computeTimeSaved(input.entries);
      return buildStory(stats, input.period, totalBytes, totalTimeMs);
    },

    generateSessionStory(session: StorySession) {
      const allEntries = session.sites.flatMap((s) => s.entries);
      const stats: StoryStats = {
        sitesVisited: session.sites.length,
        totalBlocked: session.totalBlocked,
        uniqueTrackers: countUniqueTrackerDomains(allEntries),
        topTracker: session.topTracker,
        topTrackerSites: session.topTrackerAppearances,
        sessions: 1,
      };
      const totalBytes = session.totalDataSavedBytes;
      const totalTimeMs = allEntries.length * MS_PER_REQUEST_ESTIMATE;
      return buildStory(stats, "session", totalBytes, totalTimeMs);
    },

    generateCombinedStory(
      sessions: StorySession[],
      period: StoryPeriod,
    ) {
      const stats = sessionsToStats(sessions);
      const allEntries = sessions.flatMap((s) =>
        s.sites.flatMap((site) => site.entries),
      );
      const totalBytes = computeDataSaved(allEntries);
      const totalTimeMs = computeTimeSaved(allEntries);
      return buildStory(stats, period, totalBytes, totalTimeMs);
    },
  };
}
