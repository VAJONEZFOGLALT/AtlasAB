import type {
  CompiledNetworkRule,
  CompiledCosmeticRule,
} from "./types";
export type { DNRRule } from "../dnr/ruleCompiler";
import type { DNRRule } from "../dnr/ruleCompiler";

let dnrRuleIdCounter = 1;

function nextDNRId(): number {
  return dnrRuleIdCounter++;
}

const ALLOW_PRIORITY = 250;
const BLOCK_PRIORITY = 150;
const EXCEPTION_ALLOW_PRIORITY = 250;
const IMPORTANT_PRIORITY_BOOST = 100000;
const REDIRECT_PRIORITY = 100;
const CSP_PRIORITY = 300;

export function compileNetworkRuleToDNR(
  rule: CompiledNetworkRule,
): DNRRule | null {
  const isImportant = rule.options.important === true;
  const basePriority = rule.isException ? ALLOW_PRIORITY : BLOCK_PRIORITY;
  const priority = isImportant ? basePriority + IMPORTANT_PRIORITY_BOOST : basePriority;

  if (rule.options.csp) {
    const dnrRule: DNRRule = {
      id: nextDNRId(),
      priority: CSP_PRIORITY,
      action: {
        type: "modifyHeaders",
        responseHeaders: [{ header: "Content-Security-Policy", operation: "set", value: rule.options.csp }],
      },
      condition: {},
    };
    compileCondition(dnrRule, rule);
    return dnrRule;
  }

  if (rule.options.redirect) {
    const resourceName = rule.options.redirect;
    const extPath = `/resources/${resourceName}.js`;
    const dnrRule: DNRRule = {
      id: nextDNRId(),
      priority: REDIRECT_PRIORITY,
      action: { type: "redirect", redirect: { extensionPath: extPath } },
      condition: {},
    };
    compileCondition(dnrRule, rule);
    return dnrRule;
  }

  if (rule.options.removeparam && rule.options.removeparam.length > 0) {
    const dnrRule: DNRRule = {
      id: nextDNRId(),
      priority: REDIRECT_PRIORITY + 1,
      action: { type: "redirect", redirect: { transform: { queryTransform: { removeParams: rule.options.removeparam } } } },
      condition: {},
    };
    compileCondition(dnrRule, rule);
    return dnrRule;
  }

  const dnrRule: DNRRule = {
    id: nextDNRId(),
    priority,
    action: { type: rule.isException ? "allow" : "block" },
    condition: {},
  };

  const pattern = rule.pattern;

  if (pattern.startsWith("||")) {
    const domainPattern = pattern.slice(2);
    const hasSeparator = domainPattern.includes("^");
    if (hasSeparator) {
      const cleaned = domainPattern.replace(/\^/g, "");
      dnrRule.condition.urlFilter = `||${cleaned}`;
    } else {
      dnrRule.condition.urlFilter = `||${domainPattern}`;
    }
    dnrRule.priority = rule.isException ? EXCEPTION_ALLOW_PRIORITY : BLOCK_PRIORITY + 50;
  } else if (pattern.startsWith("|") && pattern.endsWith("|")) {
    dnrRule.condition.urlFilter = `|${pattern.slice(1, -1)}|`;
    if (rule.isException) dnrRule.priority = EXCEPTION_ALLOW_PRIORITY;
  } else if (pattern.startsWith("|")) {
    dnrRule.condition.urlFilter = `|${pattern.slice(1)}`;
    if (rule.isException) dnrRule.priority = EXCEPTION_ALLOW_PRIORITY;
  } else if (pattern.endsWith("|")) {
    dnrRule.condition.urlFilter = `${pattern.slice(0, -1)}|`;
    if (rule.isException) dnrRule.priority = EXCEPTION_ALLOW_PRIORITY;
  } else if (pattern.includes("*") || pattern.includes("^")) {
    let cleaned = pattern;
    cleaned = cleaned.replace(/\^/g, "");
    cleaned = cleaned.replace(/\*/g, "*");

    const needsAnchor = pattern.startsWith("||");
    if (needsAnchor) {
      cleaned = pattern.slice(2).replace(/\^/g, "").replace(/\*/g, "*");
      dnrRule.condition.urlFilter = `||${cleaned}`;
      dnrRule.priority = rule.isException ? EXCEPTION_ALLOW_PRIORITY : BLOCK_PRIORITY + 50;
    } else {
      dnrRule.condition.urlFilter = cleaned;
      if (rule.isException) dnrRule.priority = EXCEPTION_ALLOW_PRIORITY;
    }
  } else {
    dnrRule.condition.urlFilter = pattern;
    if (rule.isException) dnrRule.priority = EXCEPTION_ALLOW_PRIORITY;
  }

  compileCondition(dnrRule, rule);
  return dnrRule;
}

