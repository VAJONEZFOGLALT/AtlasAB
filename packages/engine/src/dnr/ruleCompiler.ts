export type DNRRedirectTransform = {
  queryTransform?: { removeParams?: string[] };
};

export type DNRRedirect = {
  extensionPath?: string;
  transform?: DNRRedirectTransform;
};

export type DNRHeaderOperation = {
  header: string;
  operation: "set" | "append" | "remove";
  value?: string;
};

export interface DNRRule {
  id: number;
  priority: number;
  action: {
    type: "block" | "allow" | "redirect" | "modifyHeaders";
    redirect?: DNRRedirect;
    requestHeaders?: DNRHeaderOperation[];
    responseHeaders?: DNRHeaderOperation[];
  };
  condition: {
    urlFilter?: string;
    regexFilter?: string;
    isUrlFilterCaseSensitive?: boolean;
    domains?: string[];
    initiatorDomains?: string[];
    excludedDomains?: string[];
    excludedInitiatorDomains?: string[];
    requestDomains?: string[];
    domainType?: "firstParty" | "thirdParty";
    resourceTypes?: string[];
    excludedResourceTypes?: string[];
    requestMethods?: string[];
  };
}

export interface DNRRuleSet {
  rules: DNRRule[];
  compiledCount: number;
}

let ruleIdCounter = 1;

function nextRuleId(): number {
  return ruleIdCounter++;
}

export function compileRule(
  pattern: string,
  categoryDomain?: string,
): DNRRule | null {
  const dnrRule: DNRRule = {
    id: nextRuleId(),
    priority: 100,
    action: { type: "block" },
    condition: {},
  };

  if (pattern.startsWith("||")) {
    const domain = pattern.slice(2);
    dnrRule.condition.urlFilter = `||${domain}`;
    if (categoryDomain) {
      dnrRule.condition.domains = [categoryDomain];
    }
    dnrRule.priority = 150;
  } else if (pattern.startsWith("|") && pattern.endsWith("|")) {
    const url = pattern.slice(1, -1);
    dnrRule.condition.urlFilter = `|${url}|`;
  } else if (pattern.startsWith("|")) {
    const url = pattern.slice(1);
    dnrRule.condition.urlFilter = `|${url}`;
  } else if (pattern.endsWith("|")) {
    const url = pattern.slice(0, -1);
    dnrRule.condition.urlFilter = `${url}|`;
  } else if (pattern.includes("*") || pattern.includes("^")) {
    const regexStr = pattern
      .replace(/[.+?${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*")
      .replace(/\^/g, "(?:[^a-zA-Z0-9_.%-]|$)");
    try {
      new RegExp(regexStr);
      dnrRule.condition.regexFilter = regexStr;
      dnrRule.priority = 200;
    } catch {
      dnrRule.condition.urlFilter = pattern;
    }

    if (dnrRule.condition.regexFilter) {
      const rf = dnrRule.condition.regexFilter;
      const alreadyAnchored = rf.startsWith("^");
      const alreadyEndAnchored = rf.endsWith("$");
      const anchored = (alreadyAnchored ? rf : `^${rf}`) + (alreadyEndAnchored ? "" : "$");
      try {
        new RegExp(anchored);
        dnrRule.condition.regexFilter = anchored;
      } catch {
        dnrRule.condition.urlFilter = pattern;
        delete dnrRule.condition.regexFilter;
      }
    }
  } else {
    dnrRule.condition.urlFilter = pattern;
  }

  return dnrRule;
}

export function compileRules(
  patterns: { pattern: string; domain?: string }[],
): DNRRuleSet {
  ruleIdCounter = 1;
  const compiled: DNRRule[] = [];

  for (const entry of patterns) {
    const dnrRule = compileRule(entry.pattern, entry.domain);
    if (dnrRule) {
      compiled.push(dnrRule);
    }
  }

  return { rules: compiled, compiledCount: compiled.length };
}

export function createDNRSession(
  rules: { pattern: string; domain?: string }[],
): { updateRules: () => Promise<void>; clearRules: () => Promise<void> } {
  let currentIds: number[] = [];

  return {
    async updateRules() {
      const { rules: newRules } = compileRules(rules);
      currentIds = newRules.map((r) => r.id);

      await chrome.declarativeNetRequest.updateDynamicRules({
        removeRuleIds: currentIds,
      });

      if (newRules.length > 0) {
        await chrome.declarativeNetRequest.updateDynamicRules({
          addRules: newRules as chrome.declarativeNetRequest.Rule[],
        });
      }
    },

    async clearRules() {
      if (currentIds.length > 0) {
        await chrome.declarativeNetRequest.updateDynamicRules({
          removeRuleIds: currentIds,
        });
      }
      currentIds = [];
    },
  };
}
