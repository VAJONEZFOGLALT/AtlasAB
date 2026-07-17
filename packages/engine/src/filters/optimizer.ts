import type { CompiledNetworkRule } from "./types";

export interface RuleScore {
  rule: CompiledNetworkRule;
  score: number;
  reasons: string[];
  extractedDomain: string | null;
}

export interface ScoredRuleSet {
  scored: RuleScore[];
  totalRules: number;
  tier0: number;
  tier1: number;
  tier2: number;
  tier3: number;
  negative: number;
}

export interface ScoringContext {
  rule: CompiledNetworkRule;
  pattern: string;
  extractedDomain: string | null;
  domainDepth: number;
  hasValidDomain: boolean;
}

export interface ScoreProvider {
  readonly name: string;
  score(ctx: ScoringContext): { score: number; reasons: string[] };
}

export type OptimizerStrategy = "data-driven" | "static" | "hybrid";

export interface OptimizerConfig {
  strategy: OptimizerStrategy;
  maxRules: number;
}

export function createScoringContext(rule: CompiledNetworkRule): ScoringContext {
  const pattern = rule.pattern;
  const domain = extractDomainFromPattern(pattern);
  const hasValidDomain = domain !== null && domain.includes(".");
  const domainDepth = domain ? domain.split(".").length : 0;

  return { rule, pattern, extractedDomain: domain, domainDepth, hasValidDomain };
}

export function extractDomainFromPattern(pattern: string): string | null {
  let domain: string | null = null;

  if (pattern.startsWith("||")) {
    domain = pattern.slice(2);
  } else if (pattern.startsWith("|")) {
    domain = pattern.slice(1);
  } else {
    domain = pattern;
  }

  const slashIndex = domain.indexOf("/");
  if (slashIndex > 0) domain = domain.slice(0, slashIndex);

  const caretIndex = domain.indexOf("^");
  if (caretIndex > 0) domain = domain.slice(0, caretIndex);

  const starIndex = domain.indexOf("*");
  if (starIndex > 0) domain = domain.slice(0, starIndex);

  return domain && domain.includes(".") ? domain : null;
}

const STATIC_TIER0: ReadonlySet<string> = new Set([
  "doubleclick.net", "googlesyndication.com", "googleadservices.com",
  "google-analytics.com", "googletagmanager.com", "facebook.net",
  "connect.facebook.net", "amazon-adsystem.com", "taboola.com",
  "outbrain.com", "scorecardresearch.com", "pagead2.googlesyndication.com",
  "adservice.google.com", "ad.doubleclick.net", "fls.doubleclick.net",
  "stats.g.doubleclick.net", "td.doubleclick.net", "pixel.facebook.com",
  "analytics.facebook.com", "adsrvr.org", "adnxs.com", "rubiconproject.com",
  "criteo.com", "criteo.net", "openx.net", "pubmatic.com",
  "casalemedia.com", "moatads.com", "agkn.com", "adsafeprotected.com",
  "facebook.com",
  "ws-na.amazon-adsystem.com", "aax.amazon-adsystem.com",
  "aax-us-east.amazon-adsystem.com", "d1.aws-static.com",
  "fls-na.amazon.com", "aax-us-iad.amazon.com",
  "aax-us-east.amazon.com", "m.media-amazon.com",
]);

const STATIC_TIER1: ReadonlySet<string> = new Set([
  "quantserve.com", "hotjar.com", "mouseflow.com", "fullstory.com",
  "amplitude.com", "mixpanel.com", "segment.io", "segment.com",
  "optimizely.com", "crazyegg.com", "luckyorange.com", "clarity.ms",
  "demdex.net", "krxd.net", "bluekai.com", "exelator.com", "rlcdn.com",
  "contextweb.com", "sharethis.com", "addthis.com", "disqus.com",
  "adzerk.net", "exponential.com", "tribalfusion.com", "turn.com",
]);

function domainMatchesAny(domain: string, set: ReadonlySet<string>): boolean {
  const lower = domain.toLowerCase();
  if (set.has(lower)) return true;
  for (const entry of set) {
    if (lower.endsWith(`.${entry}`)) return true;
  }
  return false;
}

export function createStaticProvider(): ScoreProvider {
  return {
    name: "static",
    score(ctx) {
      let score = 0;
      const reasons: string[] = [];

      if (ctx.extractedDomain) {
        const lower = ctx.extractedDomain.toLowerCase();
        if (domainMatchesAny(lower, STATIC_TIER0)) {
          score += 1000;
          reasons.push(`High-impact advertising domain`);
        } else if (domainMatchesAny(lower, STATIC_TIER1)) {
          score += 500;
          reasons.push(`Known analytics/tracking domain`);
        }
      }

      return { score, reasons };
    },
  };
}

