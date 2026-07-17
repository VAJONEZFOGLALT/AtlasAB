export {
  createScoringContext,
  extractDomainFromPattern,
  createStaticProvider,
  createDataDrivenProvider,
  createHybridProvider,
  optimizeRules,
} from "./optimizer";

export type {
  RuleScore,
  ScoredRuleSet,
  ScoringContext,
  ScoreProvider,
  OptimizerConfig,
  OptimizerStrategy,
} from "./optimizer";

import { createStaticProvider, optimizeRules, createScoringContext } from "./optimizer";
import type { CompiledNetworkRule } from "./types";
import type { ScoredRuleSet } from "./optimizer";

const staticProvider = createStaticProvider();

export function scoreRule(rule: CompiledNetworkRule) {
  const ctx = createScoringContext(rule);
  const result = staticProvider.score(ctx);
  return {
    rule,
    score: result.score + 50,
    reasons: result.reasons,
    extractedDomain: ctx.extractedDomain,
  };
}

export function scoreAndSortRules(rules: CompiledNetworkRule[]) {
  return optimizeRules(rules, staticProvider, 30_000);
}

export function getPriorityDistribution(scored: ScoredRuleSet, topN: number) {
  const GUARANTEED = [
    "doubleclick.net", "googlesyndication.com", "googleadservices.com",
    "google-analytics.com", "googletagmanager.com", "facebook.net",
    "connect.facebook.net", "amazon-adsystem.com", "taboola.com",
    "outbrain.com", "scorecardresearch.com",
  ];

  const topDomains = new Set<string>();
  for (let i = 0; i < Math.min(topN, scored.scored.length); i++) {
    const domain = scored.scored[i]!.extractedDomain;
    if (domain) topDomains.add(domain.toLowerCase());
  }

  const missing: string[] = [];
  let guaranteedSurvive = true;
  for (const g of GUARANTEED) {
    if (topDomains.has(g)) continue;
    const domainInAny = scored.scored.some(
      (s) => s.extractedDomain?.toLowerCase() === g,
    );
    if (domainInAny) {
      missing.push(g);
      guaranteedSurvive = false;
    }
  }

  return { guaranteedSurvive, topDomains: [...topDomains].slice(0, 100), missing };
}
