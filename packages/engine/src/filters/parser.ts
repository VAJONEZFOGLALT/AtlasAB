import type {
  CompiledNetworkRule,
  CompiledCosmeticRule,
  ScriptletRule,
  ParseResult,
  ParseStats,
  RuleOptions,
} from "./types";

function emptyStats(): ParseStats {
  return {
    totalLines: 0,
    comments: 0,
    emptyLines: 0,
    networkRules: 0,
    cosmeticRules: 0,
    scriptletRules: 0,
    exceptions: 0,
    unsupported: 0,
    invalid: 0,
    skipped: 0,
  };
}

function parseOptions(suffix: string): RuleOptions {
  const options: RuleOptions = {};
  if (!suffix.startsWith("$")) return options;

  const parts = suffix.slice(1).split(",");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed === "third-party") options.thirdParty = true;
    else if (trimmed === "~third-party") options.thirdParty = false;
    else if (trimmed === "match-case") options.matchCase = true;
    else if (trimmed === "important") options.important = true;
    else if (trimmed === "all") {
      options.resourceTypes = ["*"];
    } else if (trimmed.startsWith("redirect=")) {
      options.redirect = trimmed.slice(9);
    } else if (trimmed.startsWith("redirect-rule=")) {
      options.redirectRule = trimmed.slice(14);
    } else if (trimmed.startsWith("removeparam=")) {
      const val = trimmed.slice(12);
      if (val.startsWith("/") && val.endsWith("/")) {
        const regex = val.slice(1, -1);
        options.removeparam = [regex];
      } else if (val.includes("|")) {
        options.removeparam = val.split("|");
      } else if (val) {
        options.removeparam = [val];
      }
    } else if (trimmed === "removeparam") {
      options.removeparam = [];
    } else if (trimmed.startsWith("csp=")) {
      options.csp = trimmed.slice(4);
    } else if (trimmed.startsWith("domain=")) {
      const domainPart = trimmed.slice(7);
      options.domains = domainPart.split("|").filter((d) => !d.startsWith("~"));
      options.excludedDomains = domainPart.split("|").filter((d) => d.startsWith("~")).map((d) => d.slice(1));
    } else if (trimmed.startsWith("~domain=")) {
      // skip exclusion-only domain option
    } else if (trimmed.startsWith("denyallow=")) {
      options.denyallow = trimmed.slice(10).split("|");
    } else if (trimmed.startsWith("method=")) {
      options.methods = trimmed.slice(7).split("|");
    } else if (trimmed === "ghide" || trimmed === "shide") {
      // cosmetic filter hints, ignore
    } else if (trimmed === "popup") {
      console.warn("`$popup` is not directly supported in DNR; rule parsed but popup blocking may not work");
    } else if (trimmed === "object" || trimmed === "object-subrequest") {
      console.warn("`$object`/`$object-subrequest` mapped to `other` (lossy mapping)");
      if (!options.resourceTypes) options.resourceTypes = [];
      options.resourceTypes.push("other");
    } else if (trimmed === "xhr") {
      if (!options.resourceTypes) options.resourceTypes = [];
      options.resourceTypes.push("xmlhttprequest");
    } else if (trimmed === "webtransport" || trimmed === "webbundle") {
      if (!options.resourceTypes) options.resourceTypes = [];
      options.resourceTypes.push("other");
    } else if (trimmed.startsWith("~")) {
      const negated = trimmed.slice(1);
      const negResourceMap: Record<string, string> = {
        script: "script",
        image: "image",
        stylesheet: "stylesheet",
        font: "font",
        media: "media",
        websocket: "websocket",
        xmlhttprequest: "xmlhttprequest",
        subdocument: "sub_frame",
        document: "main_frame",
        ping: "ping",
        beacon: "beacon",
        other: "other",
        object: "other",
        "object-subrequest": "other",
        xhr: "xmlhttprequest",
        webtransport: "other",
        webbundle: "other",
      };
      if (negated in negResourceMap) {
        if (!options.excludedResourceTypes) options.excludedResourceTypes = [];
        options.excludedResourceTypes.push(negResourceMap[negated]!);
      }
    } else {
      const resourceMap: Record<string, string> = {
        script: "script",
        image: "image",
        stylesheet: "stylesheet",
        font: "font",
        media: "media",
        websocket: "websocket",
        xmlhttprequest: "xmlhttprequest",
        subdocument: "sub_frame",
        document: "main_frame",
        ping: "ping",
        beacon: "beacon",
        other: "other",
      };
      if (trimmed in resourceMap) {
        if (!options.resourceTypes) options.resourceTypes = [];
        options.resourceTypes.push(resourceMap[trimmed]!);
      }
    }
  }

  return options;
}