export function createDataDrivenProvider(): ScoreProvider {
  return {
    name: "data-driven",
    score(ctx) {
      let score = 0;
      const reasons: string[] = [];
      const { pattern, rule, hasValidDomain, domainDepth } = ctx;

      if (pattern.startsWith("||") && hasValidDomain) {
        const withoutSlash = extractDomainFromPattern(pattern);
        if (withoutSlash) {
          const parts = withoutSlash.toLowerCase().split(".");
          const tld = parts[parts.length - 1];
          if (tld && ["com", "org", "net", "io", "co", "uk", "de", "fr", "jp", "ru", "au"].includes(tld) && parts.length >= 2) {
            score += 300;
            reasons.push("Domain-anchored with valid TLD");
          }
        }
      }

      if (pattern.startsWith("||")) {
        score += 250;
        reasons.push("Generic domain anchor");
      } else if (pattern.startsWith("|")) {
        score += 120;
        reasons.push("URL anchor");
      }

      if (rule.options.thirdParty !== false) {
        score += 120;
        reasons.push("Applies to third-party requests");
      }

      const knownBroadResourceTypes = ["script", "xmlhttprequest", "image"];
      if (rule.options.resourceTypes && rule.options.resourceTypes.length > 0) {
        const broadTypes = rule.options.resourceTypes.filter((t) =>
          knownBroadResourceTypes.includes(t),
        );
        if (broadTypes.length > 0) {
          score += 80;
          reasons.push(`Targets ${broadTypes.join("/")} — common tracking vectors`);
        }
        if (rule.options.resourceTypes.length === 1) {
          score += 30;
          reasons.push(`Single resource type: ${rule.options.resourceTypes[0]}`);
        }
        if (rule.options.resourceTypes.length >= 3) {
          score += 50;
          reasons.push(`Covers ${rule.options.resourceTypes.length} resource types`);
        }
      }

      const hasWildcard = pattern.includes("*");
      const hasSeparator = pattern.includes("^");
      const hasPath = pattern.includes("/") && !pattern.startsWith("/");

      if (!hasWildcard && !hasSeparator && !hasPath) {
        score += 180;
        reasons.push("Broad pattern — matches any subdomain/path");
      }

      if (hasWildcard) {
        if (pattern === "*") {
          score -= 500;
          reasons.push("Overly broad: matches everything");
        } else {
          score += 60;
          reasons.push("Contains wildcard — flexible matching");
        }
      }

      if (rule.options.domains && rule.options.domains.length > 0) {
        score -= 100 * Math.min(rule.options.domains.length, 5);
        reasons.push(`Restricted to ${rule.options.domains.length} specific site(s)`);
      }

      if (hasPath && !pattern.startsWith("/")) {
        score -= 40;
        reasons.push("Path-specific — narrower scope");
      }

      if (hasValidDomain) {
        score += 100;
        reasons.push("References a real domain");
        if (domainDepth <= 3) {
          score += 60;
          reasons.push("Top-level domain (max 3 subdomains)");
        }
      } else {
        score -= 100;
        reasons.push("No recognizable domain");
      }

      if (rule.options.important) {
        score += 200;
        reasons.push("Important flag");
      }

      if (pattern.includes("^") && !hasPath) {
        score += 40;
        reasons.push("Uses separator anchor — flexibility without overreach");
      }

      return { score, reasons };
    },
  };
}

export function createHybridProvider(providers: ScoreProvider[]): ScoreProvider {
  return {
    name: `hybrid(${providers.map((p) => p.name).join("+")})`,
    score(ctx) {
      let totalScore = 0;
      const allReasons: string[] = [];

      for (const provider of providers) {
        const result = provider.score(ctx);
        totalScore += result.score;
        for (const r of result.reasons) {
          allReasons.push(`[${provider.name}] ${r}`);
        }
      }

      return { score: totalScore, reasons: allReasons };
    },
  };
}

export function optimizeRules(
  rules: CompiledNetworkRule[],
  provider: ScoreProvider,
  maxRules: number = 30_000,
): ScoredRuleSet {
  const scored: RuleScore[] = rules.map((rule) => {
    const ctx = createScoringContext(rule);
    const result = provider.score(ctx);

    let score = result.score;
    const reasons = [...result.reasons];

    if (rule.options.important) {
      score += 10_000;
      reasons.push("[guaranteed] $important rule — guaranteed survival");
    }

    if (rule.isException) {
      score += 500;
      reasons.push("[priority] Exception rule — must outscore block rules");
    } else {
      score += 50;
      reasons.push("[base] Blocking rule");
    }

    return {
      rule,
      score,
      reasons,
      extractedDomain: ctx.extractedDomain,
    };
  });

  scored.sort((a, b) => {
    const diff = b.score - a.score;
    if (diff !== 0) return diff;
    return a.rule.id.localeCompare(b.rule.id);
  });

  const truncated = scored.slice(0, maxRules);

  const tier0Count = truncated.filter((s) => s.score >= 1000).length;
  const tier1Count = truncated.filter((s) => s.score >= 500 && s.score < 1000).length;
  const tier2Count = truncated.filter((s) => s.score >= 200 && s.score < 500).length;
  const tier3Count = truncated.filter((s) => s.score >= 0 && s.score < 200).length;
  const negativeCount = truncated.filter((s) => s.score < 0).length;

  return {
    scored: truncated,
    totalRules: rules.length,
    tier0: tier0Count,
    tier1: tier1Count,
    tier2: tier2Count,
    tier3: tier3Count,
    negative: negativeCount,
  };
}
