export type CosmeticRuleAction = "hide" | "remove" | "inject" | "exception";

export interface CosmeticFilterRule {
  id: string;
  selector: string;
  domain: string | null;
  action: CosmeticRuleAction;
  script?: string;
  stylesheet?: string;
  listId: string;
}

export interface ParsedFilterList {
  rules: CosmeticFilterRule[];
  count: number;
}

export function parseCosmeticFilter(
  line: string,
  listId: string,
  index: number,
): CosmeticFilterRule | null {
  const trimmed = line.trim();

  if (trimmed === "" || trimmed.startsWith("!")) return null;

  let domain: string | null = null;
  let selector = trimmed;
  let action: CosmeticRuleAction = "hide";

  if (trimmed.includes("#@#")) {
    action = "exception";
    const parts = trimmed.split("#@#");
    selector = parts[1] ?? "";
  }

  if (trimmed.includes("#$#")) {
    action = "remove";
    const parts = trimmed.split("#$#");
    selector = parts[1] ?? "";
  } else {
    const domainSepIndex = trimmed.indexOf("##");
    if (domainSepIndex >= 0) {
      const domainPart = trimmed.slice(0, domainSepIndex);
      selector = trimmed.slice(domainSepIndex + 2);
      if (domainPart && domainPart !== "*") {
        const parts = domainPart.split(",");
        for (const d of parts) {
          const dtrimmed = d.trim();
          if (dtrimmed.startsWith("~")) continue;
          domain = dtrimmed;
          break;
        }
      }
    }
  }

  if (trimmed.startsWith("||") && selector.includes("##")) {
    return null;
  }

  return {
    id: `cosmetic_${listId}_${index}`,
    selector,
    domain,
    action,
    listId,
  };
}

const ABP_CONTAINS_RE = /:-abp-contains\(/g;
const MATCHES_ATTR_RE = /:matches-attr\(([^)]+)\)/g;
const MATCHES_PROPERTY_RE = /:matches-property\(([^)]+)\)/g;
const XPATH_RE = /:xpath\([^)]+\)/g;
const STYLE_RE = /:style\(([^)]*)\)/g;

export function transformProceduralSelector(selector: string): string | null {
  let result = selector;

  if (XPATH_RE.test(result)) {
    console.warn(`[Atlas] Skipping :xpath() selector (not supported in CSS): ${selector}`);
    return null;
  }

  result = result.replace(ABP_CONTAINS_RE, ":contains(");

  result = result.replace(MATCHES_ATTR_RE, (_match, args: string) => {
    const parts = args.split(",").map((p: string) => p.trim());
    const attrSelectors = parts.map((p: string) => {
      const eqIdx = p.indexOf("=");
      if (eqIdx >= 0) {
        const name = p.slice(0, eqIdx).trim();
        const value = p.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
        return `[${name}*="${CSS.escape(value)}"]`;
      }
      return `[${p}]`;
    });
    return attrSelectors.join("");
  });

  result = result.replace(MATCHES_PROPERTY_RE, (_match, _args: string) => {
    return "";
  });

  result = result.replace(STYLE_RE, (_match, _css: string) => {
    return "";
  });

  if (!result || result.trim() === "") return null;

  return result;
}

export function extractStyleInjection(selector: string): { selector: string; style: string } | null {
  const match = STYLE_RE.exec(selector);
  if (!match) return null;
  const css = match[1]?.trim();
  if (!css) return null;
  const cleaned = selector.replace(STYLE_RE, "").trim();
  return { selector: cleaned || "*", style: css };
}

export function buildHideStyleSheet(rules: CosmeticFilterRule[]): string {
  if (rules.length === 0) return "";

  const hideRules = rules.filter((r) => r.action === "hide");
  if (hideRules.length === 0) return "";

  const validSelectors: string[] = [];
  const styleInjections: Array<{ selector: string; style: string }> = [];

  for (const rule of hideRules) {
    if (!rule.selector) continue;

    const styleInjection = extractStyleInjection(rule.selector);
    if (styleInjection) {
      styleInjections.push(styleInjection);
      continue;
    }

    const transformed = transformProceduralSelector(rule.selector);
    if (transformed === null) continue;

    try {
      if (typeof document !== "undefined") {
        document.querySelector(transformed);
      }
      validSelectors.push(transformed);
    } catch {
      console.warn(`[Atlas] Skipping invalid CSS selector: ${transformed} (from: ${rule.selector})`);
    }
  }

  let css = "";
  if (validSelectors.length > 0) {
    css += `${validSelectors.join(",\n")} {\n  display: none !important;\n}`;
  }
  for (const si of styleInjections) {
    if (css) css += "\n\n";
    css += `${si.selector} {\n  ${si.style}\n}`;
  }

  return css;
}

export function buildRemoveStyleSheet(rules: CosmeticFilterRule[]): string {
  const removeRules = rules.filter((r) => r.action === "remove");
  if (removeRules.length === 0) return "";

  const validSelectors: string[] = [];

  for (const rule of removeRules) {
    if (!rule.selector) continue;

    const transformed = transformProceduralSelector(rule.selector);
    if (transformed === null) continue;

    try {
      if (typeof document !== "undefined") {
        document.querySelector(transformed);
      }
      validSelectors.push(transformed);
    } catch {
      console.warn(`[Atlas] Skipping invalid CSS selector: ${transformed} (from: ${rule.selector})`);
    }
  }

  if (validSelectors.length === 0) return "";

  return `${validSelectors.join(",\n")} {\n  display: none !important;\n  height: 0 !important;\n  width: 0 !important;\n  overflow: hidden !important;\n  position: absolute !important;\n  visibility: hidden !important;\n}`;
}
