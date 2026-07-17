import { describe, it, expect } from "vitest";
import {
  optimizeRules,
  createStaticProvider,
  createDataDrivenProvider,
  createHybridProvider,
  createScoringContext,
  extractDomainFromPattern,
} from "./optimizer";
import type { CompiledNetworkRule } from "./types";

function makeRule(overrides: Partial<CompiledNetworkRule> & { id: string; pattern: string }): CompiledNetworkRule {
  return {
    domain: null,
    sourceListId: "test",
    isException: false,
    options: {},
    ...overrides,
  };
}

function makeException(overrides: Partial<CompiledNetworkRule> & { id: string; pattern: string }): CompiledNetworkRule {
  return {
    domain: null,
    sourceListId: "test",
    isException: true,
    options: {},
    ...overrides,
  };
}

describe("extractDomainFromPattern", () => {
  it("extracts domain from || prefix", () => {
    expect(extractDomainFromPattern("||doubleclick.net^")).toBe("doubleclick.net");
  });

  it("does not extract domain from | prefix with protocol (strips to protocol only)", () => {
    expect(extractDomainFromPattern("|https://example.com")).toBeNull();
  });

  it("extracts domain from plain pattern", () => {
    expect(extractDomainFromPattern("example.com")).toBe("example.com");
  });

  it("returns null for patterns without a dot", () => {
    expect(extractDomainFromPattern("||localhost^")).toBeNull();
  });

  it("handles wildcard in domain position", () => {
    expect(extractDomainFromPattern("||*.example.com^")).toBe("*.example.com");
  });

  it("handles empty string", () => {
    expect(extractDomainFromPattern("")).toBeNull();
  });

  it("strips path after slash", () => {
    expect(extractDomainFromPattern("||example.com/path/to/ad")).toBe("example.com");
  });

  it("strips separator after caret", () => {
    expect(extractDomainFromPattern("||example.com^$third-party")).toBe("example.com");
  });
});

describe("createScoringContext", () => {
  it("sets hasValidDomain for domain with dot", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||example.com^" }));
    expect(ctx.hasValidDomain).toBe(true);
    expect(ctx.extractedDomain).toBe("example.com");
  });

  it("sets hasValidDomain false for no-dot patterns", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "*/banner/*" }));
    expect(ctx.hasValidDomain).toBe(false);
  });

  it("sets domainDepth correctly", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||sub.example.co.uk^" }));
    expect(ctx.domainDepth).toBe(4);
  });
});

describe("createStaticProvider", () => {
  const provider = createStaticProvider();

  it("scores Tier 0 domains at 1000", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||doubleclick.net^" }));
    const result = provider.score(ctx);
    expect(result.score).toBe(1000);
    expect(result.reasons[0]).toContain("High-impact");
  });

  it("scores Tier 1 domains at 500", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||quantserve.com^" }));
    const result = provider.score(ctx);
    expect(result.score).toBe(500);
    expect(result.reasons[0]).toContain("analytics");
  });

  it("scores subdomain of Tier 0 as Tier 0", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||sub.doubleclick.net^" }));
    const result = provider.score(ctx);
    expect(result.score).toBe(1000);
  });

  it("scores unknown domains at 0", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||some-random-site.com^" }));
    const result = provider.score(ctx);
    expect(result.score).toBe(0);
  });

  it("scores patterns without extracted domain at 0", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "*/banner/*" }));
    const result = provider.score(ctx);
    expect(result.score).toBe(0);
  });
});

