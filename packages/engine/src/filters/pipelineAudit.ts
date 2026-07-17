/* eslint-disable no-console */
import { parseFilterList } from "./parser";
import { compileNetworkRuleToDNR } from "./compiler";
import { createHttpDownloader } from "./downloader";

declare const process: { exit: (code: number) => void; argv: string[] };

interface AuditResult {
  url: string;
  status: "success" | "error";
  parseTimeMs: number;
  totalLines: number;
  networkRules: number;
  cosmeticRules: number;
  exceptions: number;
  unsupported: number;
  comments: number;
  emptyLines: number;
  compiledForDNR: number;
  skippedDueToException: number;
  rejectedByChrome: ChromeRejection[];
  sampleRules: SampleRule[];
}

interface ChromeRejection {
  pattern: string;
  reason: string;
}

interface SampleRule {
  originalPattern: string;
  category: string;
  dnrRule: Record<string, unknown> | null;
  rejectionReason: string | null;
}

async function auditPipeline(
  url: string,
  label: string,
): Promise<AuditResult> {
  try {
    const downloader = createHttpDownloader();
    const downloadResult = await downloader.download(url);

    if (!downloadResult.success || !downloadResult.content) {
      return {
        url,
        status: "error",
        parseTimeMs: 0,
        totalLines: 0,
        networkRules: 0,
        cosmeticRules: 0,
        exceptions: 0,
        unsupported: 0,
        comments: 0,
        emptyLines: 0,
        compiledForDNR: 0,
        skippedDueToException: 0,
        rejectedByChrome: [],
        sampleRules: [],
      };
    }

    const parseStart = performance.now();
    const parseResult = parseFilterList(downloadResult.content, label);
    const parseTimeMs = performance.now() - parseStart;

    let compiledForDNR = 0;
    let skippedDueToException = 0;
    const rejectedByChrome: ChromeRejection[] = [];
    const sampleRules: SampleRule[] = [];

    const KNOWN_VALID = ["doubleclick", "google-analytics", "googleadservices", "facebook", "googlesyndication", "adservice"];

    for (const rule of parseResult.networkRules) {
      if (rule.isException) {
        skippedDueToException++;
        continue;
      }

      const dnr = compileNetworkRuleToDNR(rule);
      if (dnr === null) {
        rejectedByChrome.push({
          pattern: rule.pattern,
          reason: "compileNetworkRuleToDNR returned null",
        });
        continue;
      }

      compiledForDNR++;

      const isKnownRule = KNOWN_VALID.some((k) => rule.pattern.includes(k));

      if (sampleRules.length < 20 || isKnownRule) {
        const issues: string[] = [];

        if (typeof dnr.condition.urlFilter === "string" && dnr.condition.urlFilter.length > 0) {
          if (dnr.condition.urlFilter.startsWith("||") && dnr.condition.urlFilter.length > 2) {
            const domain = dnr.condition.urlFilter.slice(2);
            if (!domain.includes(".") && !domain.includes("*")) {
              issues.push("urlFilter has || prefix but no dot — likely won't match real URLs");
            }
          }
        }

        if (!dnr.condition.urlFilter && !dnr.condition.regexFilter) {
          issues.push("No urlFilter or regexFilter — rule does nothing");
        }

        if (dnr.condition.regexFilter && dnr.condition.regexFilter.length > 100) {
          issues.push("regexFilter is very long (>100 chars) — may be rejected by Chrome");
        }

        const rejectionReason = issues.length > 0 ? issues.join("; ") : null;
        if (rejectionReason) {
          rejectedByChrome.push({ pattern: rule.pattern, reason: rejectionReason });
        }

        sampleRules.push({
          originalPattern: rule.pattern,
          category: rule.options.resourceTypes?.join(",") ?? "any",
          dnrRule: dnr as unknown as Record<string, unknown>,
          rejectionReason,
        });
      }
    }

    return {
      url,
      status: "success",
      parseTimeMs: Math.round(parseTimeMs),
      totalLines: parseResult.stats.totalLines,
      networkRules: parseResult.stats.networkRules,
      cosmeticRules: parseResult.stats.cosmeticRules,
      exceptions: parseResult.stats.exceptions,
      unsupported: parseResult.stats.unsupported,
      comments: parseResult.stats.comments,
      emptyLines: parseResult.stats.emptyLines,
      compiledForDNR,
      skippedDueToException,
      rejectedByChrome,
      sampleRules,
    };
    } catch {
    return {
      url,
      status: "error",
      parseTimeMs: 0,
      totalLines: 0,
      networkRules: 0,
      cosmeticRules: 0,
      exceptions: 0,
      unsupported: 0,
      comments: 0,
      emptyLines: 0,
      compiledForDNR: 0,
      skippedDueToException: 0,
      rejectedByChrome: [],
      sampleRules: [],
    };
  }
}

