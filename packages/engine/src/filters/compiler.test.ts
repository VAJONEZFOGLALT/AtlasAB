import { describe, it, expect } from "vitest";
import { compileNetworkRuleToDNR, compileNetworkRulesToDNR, compileCosmeticRulesForDomain } from "./compiler";
import type { CompiledNetworkRule, CompiledCosmeticRule } from "./types";

describe("compileNetworkRuleToDNR", () => {
  it("should compile a domain pattern rule", () => {
    const rule: CompiledNetworkRule = {
      id: "test_1",
      pattern: "||doubleclick.net^",
      domain: null,
      sourceListId: "easylist",
      isException: false,
      options: {},
    };

    const dnr = compileNetworkRuleToDNR(rule);
    expect(dnr).not.toBeNull();
    expect(dnr!.condition.urlFilter).toContain("doubleclick.net");
    expect(dnr!.action.type).toBe("block");
  });

  it("should compile exception rules as allow rules", () => {
    const rule: CompiledNetworkRule = {
      id: "test_2",
      pattern: "||google.com^",
      domain: null,
      sourceListId: "easylist",
      isException: true,
      options: {},
    };

    const dnr = compileNetworkRuleToDNR(rule);
    expect(dnr).not.toBeNull();
    expect(dnr!.action.type).toBe("allow");
    expect(dnr!.priority).toBe(250);
  });

  it("should set domain restrictions from options", () => {
    const rule: CompiledNetworkRule = {
      id: "test_3",
      pattern: "||tracker.com^",
      domain: null,
      sourceListId: "easylist",
      isException: false,
      options: { domains: ["example.com"] },
    };

    const dnr = compileNetworkRuleToDNR(rule);
    expect(dnr!.condition.initiatorDomains).toContain("example.com");
  });

  it("should set resource types from options", () => {
    const rule: CompiledNetworkRule = {
      id: "test_4",
      pattern: "||ads.com^",
      domain: null,
      sourceListId: "easylist",
      isException: false,
      options: { resourceTypes: ["script"] },
    };

    const dnr = compileNetworkRuleToDNR(rule);
    expect(dnr!.condition.resourceTypes).toContain("script");
  });
});

describe("compileNetworkRuleToDNR with MV3 correctness", () => {
  it("should convert ^ patterns to urlFilter by stripping ^", () => {
    const rule: CompiledNetworkRule = {
      id: "test_regex",
      pattern: "/path/to/*/track^",
      domain: null,
      sourceListId: "test",
      isException: false,
      options: {},
    };

    const dnr = compileNetworkRuleToDNR(rule);
    expect(dnr).not.toBeNull();
    expect(dnr!.condition.urlFilter).toBeDefined();
    expect(dnr!.condition.urlFilter).toContain("*");
  });

  it("should not set isUrlFilterCaseSensitive on urlFilter rules", () => {
    const rule: CompiledNetworkRule = {
      id: "test_urlfilter",
      pattern: "||doubleclick.net",
      domain: null,
      sourceListId: "test",
      isException: false,
      options: {},
    };

    const dnr = compileNetworkRuleToDNR(rule);
    expect(dnr).not.toBeNull();
    expect(dnr!.condition.urlFilter).toBeDefined();
    expect(dnr!.condition.isUrlFilterCaseSensitive).toBeUndefined();
  });

  it("should use initiatorDomains for MV3 compatibility", () => {
    const rule: CompiledNetworkRule = {
      id: "test_initiator",
      pattern: "||tracker.com^",
      domain: null,
      sourceListId: "easylist",
      isException: false,
      options: { domains: ["example.com", "test.org"] },
    };

    const dnr = compileNetworkRuleToDNR(rule);
    expect(dnr!.condition.initiatorDomains).toEqual(["example.com", "test.org"]);
    expect(dnr!.condition.domains).toBeUndefined();
  });
});

describe("compileNetworkRulesToDNR", () => {
  it("should compile multiple rules with unique IDs", () => {
    const rules: CompiledNetworkRule[] = [
      { id: "a", pattern: "||a.com^", domain: null, sourceListId: "t", isException: false, options: {} },
      { id: "b", pattern: "||b.com^", domain: null, sourceListId: "t", isException: false, options: {} },
    ];

    const result = compileNetworkRulesToDNR(rules);
    expect(result.rules).toHaveLength(2);
    expect(result.rules[0]!.id).not.toBe(result.rules[1]!.id);
  });

  it("should compile exception rules as allow rules instead of skipping", () => {
    const rules: CompiledNetworkRule[] = [
      { id: "a", pattern: "||a.com^", domain: null, sourceListId: "t", isException: false, options: {} },
      { id: "b", pattern: "||b.com^", domain: null, sourceListId: "t", isException: true, options: {} },
    ];

    const result = compileNetworkRulesToDNR(rules);
    expect(result.rules).toHaveLength(2);
    const allowRule = result.rules.find((r) => r.action.type === "allow");
    expect(allowRule).toBeDefined();
    expect(allowRule!.priority).toBe(250);
  });
});

describe("compileCosmeticRulesForDomain", () => {
  const rules: CompiledCosmeticRule[] = [
    { id: "a", selector: ".ad", domain: null, action: "hide", sourceListId: "t" },
    { id: "b", selector: ".sponsored", domain: "example.com", action: "hide", sourceListId: "t" },
    { id: "c", selector: ".popup", domain: "other.com", action: "hide", sourceListId: "t" },
    { id: "d", selector: ".banner", domain: null, action: "remove", sourceListId: "t" },
  ];

  it("should include global rules and matching domain rules", () => {
    const result = compileCosmeticRulesForDomain(rules, "example.com");
    expect(result.hide).toHaveLength(2);
    expect(result.hide.some((r) => r.selector === ".ad")).toBe(true);
    expect(result.hide.some((r) => r.selector === ".sponsored")).toBe(true);
  });

  it("should exclude non-matching domain rules", () => {
    const result = compileCosmeticRulesForDomain(rules, "example.com");
    expect(result.hide.some((r) => r.selector === ".popup")).toBe(false);
  });

  it("should separate remove rules", () => {
    const result = compileCosmeticRulesForDomain(rules, "example.com");
    expect(result.remove).toHaveLength(1);
    expect(result.remove[0]!.selector).toBe(".banner");
  });
});