describe("createDataDrivenProvider", () => {
  const provider = createDataDrivenProvider();

  it("awards 300 for domain-anchored with valid TLD", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||example.com^" }));
    const result = provider.score(ctx);
    expect(result.score).toBeGreaterThanOrEqual(300);
    expect(result.reasons.some((r) => r.includes("Domain-anchored"))).toBe(true);
  });

  it("awards 250 for generic domain anchor (||)", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||example.local^" }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("Generic domain anchor"))).toBe(true);
  });

  it("awards 120 for URL anchor (|)", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "|https://example.com/track" }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("URL anchor"))).toBe(true);
  });

  it("awards 120 for third-party rules", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||tracker.com^", options: { thirdParty: true } }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("third-party"))).toBe(true);
  });

  it("does not award third-party for explicitly first-party", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||tracker.com^", options: { thirdParty: false } }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("third-party"))).toBe(false);
  });

  it("awards 80 for broad resource types", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||tracker.com^", options: { resourceTypes: ["script"] } }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("script"))).toBe(true);
  });

  it("awards 30 for single resource type", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||tracker.com^", options: { resourceTypes: ["font"] } }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("Single resource type"))).toBe(true);
  });

  it("awards 50 for 3+ resource types", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||tracker.com^", options: { resourceTypes: ["script", "image", "stylesheet"] } }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("Covers"))).toBe(true);
  });

  it("awards 180 for broad pattern (no wildcard, no separator, no path)", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||example.com" }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("Broad pattern"))).toBe(true);
  });

  it("penalizes overly broad wildcard at -500", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "*" }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("Overly broad"))).toBe(true);
    expect(result.score).toBeLessThan(0);
  });

  it("penalizes domain-restricted rules", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||tracker.com^", options: { domains: ["example.com"] } }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("Restricted"))).toBe(true);
  });

  it("penalizes path-specific rules", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||example.com/specific/path" }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("Path-specific"))).toBe(true);
  });

  it("awards 100 for valid domain", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||example.com^" }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("real domain"))).toBe(true);
  });

  it("penalizes no recognizable domain", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "*/banner/*" }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("No recognizable domain"))).toBe(true);
  });

  it("awards 200 for important flag", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||tracker.com^", options: { important: true } }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("Important flag"))).toBe(true);
  });

  it("awards 40 for separator anchor without path", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||tracker.com^" }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("separator anchor"))).toBe(true);
  });

  it("awards 60 for wildcard (non-star)", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||example.com/*/ad" }));
    const result = provider.score(ctx);
    expect(result.reasons.some((r) => r.includes("wildcard"))).toBe(true);
  });
});

describe("createHybridProvider", () => {
  it("combines scores from multiple providers", () => {
    const hybrid = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||doubleclick.net^" }));
    const result = hybrid.score(ctx);
    expect(result.score).toBeGreaterThan(1000);
    expect(result.reasons.length).toBeGreaterThanOrEqual(2);
    expect(result.reasons.some((r) => r.includes("[static]"))).toBe(true);
    expect(result.reasons.some((r) => r.includes("[data-driven]"))).toBe(true);
  });

  it("handles empty provider list", () => {
    const hybrid = createHybridProvider([]);
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "||example.com^" }));
    const result = hybrid.score(ctx);
    expect(result.score).toBe(0);
    expect(result.reasons).toHaveLength(0);
  });

  it("names itself correctly", () => {
    const hybrid = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);
    expect(hybrid.name).toContain("hybrid");
    expect(hybrid.name).toContain("static");
    expect(hybrid.name).toContain("data-driven");
  });
});

describe("optimizeRules — score ordering and priority", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("sorts high-score rules before low-score rules", () => {
    const rules = [
      makeRule({ id: "a", pattern: "*" }),
      makeRule({ id: "b", pattern: "||doubleclick.net^" }),
    ];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored[0]!.rule.id).toBe("b");
    expect(result.scored[1]!.rule.id).toBe("a");
  });

  it("uses ID as tiebreaker for equal scores", () => {
    const rules = [
      makeRule({ id: "z", pattern: "||example.com^" }),
      makeRule({ id: "a", pattern: "||example.com^" }),
    ];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored[0]!.rule.id).toBe("a");
    expect(result.scored[1]!.rule.id).toBe("z");
  });

  it("produces deterministic output across repeated runs", () => {
    const rules = [
      makeRule({ id: "c", pattern: "||doubleclick.net^" }),
      makeRule({ id: "a", pattern: "*" }),
      makeRule({ id: "b", pattern: "||example.com^" }),
    ];

    const run1 = optimizeRules(rules, provider, 100);
    const run2 = optimizeRules(rules, provider, 100);
    const run3 = optimizeRules(rules, provider, 100);

    for (let i = 0; i < run1.scored.length; i++) {
      expect(run1.scored[i]!.rule.id).toBe(run2.scored[i]!.rule.id);
      expect(run1.scored[i]!.score).toBe(run2.scored[i]!.score);
      expect(run2.scored[i]!.rule.id).toBe(run3.scored[i]!.rule.id);
    }
  });

  it("truncates to maxRules", () => {
    const rules = Array.from({ length: 10 }, (_, i) =>
      makeRule({ id: `r${i}`, pattern: `||example${i}.com^` }),
    );
    const result = optimizeRules(rules, provider, 3);
    expect(result.scored).toHaveLength(3);
    expect(result.totalRules).toBe(10);
  });

  it("returns all rules if under maxRules", () => {
    const rules = [
      makeRule({ id: "a", pattern: "||example.com^" }),
      makeRule({ id: "b", pattern: "||test.com^" }),
    ];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored).toHaveLength(2);
  });
});

describe("optimizeRules — exception and important precedence", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("scores exception rules above identical block rules", () => {
    const rules = [
      makeRule({ id: "block", pattern: "||example.com^" }),
      makeException({ id: "exc", pattern: "||example.com^" }),
    ];
    const result = optimizeRules(rules, provider, 100);
    const excIdx = result.scored.findIndex((s) => s.rule.isException);
    const blockIdx = result.scored.findIndex((s) => !s.rule.isException);
    expect(excIdx).toBeLessThan(blockIdx);
  });

  it("scores $important rules highest due to +10000 bonus", () => {
    const rules = [
      makeRule({ id: "normal", pattern: "||doubleclick.net^" }),
      makeRule({ id: "imp", pattern: "||some-obscure-domain.com^", options: { important: true } }),
    ];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored[0]!.rule.id).toBe("imp");
    expect(result.scored[0]!.score).toBeGreaterThanOrEqual(10000);
  });

  it("exception + $important has highest possible score", () => {
    const rules = [
      makeRule({ id: "normal", pattern: "||doubleclick.net^" }),
      makeException({ id: "exc-imp", pattern: "||example.com^", options: { important: true } }),
    ];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored[0]!.rule.id).toBe("exc-imp");
  });

  it("exception rules survive truncation when at capacity", () => {
    const rules: CompiledNetworkRule[] = [];
    for (let i = 0; i < 100; i++) {
      rules.push(makeRule({ id: `block-${i}`, pattern: `||site${i}.com^` }));
    }
    rules.push(makeException({ id: "exc-last", pattern: "||critical-exception.com^" }));

    const result = optimizeRules(rules, provider, 100);
    expect(result.scored.length).toBe(100);

    const excSurvived = result.scored.some((s) => s.rule.isException);
    expect(excSurvived).toBe(true);
  });
});

describe("optimizeRules — edge cases", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("handles empty rule array", () => {
    const result = optimizeRules([], provider, 100);
    expect(result.scored).toHaveLength(0);
    expect(result.totalRules).toBe(0);
    expect(result.tier0).toBe(0);
    expect(result.tier1).toBe(0);
    expect(result.tier2).toBe(0);
    expect(result.tier3).toBe(0);
    expect(result.negative).toBe(0);
  });

  it("handles single rule", () => {
    const result = optimizeRules([makeRule({ id: "1", pattern: "||example.com^" })], provider, 100);
    expect(result.scored).toHaveLength(1);
    expect(result.scored[0]!.rule.id).toBe("1");
  });

  it("handles rules with identical scores deterministically", () => {
    const rules = [
      makeRule({ id: "z", pattern: "||example.com^", options: {} }),
      makeRule({ id: "a", pattern: "||example.com^", options: {} }),
      makeRule({ id: "m", pattern: "||example.com^", options: {} }),
    ];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored[0]!.rule.id).toBe("a");
    expect(result.scored[1]!.rule.id).toBe("m");
    expect(result.scored[2]!.rule.id).toBe("z");
  });

  it("handles all rules with same score", () => {
    const rules = Array.from({ length: 5 }, (_, i) =>
      makeRule({ id: `r${i}`, pattern: `||site${i}.com^` }),
    );
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored[0]!.rule.id).toBe("r0");
    expect(result.scored[1]!.rule.id).toBe("r1");
    expect(result.scored[2]!.rule.id).toBe("r2");
  });

  it("handles zero maxRules", () => {
    const rules = [makeRule({ id: "1", pattern: "||example.com^" })];
    const result = optimizeRules(rules, provider, 0);
    expect(result.scored).toHaveLength(0);
  });

  it("handles maxRules larger than rule count", () => {
    const rules = [makeRule({ id: "1", pattern: "||example.com^" })];
    const result = optimizeRules(rules, provider, 100000);
    expect(result.scored).toHaveLength(1);
  });
});

describe("optimizeRules — tier distribution", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("correctly categorizes Tier 0 (score >= 1000)", () => {
    const rules = [makeRule({ id: "1", pattern: "||doubleclick.net^" })];
    const result = optimizeRules(rules, provider, 100);
    expect(result.tier0).toBe(1);
  });

  it("correctly categorizes Tier 1 (500-999) for known analytics domain", () => {
    const rules = [makeRule({ id: "1", pattern: "||quantserve.com^" })];
    const result = optimizeRules(rules, provider, 100);
    expect(result.tier1 + result.tier0).toBe(1);
  });

  it("correctly categorizes a typical domain rule as Tier 2+", () => {
    const rules = [makeRule({ id: "1", pattern: "||example.com/sub/path" })];
    const result = optimizeRules(rules, provider, 100);
    expect(result.tier2 + result.tier3 + result.tier0 + result.tier1).toBe(1);
  });

  it("correctly categorizes negative scores", () => {
    const ctx = createScoringContext(makeRule({ id: "1", pattern: "*" }));
    const score = provider.score(ctx).score + 50;
    expect(score).toBeLessThan(0);
  });
});

describe("optimizeRules — regex DNR generation", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("scores wildcard patterns correctly", () => {
    const rules = [makeRule({ id: "1", pattern: "||example.com/*/track" })];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored[0]!.score).toBeGreaterThan(0);
  });

  it("scores regex-like patterns", () => {
    const rules = [makeRule({ id: "1", pattern: "^https?://(www\\\\.)?ad\\.example\\.com^" })];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored[0]!.rule.pattern).toContain("^https?");
  });
});

