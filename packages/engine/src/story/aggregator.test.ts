import { describe, it, expect } from "vitest";
import { groupIntoSessions, countUniqueTrackerDomains, getTopTracker } from "./aggregator";
import type { ActivityEntry } from "@atlas/core";

function makeEntry(
  domain: string,
  sourceDomain: string,
  timestamp: number,
): ActivityEntry {
  return {
    id: `e_${timestamp}`,
    url: `https://${domain}/pixel`,
    domain,
    type: "script",
    category: "tracker",
    timestamp,
    sourceDomain,
  };
}

describe("groupIntoSessions", () => {
  it("should return empty array for no entries", () => {
    expect(groupIntoSessions([])).toHaveLength(0);
  });

  it("should group entries within 5 minutes into one session", () => {
    const entries = [
      makeEntry("tracker.com", "news.example.com", 1000),
      makeEntry("ads.com", "news.example.com", 2000),
      makeEntry("social.com", "news.example.com", 3000),
    ];

    const sessions = groupIntoSessions(entries);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.totalBlocked).toBe(3);
  });

  it("should split entries with >5 minute gap into separate sessions", () => {
    const entries = [
      makeEntry("tracker.com", "news.example.com", 1000),
      makeEntry("ads.com", "blog.example.com", 600_000),
    ];

    const sessions = groupIntoSessions(entries);
    expect(sessions).toHaveLength(2);
  });

  it("should compute top tracker per session", () => {
    const entries = [
      makeEntry("doubleclick.net", "news.com", 1000),
      makeEntry("doubleclick.net", "news.com", 2000),
      makeEntry("doubleclick.net", "news.com", 3000),
      makeEntry("facebook.net", "news.com", 4000),
    ];

    const sessions = groupIntoSessions(entries);
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.topTracker?.domain).toBe("doubleclick.net");
    expect(sessions[0]!.topTracker?.count).toBe(3);
  });

  it("should count sites per session", () => {
    const entries = [
      makeEntry("a.com", "site1.com", 1000),
      makeEntry("b.com", "site2.com", 2000),
    ];

    const sessions = groupIntoSessions(entries);
    expect(sessions[0]!.sites).toHaveLength(2);
  });
});

describe("countUniqueTrackerDomains", () => {
  it("should count unique domains", () => {
    const entries = [
      makeEntry("a.com", "x.com", 1),
      makeEntry("a.com", "x.com", 2),
      makeEntry("b.com", "y.com", 3),
    ];
    expect(countUniqueTrackerDomains(entries)).toBe(2);
  });

  it("should return 0 for empty input", () => {
    expect(countUniqueTrackerDomains([])).toBe(0);
  });
});

describe("getTopTracker", () => {
  it("should return the most frequent domain", () => {
    const entries = [
      makeEntry("a.com", "x.com", 1),
      makeEntry("a.com", "x.com", 2),
      makeEntry("b.com", "y.com", 3),
      makeEntry("c.com", "z.com", 4),
    ];
    const top = getTopTracker(entries);
    expect(top?.domain).toBe("a.com");
    expect(top?.count).toBe(2);
  });

  it("should track how many sites a tracker appeared on", () => {
    const entries = [
      makeEntry("a.com", "site1.com", 1),
      makeEntry("a.com", "site2.com", 2),
      makeEntry("a.com", "site3.com", 3),
    ];
    const top = getTopTracker(entries);
    expect(top?.sites).toBe(3);
  });

  it("should return null for empty input", () => {
    expect(getTopTracker([])).toBeNull();
  });
});
