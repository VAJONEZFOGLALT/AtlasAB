import type { RequestType, BlockingCategory } from "../events";

export interface CompiledRule {
  id: string;
  listId: string;
  pattern: string;
  category: BlockingCategory;
  source: string;
  domain?: string;
}

export interface MatchResult {
  matched: boolean;
  ruleId: string | null;
  ruleListId: string | null;
  category: BlockingCategory;
}

export interface RuleMatcher {
  loadRules(rules: CompiledRule[]): void;
  match(
    url: string,
    type: RequestType,
    sourceDomain: string,
  ): Promise<MatchResult>;
  getRuleCount(): number;
  clear(): void;
}

export function createRuleMatcher(): RuleMatcher {
  let rules: CompiledRule[] = [];

  function matchUrl(
    url: string,
    pattern: string,
  ): boolean {
    if (pattern === "*" || pattern === "||*") return true;

    const urlLower = url.toLowerCase();
    const patternLower = pattern.toLowerCase();

    if (pattern.startsWith("||")) {
      const domain = pattern.slice(2);
      try {
        const parsed = new URL(urlLower);
        return (
          parsed.hostname === domain ||
          parsed.hostname.endsWith(`.${domain}`)
        );
      } catch {
        return urlLower.includes(domain);
      }
    }

    if (pattern.startsWith("|") && pattern.endsWith("|")) {
      const prefix = pattern.slice(1, -1);
      return urlLower.startsWith(prefix);
    }

    if (pattern.startsWith("|")) {
      const prefix = pattern.slice(1);
      return urlLower.startsWith(prefix);
    }

    if (pattern.endsWith("|")) {
      const suffix = pattern.slice(0, -1);
      return urlLower.endsWith(suffix);
    }

    const regex = pattern
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*");

    try {
      return new RegExp(regex, "i").test(url);
    } catch {
      return urlLower.includes(patternLower);
    }
  }

  function matchDomain(
    sourceDomain: string,
    ruleDomain: string | undefined,
  ): boolean {
    if (!ruleDomain) return true;
    return sourceDomain === ruleDomain || sourceDomain.endsWith(`.${ruleDomain}`);
  }

  return {
    loadRules(newRules: CompiledRule[]) {
      rules = newRules;
    },

    async match(url, _type, sourceDomain) {
      for (const rule of rules) {
        if (!matchDomain(sourceDomain, rule.domain)) continue;
        if (!matchUrl(url, rule.pattern)) continue;

        return {
          matched: true,
          ruleId: rule.id,
          ruleListId: rule.listId,
          category: rule.category,
        };
      }

      return {
        matched: false,
        ruleId: null,
        ruleListId: null,
        category: "other",
      };
    },

    getRuleCount() {
      return rules.length;
    },

    clear() {
      rules = [];
    },
  };
}