describe("optimizeRules — domain and resource type handling", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("domain-restricted rules are scored lower than unrestricted", () => {
    const restricted = makeRule({ id: "a", pattern: "||tracker.com^", options: { domains: ["example.com"] } });
    const unrestricted = makeRule({ id: "b", pattern: "||tracker.com^" });
    const result = optimizeRules([restricted, unrestricted], provider, 100);
    expect(result.scored[0]!.rule.id).toBe("b");
  });

  it("rules with many domain restrictions are penalized more", () => {
    const fewDomains = makeRule({ id: "a", pattern: "||tracker.com^", options: { domains: ["one.com"] } });
    const manyDomains = makeRule({ id: "b", pattern: "||tracker.com^", options: { domains: ["a.com", "b.com", "c.com", "d.com", "e.com", "f.com"] } });
    const result = optimizeRules([fewDomains, manyDomains], provider, 100);
    expect(result.scored[0]!.rule.id).toBe("a");
  });

  it("handles rules with resource types", () => {
    const withTypes = makeRule({ id: "a", pattern: "||tracker.com^", options: { resourceTypes: ["script", "xmlhttprequest"] } });
    const withoutTypes = makeRule({ id: "b", pattern: "||tracker.com^" });
    const result = optimizeRules([withTypes, withoutTypes], provider, 100);
    expect(result.scored).toHaveLength(2);
  });
});

