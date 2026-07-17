import { describe, it, expect } from "vitest";
import { createRuleMatcher } from "./matcher";

describe("RuleMatcher", () => {
  it("should match URL by domain pattern (||domain)", async () => {
    const matcher = createRuleMatcher();
    matcher.loadRules([
      {
        id: "rule-1",
        listId: "list-1",
        pattern: "||doubleclick.net",
        category: "ad",
        source: "easylist",
      },
    ]);

    const result = await matcher.match(
      "https://ad.doubleclick.net/some/ad.js",
      "script",
      "example.com",
    );

    expect(result.matched).toBe(true);
    expect(result.ruleId).toBe("rule-1");
    expect(result.category).toBe("ad");
  });

  it("should not match unrelated URL", async () => {
    const matcher = createRuleMatcher();
    matcher.loadRules([
      {
        id: "rule-1",
        listId: "list-1",
        pattern: "||doubleclick.net",
        category: "ad",
        source: "easylist",
      },
    ]);

    const result = await matcher.match(
      "https://example.com/style.css",
      "stylesheet",
      "example.com",
    );

    expect(result.matched).toBe(false);
  });

  it("should match by prefix pattern (|http)", async () => {
    const matcher = createRuleMatcher();
    matcher.loadRules([
      {
        id: "rule-1",
        listId: "list-1",
        pattern: "|https://ads.example.com",
        category: "ad",
        source: "easylist",
      },
    ]);

    const result = await matcher.match(
      "https://ads.example.com/banner.gif",
      "image",
      "mysite.com",
    );

    expect(result.matched).toBe(true);
  });

  it("should match by suffix pattern (|)", async () => {
    const matcher = createRuleMatcher();
    matcher.loadRules([
      {
        id: "rule-1",
        listId: "list-1",
        pattern: "/tracking.js|",
        category: "tracker",
        source: "easylist",
      },
    ]);

    const result = await matcher.match(
      "https://analytics.example.com/tracking.js",
      "script",
      "mysite.com",
    );

    expect(result.matched).toBe(true);
  });

  it("should match by wildcard pattern", async () => {
    const matcher = createRuleMatcher();
    matcher.loadRules([
      {
        id: "rule-1",
        listId: "list-1",
        pattern: "/*/track/*",
        category: "tracker",
        source: "easylist",
      },
    ]);

    const result = await matcher.match(
      "https://example.com/v1/track/click",
      "beacon",
      "mysite.com",
    );

    expect(result.matched).toBe(true);
  });

  it("should return correct rule count", () => {
    const matcher = createRuleMatcher();
    matcher.loadRules([
      {
        id: "1", listId: "a", pattern: "||a.com", category: "ad", source: "x",
      },
      {
        id: "2", listId: "a", pattern: "||b.com", category: "tracker", source: "x",
      },
    ]);

    expect(matcher.getRuleCount()).toBe(2);
  });

  it("should clear all rules", () => {
    const matcher = createRuleMatcher();
    matcher.loadRules([
      {
        id: "1", listId: "a", pattern: "||a.com", category: "ad", source: "x",
      },
    ]);
    matcher.clear();

    expect(matcher.getRuleCount()).toBe(0);
  });

  it("should match domain-scoped rules", async () => {
    const matcher = createRuleMatcher();
    matcher.loadRules([
      {
        id: "rule-1",
        listId: "list-1",
        pattern: "||tracker.com",
        category: "tracker",
        source: "easylist",
        domain: "example.com",
      },
    ]);

    const matchOnDomain = await matcher.match(
      "https://tracker.com/pixel.gif",
      "image",
      "example.com",
    );
    expect(matchOnDomain.matched).toBe(true);

    const matchOffDomain = await matcher.match(
      "https://tracker.com/pixel.gif",
      "image",
      "other.com",
    );
    expect(matchOffDomain.matched).toBe(false);
  });
});
