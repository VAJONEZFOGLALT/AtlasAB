import { describe, it, expect } from "vitest";
import { buildStory } from "./templates";
import type { StoryStats } from "./types";

describe("buildStory", () => {
  it("should generate a daily story with blocked trackers", () => {
    const stats: StoryStats = {
      sitesVisited: 5,
      totalBlocked: 84,
      uniqueTrackers: 12,
      topTracker: { domain: "doubleclick.net", count: 34 },
      topTrackerSites: 4,
      sessions: 3,
    };

    const story = buildStory(stats, "daily", 1_500_000, 4_200);

    expect(story.paragraphs.length).toBeGreaterThanOrEqual(2);
    expect(story.period).toBe("daily");
    expect(story.stats.totalBlocked).toBe(84);

    const allText = story.paragraphs
      .flatMap((p) => p.sentences)
      .join(" ");

    expect(allText).toContain("5");
    expect(allText).toContain("84");
    expect(allText).toContain("doubleclick.net");
    expect(allText).toContain("4");
  });

  it("should generate a clean browsing story when nothing blocked", () => {
    const stats: StoryStats = {
      sitesVisited: 2,
      totalBlocked: 0,
      uniqueTrackers: 0,
      topTracker: null,
      topTrackerSites: 0,
      sessions: 1,
    };

    const story = buildStory(stats, "session", 0, 0);

    const allText = story.paragraphs
      .flatMap((p) => p.sentences)
      .join(" ");

    expect(allText).not.toContain("doubleclick");
  });

  it("should handle single site session", () => {
    const stats: StoryStats = {
      sitesVisited: 1,
      totalBlocked: 5,
      uniqueTrackers: 3,
      topTracker: null,
      topTrackerSites: 0,
      sessions: 1,
    };

    const story = buildStory(stats, "session", 250_000, 250);

    const allText = story.paragraphs
      .flatMap((p) => p.sentences)
      .join(" ");

    expect(allText).toContain("1 site");
  });

  it("should generate a weekly story with session count", () => {
    const stats: StoryStats = {
      sitesVisited: 25,
      totalBlocked: 400,
      uniqueTrackers: 30,
      topTracker: { domain: "google-analytics.com", count: 120 },
      topTrackerSites: 15,
      sessions: 12,
    };

    const story = buildStory(stats, "weekly", 8_000_000, 12_000);

    expect(story.paragraphs.some((p) => p.type === "detail")).toBe(true);

    const detailText = story.paragraphs
      .filter((p) => p.type === "detail")
      .flatMap((p) => p.sentences)
      .join(" ");

    expect(detailText).toContain("12");
  });
});