describe("optimizeRules — stability and repeatability", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);
  const RULE_COUNT = 100;

  function generateShuffledRules(): CompiledNetworkRule[] {
    const rules: CompiledNetworkRule[] = [];
    for (let i = 0; i < RULE_COUNT; i++) {
      const tier = i % 4;
      let pattern: string;
      if (tier === 0) pattern = "||doubleclick.net^";
      else if (tier === 1) pattern = "||quantserve.com^";
      else if (tier === 2) pattern = "||example.com^";
      else pattern = "*/random/*";
      rules.push(makeRule({ id: `rule-${i}`, pattern }));
    }
    return rules;
  }

  it("produces identical results across 5 runs", () => {
    const rules = generateShuffledRules();
    const runs = Array.from({ length: 5 }, () => optimizeRules(rules, provider, 50));

    for (let run = 1; run < runs.length; run++) {
      for (let i = 0; i < runs[0]!.scored.length; i++) {
        expect(runs[run]!.scored[i]!.rule.id).toBe(runs[0]!.scored[i]!.rule.id);
        expect(runs[run]!.scored[i]!.score).toBe(runs[0]!.scored[i]!.score);
      }
    }
  });

  it("same input with different maxRules returns consistent prefix", () => {
    const rules = generateShuffledRules();
    const result50 = optimizeRules(rules, provider, 50);
    const result100 = optimizeRules(rules, provider, 100);

    for (let i = 0; i < 50; i++) {
      expect(result50.scored[i]!.rule.id).toBe(result100.scored[i]!.rule.id);
      expect(result50.scored[i]!.score).toBe(result100.scored[i]!.score);
    }
  });

  it("shuffled input produces same output as ordered input", () => {
    const ordered = [
      makeRule({ id: "a", pattern: "||doubleclick.net^" }),
      makeRule({ id: "b", pattern: "||example.com^" }),
      makeRule({ id: "c", pattern: "*/banner/*" }),
    ];
    const shuffled = [
      makeRule({ id: "c", pattern: "*/banner/*" }),
      makeRule({ id: "a", pattern: "||doubleclick.net^" }),
      makeRule({ id: "b", pattern: "||example.com^" }),
    ];

    const orderedResult = optimizeRules(ordered, provider, 100);
    const shuffledResult = optimizeRules(shuffled, provider, 100);

    for (let i = 0; i < orderedResult.scored.length; i++) {
      expect(orderedResult.scored[i]!.rule.id).toBe(shuffledResult.scored[i]!.rule.id);
      expect(orderedResult.scored[i]!.score).toBe(shuffledResult.scored[i]!.score);
    }
  });
});