function compileCondition(dnrRule: DNRRule, rule: CompiledNetworkRule): void {
  if (rule.options.domains && rule.options.domains.length > 0) {
    dnrRule.condition.initiatorDomains = rule.options.domains;
  }

  if (rule.options.excludedDomains && rule.options.excludedDomains.length > 0) {
    dnrRule.condition.excludedInitiatorDomains = rule.options.excludedDomains;
  }

  if (rule.options.requestDomains && rule.options.requestDomains.length > 0) {
    dnrRule.condition.requestDomains = rule.options.requestDomains;
  }

  if (rule.options.resourceTypes && rule.options.resourceTypes.length > 0) {
    if (rule.options.resourceTypes[0] === "*") {
      // $all — expand to all supported DNR resource types
      dnrRule.condition.resourceTypes = [
        "main_frame", "sub_frame", "stylesheet", "script", "image",
        "font", "media", "websocket", "xmlhttprequest", "ping",
        "beacon", "other",
      ];
    } else {
      dnrRule.condition.resourceTypes = rule.options.resourceTypes;
    }
  }

  if (rule.options.excludedResourceTypes && rule.options.excludedResourceTypes.length > 0) {
    dnrRule.condition.excludedResourceTypes = rule.options.excludedResourceTypes;
  }

  if (rule.options.methods && rule.options.methods.length > 0) {
    dnrRule.condition.requestMethods = rule.options.methods;
  }

  if (rule.options.denyallow && rule.options.denyallow.length > 0) {
    dnrRule.condition.excludedInitiatorDomains = rule.options.denyallow;
  }

  if (rule.options.thirdParty === true) {
    dnrRule.condition.domainType = "thirdParty";
  } else if (rule.options.thirdParty === false) {
    dnrRule.condition.domainType = "firstParty";
  }

  if (rule.options.matchCase) {
    dnrRule.condition.isUrlFilterCaseSensitive = true;
  }
}

export function compileNetworkRulesToDNR(
  rules: CompiledNetworkRule[],
): { rules: DNRRule[]; count: number } {
  dnrRuleIdCounter = 1;
  const compiled: DNRRule[] = [];

  for (const rule of rules) {
    const dnrRule = compileNetworkRuleToDNR(rule);
    if (dnrRule) {
      compiled.push(dnrRule);
    }
  }

  return { rules: compiled, count: compiled.length };
}

function domainMatches(domain: string, ruleDomain: string): boolean {
  if (ruleDomain === domain) return true;
  if (domain.endsWith(`.${ruleDomain}`)) return true;
  return false;
}

export function compileCosmeticRulesForDomain(
  rules: CompiledCosmeticRule[],
  domain: string,
): { hide: CompiledCosmeticRule[]; remove: CompiledCosmeticRule[]; exceptions: CompiledCosmeticRule[] } {
  const hide: CompiledCosmeticRule[] = [];
  const remove: CompiledCosmeticRule[] = [];
  const exceptions: CompiledCosmeticRule[] = [];

  for (const rule of rules) {
    if (rule.domain === null || domainMatches(domain, rule.domain)) {
      if (rule.action === "hide") hide.push(rule);
      else if (rule.action === "remove") remove.push(rule);
      else if (rule.action === "exception") exceptions.push(rule);
    }
  }

  const exceptionSelectors = new Set(exceptions.map((e) => e.selector));

  const filteredHide = hide.filter((r) => !exceptionSelectors.has(r.selector));
  const filteredRemove = remove.filter((r) => !exceptionSelectors.has(r.selector));

  return { hide: filteredHide, remove: filteredRemove, exceptions };
}