function formatAuditReport(results: AuditResult[]): string {
  const lines: string[] = [];

  lines.push("=".repeat(80));
  lines.push("ATLAS DNR PIPELINE AUDIT");
  lines.push("=".repeat(80));

  for (const result of results) {
    lines.push("");
    lines.push(`--- ${result.url} ---`);
    lines.push(`Status: ${result.status}`);
    if (result.status === "error") {
      continue;
    }

    lines.push("");
    lines.push("PARSING STATISTICS:");
    lines.push(`  Total lines:     ${result.totalLines}`);
    lines.push(`  Network rules:   ${result.networkRules}`);
    lines.push(`  Cosmetic rules:  ${result.cosmeticRules}`);
    lines.push(`  Exceptions:      ${result.exceptions}`);
    lines.push(`  Unsupported:     ${result.unsupported}`);
    lines.push(`  Comments:        ${result.comments}`);
    lines.push(`  Empty lines:     ${result.emptyLines}`);
    lines.push(`  Parse time:      ${result.parseTimeMs}ms`);

    lines.push("");
    lines.push("DNR COMPILATION:");
    lines.push(`  Compiled for DNR: ${result.compiledForDNR}`);
    lines.push(`  Skipped (exception): ${result.skippedDueToException}`);

    const usableNetwork = result.networkRules - result.skippedDueToException;
    const pct = usableNetwork > 0 ? Math.round((result.compiledForDNR / usableNetwork) * 100) : 0;
    lines.push(`  Compilation rate: ${result.compiledForDNR}/${usableNetwork} (${pct}%)`);

    lines.push("");
    lines.push("CHROME REJECTIONS (potential):");
    if (result.rejectedByChrome.length === 0) {
      lines.push("  None detected.");
    } else {
      lines.push(`  ${result.rejectedByChrome.length} rules with issues:`);
      for (const rej of result.rejectedByChrome.slice(0, 30)) {
        lines.push(`    - ${rej.pattern}`);
        lines.push(`      Reason: ${rej.reason}`);
      }
    }

    lines.push("");
    lines.push("SAMPLE COMPILED RULES:");
    const samples = result.sampleRules.filter((s) =>
      ["doubleclick", "google-analytics", "googleadservices", "facebook", "googlesyndication", "adservice", "criteo", "taboola", "outbrain"].some((k) =>
        s.originalPattern.includes(k),
      ),
    );
    if (samples.length === 0) {
      const anySamples = result.sampleRules.slice(0, 10);
      for (const s of anySamples) {
        lines.push(`  Pattern: ${s.originalPattern}`);
        lines.push(`  Category: ${s.category}`);
        lines.push(`  DNR: ${JSON.stringify(s.dnrRule)}`);
        if (s.rejectionReason) lines.push(`  ⚠ ${s.rejectionReason}`);
      }
    } else {
      for (const s of samples) {
        lines.push(`  Pattern: ${s.originalPattern}`);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const dnrCond = (s.dnrRule as any)?.condition;
        lines.push(`  DNR urlFilter: ${dnrCond?.urlFilter ?? "(none)"}`);
        if (s.rejectionReason) lines.push(`  ⚠ ${s.rejectionReason}`);
      }
    }
  }

  lines.push("");
  lines.push("=".repeat(80));
  lines.push("END AUDIT");
  lines.push("=".repeat(80));

  return lines.join("\n");
}

async function main() {
  const lists = [
    { url: "https://easylist.to/easylist/easylist.txt", label: "easylist" },
    { url: "https://easylist.to/easylist/easyprivacy.txt", label: "easyprivacy" },
  ];

  console.log("Downloading and auditing filter lists...\n");

  const results: AuditResult[] = [];
  for (const list of lists) {
    console.log(`  Fetching ${list.label}...`);
    const result = await auditPipeline(list.url, list.label);
    results.push(result);
    console.log(`    ${result.totalLines} lines, ${result.networkRules} network rules, ${result.compiledForDNR} compiled for DNR`);
  }

  const report = formatAuditReport(results);
  console.log(report);
}

main().catch((err) => {
  console.error("Audit failed:", err);
  process.exit(1);
});
