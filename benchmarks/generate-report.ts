import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUTPUT_DIR = path.resolve(__dirname, "output");
const JSON_PATH = path.join(OUTPUT_DIR, "benchmark.json");
const BASELINE_PATH = path.join(OUTPUT_DIR, "baseline.json");
const MD_PATH = path.join(OUTPUT_DIR, "benchmark-report.md");

interface BenchmarkReport {
  timestamp: string;
  atlasVersion: string;
  results: SiteResult[];
  summary: SummaryStats;
}

interface SiteResult {
  label: string;
  url: string;
  category: string;
  success: boolean;
  loadTimeMs: number;
  totalRequests: number;
  blockedRequests: number;
  allowedRequests: number;
  failedRequests: number;
  consoleErrors: { message: string; source: string; line: number }[];
  blockedDomains: Record<string, number>;
  requestTypes: Record<string, number>;
  topBlocked: string[];
  error: string | null;
  screenshotPath: string | null;
}

interface SummaryStats {
  totalSites: number;
  successfulSites: number;
  failedSites: number;
  averageLoadTimeMs: number;
  totalBlockedRequests: number;
  totalAllowedRequests: number;
  totalFailedRequests: number;
  averageBlockedPerSite: number;
  sitesWithErrors: string[];
  sitesWithZeroBlocks: string[];
  topBlockedDomainsOverall: { domain: string; count: number }[];
}

