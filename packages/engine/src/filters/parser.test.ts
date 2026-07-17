import { describe, it, expect } from "vitest";
import { parseFilterList } from "./parser";

const EASYLIST_SNIPPET = `[Adblock Plus 3.22]
! Version: 2025010100
! Title: EasyList

! Basic network rules
||doubleclick.net^
||googleadservices.com^$script
||adserver.com^$~third-party

! Cosmetic rules
example.com##.ad-banner
##.advertisement
example.com#@#.whitelisted-ad
example.com#$#.sponsored { visibility: hidden !important }

! Exception rules
@@||google-analytics.com^$~third-party
@@||facebook.net^$script,domain=example.com

! Complex patterns
|https://ads.example.com/track/|
*/banner/*.gif
^https?://(www\\.)?ad\\.example\\.com^

! Empty lines and comments

! This is a comment
`;

describe("parseFilterList", () => {
  it("should parse basic network rules", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    expect(result.networkRules.length).toBeGreaterThanOrEqual(6);
    expect(result.stats.networkRules).toBeGreaterThanOrEqual(6);
  });

  it("should parse cosmetic rules", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    const hideRules = result.cosmeticRules.filter((r) => r.action === "hide");
    const removeRules = result.cosmeticRules.filter((r) => r.action === "remove");
    expect(hideRules.length).toBe(2);
    expect(removeRules.length).toBe(1);
  });

  it("should parse exception rules", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    const exceptions = result.networkRules.filter((r) => r.isException);
    expect(exceptions.length).toBe(2);
  });

  it("should track comment and empty line stats", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    expect(result.stats.comments).toBeGreaterThanOrEqual(3);
    expect(result.stats.totalLines).toBeGreaterThan(20);
  });

  it("should track exception count in stats", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    expect(result.stats.exceptions).toBe(3);
  });

  it("should parse domain-specific network rules", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    const fbRule = result.networkRules.find(
      (r) => r.pattern === "||facebook.net^" && r.options.domains,
    );
    expect(fbRule).toBeDefined();
    expect(fbRule!.options.domains).toContain("example.com");
  });

  it("should parse resource type options", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    const scriptRule = result.networkRules.find(
      (r) => r.pattern === "||googleadservices.com^" && r.options.resourceTypes?.includes("script"),
    );
    expect(scriptRule).toBeDefined();
  });

  it("should handle third-party option", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    const thirdPartyRule = result.networkRules.find(
      (r) => r.pattern === "||adserver.com^",
    );
    expect(thirdPartyRule).toBeDefined();
    expect(thirdPartyRule!.options.thirdParty).toBe(false);
  });

  it("should parse prefix/suffix patterns", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    const prefixSuffix = result.networkRules.find(
      (r) => r.pattern === "|https://ads.example.com/track/|",
    );
    expect(prefixSuffix).toBeDefined();
  });

  it("should parse wildcard patterns", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    const wildcard = result.networkRules.find(
      (r) => r.pattern === "*/banner/*.gif",
    );
    expect(wildcard).toBeDefined();
  });

  it("should parse regex-like patterns", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    const regexLike = result.networkRules.find(
      (r) => r.pattern.startsWith("^"),
    );
    expect(regexLike).toBeDefined();
  });

  it("should track section headers as skipped", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    expect(result.stats.skipped).toBeGreaterThanOrEqual(1);
  });

  it("should track cosmetic exception rules", () => {
    const result = parseFilterList(EASYLIST_SNIPPET, "easylist");
    expect(result.stats.exceptions).toBeGreaterThanOrEqual(2);
  });
});

describe("parseFilterList with malformed input", () => {
  it("should handle empty content", () => {
    const result = parseFilterList("", "test");
    expect(result.networkRules).toHaveLength(0);
    expect(result.cosmeticRules).toHaveLength(0);
    expect(result.stats.totalLines).toBe(1);
    expect(result.stats.emptyLines).toBe(1);
  });

  it("should handle whitespace-only lines", () => {
    const result = parseFilterList("   \n\t\n", "test");
    expect(result.networkRules).toHaveLength(0);
    expect(result.cosmeticRules).toHaveLength(0);
    expect(result.stats.emptyLines).toBe(3);
  });

  it("should handle lines with only comments", () => {
    const result = parseFilterList("! comment\n! another\n", "test");
    expect(result.networkRules).toHaveLength(0);
    expect(result.stats.comments).toBe(2);
  });

  it("should handle cosmetic exception syntax as exception", () => {
    const result = parseFilterList(
      "||example.com#@#.something\n" +
      "! valid comment\n",
      "test",
    );
    expect(result.stats.exceptions).toBe(1);
    expect(result.stats.comments).toBe(1);
  });

  it("should handle very long single lines without crashing", () => {
    const longPattern = "||" + "a".repeat(10000) + ".com^";
    const result = parseFilterList(longPattern, "test");
    expect(result.networkRules).toHaveLength(1);
  });
});

describe("parseFilterList option parsing", () => {
  it("should parse multiple resource types", () => {
    const content = "||tracker.com^$script,image,stylesheet";
    const result = parseFilterList(content, "test");
    expect(result.networkRules[0]?.options.resourceTypes).toContain("script");
    expect(result.networkRules[0]?.options.resourceTypes).toContain("image");
    expect(result.networkRules[0]?.options.resourceTypes).toContain("stylesheet");
  });

  it("should parse important flag", () => {
    const content = "||tracker.com^$important";
    const result = parseFilterList(content, "test");
    expect(result.networkRules[0]?.options.important).toBe(true);
  });

  it("should parse match-case flag", () => {
    const content = "||Tracker.com^$match-case";
    const result = parseFilterList(content, "test");
    expect(result.networkRules[0]?.options.matchCase).toBe(true);
  });

  it("should parse domain restriction", () => {
    const content = "||tracker.com^$domain=example.com|other.com";
    const result = parseFilterList(content, "test");
    expect(result.networkRules[0]?.options.domains).toContain("example.com");
    expect(result.networkRules[0]?.options.domains).toContain("other.com");
  });
});