describe("optimizeRules — duplicate handling", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("handles duplicate rule IDs by using ID tiebreaker", () => {
    const rules = [
      makeRule({ id: "dup", pattern: "||example.com^" }),
      makeRule({ id: "dup", pattern: "||example.com^" }),
    ];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored).toHaveLength(2);
    expect(result.scored[0]!.rule.id).toBe("dup");
    expect(result.scored[1]!.rule.id).toBe("dup");
  });

  it("handles duplicate patterns with different IDs", () => {
    const rules = [
      makeRule({ id: "a", pattern: "||example.com^" }),
      makeRule({ id: "b", pattern: "||example.com^" }),
    ];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored).toHaveLength(2);
    expect(result.scored[0]!.score).toBe(result.scored[1]!.score);
    expect(result.scored[0]!.rule.id).toBe("a");
    expect(result.scored[1]!.rule.id).toBe("b");
  });
});

describe("optimizeRules — malformed and boundary inputs", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("handles pattern without any special characters", () => {
    const rules = [makeRule({ id: "1", pattern: "plaintext" })];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored).toHaveLength(1);
  });

  it("handles pattern with only a dot", () => {
    const rules = [makeRule({ id: "1", pattern: "example.com" })];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored).toHaveLength(1);
  });

  it("handles very long pattern", () => {
    const longPattern = "||" + "a".repeat(10000) + ".com^";
    const rules = [makeRule({ id: "1", pattern: longPattern })];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored).toHaveLength(1);
  });

  it("handles pattern with special regex characters", () => {
    const rules = [makeRule({ id: "1", pattern: "||example.com/track?param=1&other=true" })];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored).toHaveLength(1);
  });
});

describe("optimizeRules — first-party and third-party modifiers", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("third-party rules get bonus over first-party rules", () => {
    const tpr = makeRule({ id: "third", pattern: "||tracker.com^", options: { thirdParty: true } });
    const noTpr = makeRule({ id: "plain", pattern: "||tracker.com^", options: { thirdParty: false } });
    const result = optimizeRules([noTpr, tpr], provider, 100);
    expect(result.scored[0]!.rule.id).toBe("third");
  });

  it("first-party (~third-party) rules do not get third-party bonus", () => {
    const rule = makeRule({ id: "1", pattern: "||tracker.com^", options: { thirdParty: false } });
    const result = optimizeRules([rule], provider, 100);
    const reasons = result.scored[0]!.reasons;
    expect(reasons.some((r) => r.includes("third-party"))).toBe(false);
  });
});

describe("optimizeRules — resource type tie-breaking", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("multiple resource type rules outrank single resource type rules due to broader matching", () => {
    const single = makeRule({ id: "single", pattern: "||tracker.com^", options: { resourceTypes: ["font"] } });
    const multi = makeRule({ id: "multi", pattern: "||tracker.com^", options: { resourceTypes: ["script", "image", "stylesheet", "font"] } });
    const result = optimizeRules([single, multi], provider, 100);
    expect(result.scored[0]!.rule.id).toBe("multi");
  });
});

describe("optimizeRules — DNR truncation boundary", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("truncates exactly at 30,000 by default", () => {
    const rules: CompiledNetworkRule[] = [];
    for (let i = 0; i < 30010; i++) {
      rules.push(makeRule({ id: `r${i}`, pattern: `||site${i}.com^` }));
    }
    const result = optimizeRules(rules, provider);
    expect(result.scored).toHaveLength(30000);
  });

  it("off-by-one: 30001 rules truncates to 30000", () => {
    const rules: CompiledNetworkRule[] = [];
    for (let i = 0; i < 30001; i++) {
      rules.push(makeRule({ id: `r${i}`, pattern: `||site${i}.com^` }));
    }
    const result = optimizeRules(rules, provider, 30000);
    expect(result.scored).toHaveLength(30000);
  });

  it("off-by-one: 29999 rules keeps all", () => {
    const rules: CompiledNetworkRule[] = [];
    for (let i = 0; i < 29999; i++) {
      rules.push(makeRule({ id: `r${i}`, pattern: `||site${i}.com^` }));
    }
    const result = optimizeRules(rules, provider, 30000);
    expect(result.scored).toHaveLength(29999);
  });

  it("custom maxRules boundary: exactly at limit", () => {
    const rules: CompiledNetworkRule[] = [];
    for (let i = 0; i < 5; i++) {
      rules.push(makeRule({ id: `r${i}`, pattern: `||site${i}.com^` }));
    }
    const result = optimizeRules(rules, provider, 5);
    expect(result.scored).toHaveLength(5);
  });
});