function parseScriptletRule(
  line: string,
  sourceListId: string,
  index: number,
): ScriptletRule | null {
  const markers = ["#%#//scriptlet(", "##+js("];
  let marker: string | null = null;
  let markerIdx = -1;
  for (const m of markers) {
    const idx = line.indexOf(m);
    if (idx >= 0) {
      marker = m;
      markerIdx = idx;
      break;
    }
  }
  if (!marker) return null;

  const domainPart = markerIdx > 0 ? line.slice(0, markerIdx).trim() : "";
  const domain = domainPart && domainPart !== "*" && !domainPart.startsWith("~") ? domainPart : null;
  const argStart = markerIdx + marker.length;
  const parenDepth = line.indexOf(")", argStart);
  if (parenDepth < 0) return null;
  const argsRaw = line.slice(argStart, parenDepth);

  const args: string[] = [];
  let current = "";
  let inQuote = false;
  let quoteChar = "";
  for (const ch of argsRaw) {
    if (inQuote) {
      if (ch === quoteChar) {
        inQuote = false;
        if (current.length > 0) args.push(current);
        current = "";
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      inQuote = true;
      quoteChar = ch;
    } else if (ch === ",") {
      const trimmed = current.trim();
      if (trimmed.length > 0) args.push(trimmed);
      current = "";
    } else {
      current += ch;
    }
  }
  const trimmed = current.trim();
  if (trimmed.length > 0) args.push(trimmed);

  if (args.length === 0) return null;

  const scriptletName = args[0]!;
  const scriptletArgs = args.slice(1);

  return { id: `${sourceListId}_scl_${index}`, domain, scriptletName, args: scriptletArgs, sourceListId };
}

export function parseFilterList(
  content: string,
  sourceListId: string,
): ParseResult {
  const stats = emptyStats();
  const networkRules: CompiledNetworkRule[] = [];
  const cosmeticRules: CompiledCosmeticRule[] = [];
  const scriptletRules: ScriptletRule[] = [];

  const lines = content.split(/\r?\n/);
  stats.totalLines = lines.length;

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i]!;
    const line = rawLine.trim();

    if (line === "") {
      stats.emptyLines++;
      continue;
    }

    if (line.startsWith("!")) {
      stats.comments++;
      continue;
    }

    if (line.startsWith("[") && line.endsWith("]")) {
      stats.skipped++;
      continue;
    }

    if (line.includes("#%#//scriptlet(") || line.includes("##+js(")) {
      const sr = parseScriptletRule(line, sourceListId, i);
      if (sr) {
        scriptletRules.push(sr);
        stats.scriptletRules++;
      } else {
        stats.invalid++;
      }
      continue;
    }

    const isException = line.startsWith("@@");
    const cleaned = isException ? line.slice(2).trimStart() : line;

    if (cleaned.includes("##") || cleaned.includes("#@#") || cleaned.includes("#$#")) {
      let domain: string | null = null;

      const cosmMarker = cleaned.includes("#$#")
        ? "#$#"
        : cleaned.includes("#@#")
          ? "#@#"
          : "##";
      const markerIdx = cleaned.indexOf(cosmMarker);
      let domainPart = markerIdx >= 0 ? cleaned.slice(0, markerIdx) : "";
      const selector = markerIdx >= 0 ? cleaned.slice(markerIdx + cosmMarker.length) : cleaned;

      if (domainPart.startsWith("||") || domainPart.startsWith("|")) {
        domainPart = domainPart.replace(/^(\|\|?)/, "");
      }

      if (domainPart && domainPart !== "*") {
        const first = domainPart.split(",")[0]?.trim();
        if (first && !first.startsWith("~")) {
          domain = first;
        }
      }

      if (!selector || selector.startsWith("#$#")) continue;

      const isExceptionCosm = line.includes("#@#");
      const action = isExceptionCosm ? "exception" as const : line.includes("#$#") ? "remove" as const : "hide" as const;
      cosmeticRules.push({
        id: `${sourceListId}_cos_${i}`,
        selector,
        domain,
        action,
        sourceListId,
      });
      if (isExceptionCosm) {
        stats.exceptions++;
      } else {
        stats.cosmeticRules++;
      }
      continue;
    }

    const dollarIndex = cleaned.lastIndexOf("$");
    let pattern: string;
    let optionsStr = "";

    if (dollarIndex > 0 && dollarIndex < cleaned.length - 1) {
      const before = cleaned.slice(0, dollarIndex);
      const after = cleaned.slice(dollarIndex);
      pattern = before;
      optionsStr = after;
    } else {
      pattern = cleaned;
    }

    const options = optionsStr ? parseOptions(optionsStr) : {};

    if (isException) {
      stats.exceptions++;
      networkRules.push({
        id: `${sourceListId}_net_exc_${i}`,
        pattern,
        domain: null,
        sourceListId,
        isException: true,
        options,
      });
      continue;
    }

    if (
      pattern.startsWith("||") ||
      pattern.startsWith("|") ||
      pattern.includes("*") ||
      pattern.includes("^") ||
      pattern.includes(".")
    ) {
      const finalPattern = (!pattern.startsWith("||") && !pattern.startsWith("|") && /^[a-zA-Z0-9._-]+$/.test(pattern))
        ? `||${pattern}^`
        : pattern;
      networkRules.push({
        id: `${sourceListId}_net_${i}`,
        pattern: finalPattern,
        domain: null,
        sourceListId,
        isException: false,
        options,
      });
      stats.networkRules++;
    } else {
      stats.unsupported++;
    }
  }

  return { networkRules, cosmeticRules, scriptletRules, stats };
}