function formatTimeAgo(timestamp: number): string {
  const sec = Math.floor((Date.now() - timestamp) / 1000);
  if (sec < 60) return "just now";
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`;
  return `${Math.floor(sec / 3600)}h ago`;
}

function main(): void {
  const report: BenchmarkReport = JSON.parse(fs.readFileSync(JSON_PATH, "utf-8"));
  let baseline: { results: { label: string; blocked: number; loadTimeMs: number }[] } | null = null;
  try {
    baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, "utf-8"));
  } catch {}

  const lines: string[] = [];

  lines.push("# Atlas Alpha Benchmark Report");
  lines.push("");
  lines.push(`**Date:** ${new Date(report.timestamp).toLocaleString()}`);
  lines.push(`**Atlas Version:** ${report.atlasVersion}`);
  lines.push(`**Sites Tested:** ${report.summary.totalSites}`);
  lines.push("");
  lines.push("## Summary");
  lines.push("");
  lines.push("| Metric | Value |");
  lines.push("|---|---|");
  lines.push(`| Total Blocked Requests | ${report.summary.totalBlockedRequests} |`);
  lines.push(`| Average Blocked Per Site | ${report.summary.averageBlockedPerSite} |`);
  lines.push(`| Successful Sites | ${report.summary.successfulSites}/${report.summary.totalSites} |`);
  lines.push(`| Failed Sites | ${report.summary.failedSites} |`);
  lines.push(`| Average Load Time | ${report.summary.averageLoadTimeMs}ms |`);
  lines.push(`| Sites With Zero Blocks | ${report.summary.sitesWithZeroBlocks.length} |`);
  lines.push(`| Console Error Count | ${report.results.reduce((s, r) => s + r.consoleErrors.length, 0)} |`);
  lines.push("");

  if (baseline) {
    lines.push("## Atlas vs No Extension");
    lines.push("");
    lines.push("| Site | No Extension | Atlas | Difference |");
    lines.push("|---|---|---|---|");

    for (const result of report.results) {
      const base = baseline.results.find((b: any) => b.label === result.label);
      const baseBlocked = base?.blocked ?? 0;
      const diff = result.blockedRequests - baseBlocked;
      const diffStr = diff > 0 ? `+${diff}` : `${diff}`;
      lines.push(`| ${result.label} | ${baseBlocked} | ${result.blockedRequests} | ${diffStr} |`);
    }
    lines.push("");
  }

  lines.push("## Site Results");
  lines.push("");

  for (const result of report.results) {
    const statusIcon = result.success ? "✅" : "❌";
    const blockingIcon = result.blockedRequests > 0 ? "🛡️" : "⚠️";
    lines.push(`### ${statusIcon} ${blockingIcon} ${result.label}`);
    lines.push("");
    lines.push(`**URL:** ${result.url}`);
    lines.push(`**Load Time:** ${result.loadTimeMs}ms`);
    lines.push(`**Navigation:** ${result.success ? "Success" : `Failed — ${result.error ?? "unknown"}`}`);
    lines.push("");
    lines.push("| Metric | Value |");
    lines.push("|---|---|");
    lines.push(`| Total Requests | ${result.totalRequests} |`);
    lines.push(`| Blocked | ${result.blockedRequests} |`);
    lines.push(`| Allowed | ${result.allowedRequests} |`);
    lines.push(`| Failed (non-blocked) | ${result.failedRequests} |`);
    lines.push(`| Console Errors | ${result.consoleErrors.length} |`);
    lines.push("");

    if (result.blockedRequests > 0) {
      lines.push("**Top Blocked Domains:**");
      lines.push("");
      lines.push("| Domain | Count |");
      lines.push("|---|---|");
      const sorted = Object.entries(result.blockedDomains)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
      for (const [domain, count] of sorted) {
        lines.push(`| ${domain} | ${count} |`);
      }
      lines.push("");

      lines.push("**Request Type Breakdown:**");
      lines.push("");
      lines.push("| Type | Count |");
      lines.push("|---|---|");
      const typeSorted = Object.entries(result.requestTypes)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
      for (const [type, count] of typeSorted) {
        lines.push(`| ${type} | ${count} |`);
      }
      lines.push("");
    }

    if (result.consoleErrors.length > 0) {
      lines.push("**Console Errors (first 5):**");
      lines.push("");
      for (const err of result.consoleErrors.slice(0, 5)) {
        const msg = err.message.length > 120 ? err.message.slice(0, 120) + "..." : err.message;
        lines.push(`- \`${msg}\``);
      }
      lines.push("");
    }

    if (result.screenshotPath && fs.existsSync(result.screenshotPath)) {
      const relPath = path.relative(path.dirname(MD_PATH), result.screenshotPath);
      lines.push(`![Screenshot](${relPath})`);
      lines.push("");
    }
  }

  lines.push("## Top Blocked Domains (All Sites)");
  lines.push("");
  lines.push("| # | Domain | Count | % of Total |");
  lines.push("|---|---|---|---|");
  let rank = 1;
  for (const d of report.summary.topBlockedDomainsOverall) {
    const pct = ((d.count / report.summary.totalBlockedRequests) * 100).toFixed(1);
    lines.push(`| ${rank} | ${d.domain} | ${d.count} | ${pct}% |`);
    rank++;
  }
  lines.push("");

  lines.push("## Areas of Concern");
  lines.push("");

  const zeroBlockSites = report.results.filter((r) => r.blockedRequests === 0 && r.success);
  if (zeroBlockSites.length > 0) {
    lines.push("### Sites With No Blocked Requests");
    lines.push("");
    for (const site of zeroBlockSites) {
      lines.push(`- **${site.label}** — ${site.url}`);
    }
    lines.push("");
    lines.push("Possible causes: DNR rules don't cover these sites' tracking domains, or the rules were not yet downloaded during navigation.");
    lines.push("");
  }

  const highErrorSites = report.results.filter((r) => r.consoleErrors.length > 5);
  if (highErrorSites.length > 0) {
    lines.push("### Sites With High Console Errors");
    lines.push("");
    for (const site of highErrorSites) {
      lines.push(`- **${site.label}** — ${site.consoleErrors.length} errors`);
    }
    lines.push("");
  }

  const failedSites = report.results.filter((r) => !r.success);
  if (failedSites.length > 0) {
    lines.push("### Sites With Navigation Failures");
    lines.push("");
    for (const site of failedSites) {
      lines.push(`- **${site.label}** — ${site.error ?? "Unknown error"}`);
    }
    lines.push("");
  }

  if (baseline) {
    const atlasTotal = report.summary.totalBlockedRequests;
    const noExtTotal = baseline.results.reduce((s: number, r: any) => s + r.blocked, 0);
    lines.push("## Effectiveness");
    lines.push("");
    lines.push(`- Without Atlas: **${noExtTotal}** blocked requests (Chrome's built-in protection)`);
    lines.push(`- With Atlas: **${atlasTotal}** blocked requests`);
    lines.push(`- Additional blocks by Atlas: **${atlasTotal - noExtTotal}**`);
    lines.push(`- Improvement: **${atlasTotal > 0 ? `${((atlasTotal - noExtTotal) / Math.max(atlasTotal, 1) * 100).toFixed(0)}%` : "N/A"}**`);
    lines.push("");
  }

  const topBlockedStr = report.summary.topBlockedDomainsOverall.slice(0, 5).map((d) => d.domain).join(", ");
  lines.push("## Key Findings");
  lines.push("");
  lines.push(`1. **Atlas blocked ${report.summary.totalBlockedRequests} requests across ${report.summary.successfulSites} successfully loaded sites.**`);
  lines.push(`2. **Top blocked domains:** ${topBlockedStr}`);
  lines.push(`3. **${report.summary.sitesWithZeroBlocks.length} sites had zero blocked requests** — these are sites where either the DNR rules don't match or the extension hadn't finished downloading rules.`);
  lines.push(`4. **${report.summary.failedSites} sites failed to load** within the 30s timeout.`);
  lines.push(`5. **Average page load time:** ${report.summary.averageLoadTimeMs}ms across all successful sites.`);
  lines.push("");
  lines.push("## Next Development Priorities");
  lines.push("");
  lines.push("1. **Extend DNR rule coverage** to include more tracking domains found on YouTube, Reddit, and Wikipedia.");
  lines.push("2. **Improve filter download timing** — ensure rules are active before first navigation completes.");
  lines.push("3. **Add cosmetic filtering coverage** for sites with visible ad containers.");
  lines.push("4. **Reduce console errors** from the content script and extension bridge.");

  fs.writeFileSync(MD_PATH, lines.join("\n"), "utf-8");
  console.log(`Report written to ${MD_PATH}`);
}

main();