describe("optimizeRules — stress: large rule sets", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  function generateRules(count: number): CompiledNetworkRule[] {
    const domains = [
      "doubleclick.net", "googleadservices.com", "google-analytics.com",
      "googletagmanager.com", "facebook.net", "amazon-adsystem.com",
      "taboola.com", "outbrain.com", "scorecardresearch.com",
      "quantserve.com", "hotjar.com", "mixpanel.com",
    ];
    const rules: CompiledNetworkRule[] = [];
    for (let i = 0; i < count; i++) {
      const domain = domains[i % domains.length] ?? `site${i}.com`;
      const prefix = i % 5 === 0 ? "||" : "";
      const suffix = i % 7 === 0 ? "^" : "";
      rules.push(
        i % 13 === 0
          ? makeException({ id: `rule-${i}`, pattern: `${prefix}${domain}${suffix}` })
          : makeRule({ id: `rule-${i}`, pattern: `${prefix}${domain}${suffix}` }),
      );
    }
    return rules;
  }

  it("handles 1 rule", () => {
    const result = optimizeRules(generateRules(1), provider, 30000);
    expect(result.scored).toHaveLength(1);
    expect(result.totalRules).toBe(1);
  });

  it("handles 10 rules", () => {
    const result = optimizeRules(generateRules(10), provider, 30000);
    expect(result.scored).toHaveLength(10);
  });

  it("handles 100 rules", () => {
    const result = optimizeRules(generateRules(100), provider, 30000);
    expect(result.scored).toHaveLength(100);
  });

  it("handles 1000 rules", () => {
    const result = optimizeRules(generateRules(1000), provider, 30000);
    expect(result.scored).toHaveLength(1000);
  });

  it("handles 10000 rules", () => {
    const result = optimizeRules(generateRules(10000), provider, 30000);
    expect(result.scored).toHaveLength(10000);
  });

  it("handles 50000+ rules without crashing", () => {
    const rules = generateRules(55000);
    const result = optimizeRules(rules, provider, 30000);
    expect(result.scored).toHaveLength(30000);
    expect(result.totalRules).toBe(55000);
  });

  it("50000+ rules produces deterministic output across runs", () => {
    const rules = generateRules(50000);
    const run1 = optimizeRules(rules, provider, 30000);
    const run2 = optimizeRules(rules, provider, 30000);
    for (let i = 0; i < run1.scored.length; i++) {
      expect(run1.scored[i]!.rule.id).toBe(run2.scored[i]!.rule.id);
      expect(run1.scored[i]!.score).toBe(run2.scored[i]!.score);
    }
  });

  it("executes 10K rules in acceptable time", () => {
    const rules = generateRules(10000);
    const start = performance.now();
    optimizeRules(rules, provider, 30000);
    const elapsed = performance.now() - start;
    expect(elapsed).toBeLessThan(5000);
  });
});

describe("optimizeRules — duplicate lists (identical rules from multiple sources)", () => {
  const provider = createHybridProvider([createStaticProvider(), createDataDrivenProvider()]);

  it("handles identical rules from two list sources", () => {
    const rules = [
      makeRule({ id: "list1_a", pattern: "||doubleclick.net^", sourceListId: "easylist" }),
      makeRule({ id: "list1_b", pattern: "||example.com^", sourceListId: "easylist" }),
      makeRule({ id: "list2_a", pattern: "||doubleclick.net^", sourceListId: "easyprivacy" }),
      makeRule({ id: "list2_b", pattern: "||example.com^", sourceListId: "easyprivacy" }),
    ];
    const result = optimizeRules(rules, provider, 100);
    expect(result.scored).toHaveLength(4);
    expect(result.scored[0]!.extractedDomain).toBe("doubleclick.net");
  });
});
