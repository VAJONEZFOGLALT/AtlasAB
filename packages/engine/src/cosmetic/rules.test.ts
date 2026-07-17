import { describe, it, expect } from "vitest";
import { parseCosmeticFilter, buildHideStyleSheet, buildRemoveStyleSheet } from "./rules";

describe("parseCosmeticFilter", () => {
  it("should parse a simple hide rule", () => {
    const result = parseCosmeticFilter("example.com##.ad-banner", "list-1", 1);
    expect(result).not.toBeNull();
    expect(result!.selector).toBe(".ad-banner");
    expect(result!.domain).toBe("example.com");
    expect(result!.action).toBe("hide");
    expect(result!.listId).toBe("list-1");
  });

  it("should parse a domainless hide rule", () => {
    const result = parseCosmeticFilter("##.advertisement", "list-1", 2);
    expect(result).not.toBeNull();
    expect(result!.selector).toBe(".advertisement");
    expect(result!.domain).toBeNull();
  });

  it("should skip comment lines", () => {
    const result = parseCosmeticFilter("! this is a comment", "list-1", 3);
    expect(result).toBeNull();
  });

  it("should skip empty lines", () => {
    const result = parseCosmeticFilter("", "list-1", 4);
    expect(result).toBeNull();
  });

  it("should parse exception rules (#@#)", () => {
    const result = parseCosmeticFilter("example.com#@#.ad", "list-1", 5);
    expect(result).not.toBeNull();
    expect(result!.action).toBe("exception");
    expect(result!.selector).toBe(".ad");
    expect(result!.domain).toBeNull();
  });

  it("should parse rules with complex selectors", () => {
    const result = parseCosmeticFilter("example.com##div[class*='ad-']", "list-1", 6);
    expect(result).not.toBeNull();
    expect(result!.selector).toBe("div[class*='ad-']");
  });

  it("should pick first domain from comma-separated list", () => {
    const result = parseCosmeticFilter("example.com,other.com##.ad", "list-1", 7);
    expect(result).not.toBeNull();
    expect(result!.domain).toBe("example.com");
  });

  it("should handle wildcard domain", () => {
    const result = parseCosmeticFilter("*##.popup", "list-1", 8);
    expect(result).not.toBeNull();
    expect(result!.domain).toBeNull();
  });
});

describe("buildHideStyleSheet", () => {
  it("should generate valid CSS for hide rules", () => {
    const rules = [
      { id: "a", selector: ".ad-banner", domain: null, action: "hide" as const, listId: "l1" },
      { id: "b", selector: "#sponsored", domain: null, action: "hide" as const, listId: "l1" },
    ];

    const css = buildHideStyleSheet(rules);
    expect(css).toContain(".ad-banner");
    expect(css).toContain("#sponsored");
    expect(css).toContain("display: none !important");
  });

  it("should return empty string for no rules", () => {
    expect(buildHideStyleSheet([])).toBe("");
  });

  it("should only include hide rules, not remove", () => {
    const rules = [
      { id: "a", selector: ".something", domain: null, action: "remove" as const, listId: "l1" },
    ];
    expect(buildHideStyleSheet(rules)).toBe("");
  });
});

describe("buildRemoveStyleSheet", () => {
  it("should generate multiple styles for removal", () => {
    const rules = [
      { id: "a", selector: ".annoying", domain: null, action: "remove" as const, listId: "l1" },
    ];

    const css = buildRemoveStyleSheet(rules);
    expect(css).toContain("display: none !important");
    expect(css).toContain("height: 0 !important");
    expect(css).toContain("visibility: hidden !important");
  });
});
