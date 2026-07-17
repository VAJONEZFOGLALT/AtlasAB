import type { ActivityEntry } from "@atlas/core";

export interface StorySession {
  id: string;
  label: string;
  startTime: number;
  endTime: number;
  sites: SessionSite[];
  totalBlocked: number;
  topTracker: { domain: string; count: number } | null;
  topTrackerAppearances: number;
  totalDataSavedBytes: number;
  durationMinutes: number;
}

export interface SessionSite {
  domain: string;
  entries: ActivityEntry[];
  blockedCount: number;
  isClean: boolean;
  topTrackers: { domain: string; count: number }[];
}

export interface Story {
  paragraphs: StoryParagraph[];
  stats: StoryStats;
  period: StoryPeriod;
  timestamp: number;
}

export interface StoryParagraph {
  sentences: string[];
  type: "opening" | "summary" | "highlight" | "detail" | "closing";
}

export interface StoryStats {
  sitesVisited: number;
  totalBlocked: number;
  uniqueTrackers: number;
  topTracker: { domain: string; count: number } | null;
  topTrackerSites: number;
  sessions: number;
}

export type StoryPeriod = "session" | "daily" | "weekly" | "monthly";

export interface StoryInput {
  entries: ActivityEntry[];
  period: StoryPeriod;
  sessionLabel?: string;
}
