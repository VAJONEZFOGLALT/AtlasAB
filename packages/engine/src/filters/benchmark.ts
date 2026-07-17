/* eslint-disable no-console */
declare const process: { memoryUsage: () => { heapUsed: number }; exit: (code?: number) => void };

import { parseFilterList } from "./parser";
import { createHttpDownloader } from "./downloader";
import { compileNetworkRulesToDNR } from "./compiler";
import {
  createStaticProvider,
  createDataDrivenProvider,
  createHybridProvider,
  optimizeRules,
  extractDomainFromPattern,
} from "./optimizer";
import type { CompiledNetworkRule } from "./types";

const MAX_RULES = 30_000;
const GUARANTEED = [
  "doubleclick.net", "googlesyndication.com", "googleadservices.com",
  "google-analytics.com", "googletagmanager.com", "facebook.net",
  "connect.facebook.net", "amazon-adsystem.com", "taboola.com",
  "outbrain.com", "scorecardresearch.com",
];

interface BenchmarkResult {
  label: string;
  parseTimeMs: number;
  totalParsed: number;
  installedDNR: number;
  guaranteedCovered: string[];
  guaranteedMissing: string[];
  uniqueDomains: number;
  tier0: number;
  tier1: number;
  tier2: number;
  tier3: number;
  negative: number;
  executionTimeMs: number;
  memoryEstimateMb: number;
}

async function benchmark(
  rules: CompiledNetworkRule[],
  provider: ReturnType<typeof createStaticProvider>,
  label: string,
): Promise<BenchmarkResult> {
  const memBefore = process.memoryUsage().heapUsed;

  const start = performance.now();
  const scored = optimizeRules(rules, provider, MAX_RULES);
  const elapsed = performance.now() - start;

  const memAfter = process.memoryUsage().heapUsed;

  const topRules = scored.scored.slice(0, MAX_RULES).map((s) => s.rule);
  const compiled = compileNetworkRulesToDNR(topRules);

  const topDomains = new Set<string>();
  for (const s of scored.scored.slice(0, MAX_RULES)) {
    if (s.extractedDomain) topDomains.add(s.extractedDomain.toLowerCase());
  }

  const guaranteedCovered: string[] = [];
  const guaranteedMissing: string[] = [];
  for (const g of GUARANTEED) {
    if (topDomains.has(g)) {
      guaranteedCovered.push(g);
    } else {
      const exists = rules.some((r) => {
        const d = extractDomainFromPattern(r.pattern);
        return d?.toLowerCase() === g;
      });
      if (exists) guaranteedMissing.push(g);
    }
  }

  return {
    label,
    parseTimeMs: 0,
    totalParsed: rules.length,
    installedDNR: compiled.count,
    guaranteedCovered,
    guaranteedMissing,
    uniqueDomains: topDomains.size,
    tier0: scored.tier0,
    tier1: scored.tier1,
    tier2: scored.tier2,
    tier3: scored.tier3,
    negative: scored.negative,
    executionTimeMs: Math.round(elapsed),
    memoryEstimateMb: Math.round((memAfter - memBefore) / (1024 * 1024)),
  };
}

function formatReport(results: BenchmarkResult[]): string {
  const lines: string[] = [];
  lines.push("=".repeat(100));
  lines.push("  ATLAS DNR OPTIMIZER BENCHMARK");
  lines.push("=".repeat(100));
  lines.push("");

  lines.push(
    "  Strategy        | Rules  | DNR   | Guarantee | Domains | T0  | T1  | T2  | T3  | Neg | Time | Mem",
  );
  lines.push(
    "  " + "-".repeat(96),
  );

  for (const r of results) {
    const cov = `${r.guaranteedCovered.length}/${GUARANTEED.length}`;
    const label = r.label.padEnd(16);
    const parsed = String(r.totalParsed).padStart(6);
    const dnr = String(r.installedDNR).padStart(5);
    const guarantee = cov.padStart(10);
    const domains = String(r.uniqueDomains).padStart(7);
    const t0 = String(r.tier0).padStart(4);
    const t1 = String(r.tier1).padStart(4);
    const t2 = String(r.tier2).padStart(4);
    const t3 = String(r.tier3).padStart(4);
    const neg = String(r.negative).padStart(4);
    const time = `${r.executionTimeMs}ms`.padStart(6);
    const mem = `${r.memoryEstimateMb}MB`.padStart(5);

    lines.push(`  ${label}| ${parsed} | ${dnr} | ${guarantee} | ${domains} | ${t0} | ${t1} | ${t2} | ${t3} | ${neg} | ${time} | ${mem}`);
  }

  lines.push("");
  lines.push("  DETAILED ANALYSIS");
  lines.push("");

  for (const r of results) {
    lines.push(`  ── ${r.label} ──`);
    lines.push(`    Guaranteed domains covered: ${r.guaranteedCovered.join(", ")}`);
    if (r.guaranteedMissing.length > 0) {
      lines.push(`    GUARANTEED MISSING: ${r.guaranteedMissing.join(", ")}`);
    }
    lines.push(`    Unique domains in top ${MAX_RULES}: ${r.uniqueDomains}`);
    lines.push(`    Execution time: ${r.executionTimeMs}ms`);
    lines.push(`    Memory delta: ${r.memoryEstimateMb}MB`);
    lines.push("");
  }

  return lines.join("\n");
}

async function downloadAndParse(url: string, label: string): Promise<CompiledNetworkRule[]> {
  const downloader = createHttpDownloader();
  const dl = await downloader.download(url);
  if (!dl.success || !dl.content) throw new Error(`Failed to download ${label}`);
  const result = parseFilterList(dl.content, label);
  return result.networkRules.filter((r) => !r.isException);
}

async function main() {
  console.log("Downloading filter lists...");

  const [easylistRules, easyprivacyRules] = await Promise.all([
    downloadAndParse("https://easylist.to/easylist/easylist.txt", "easylist"),
    downloadAndParse("https://easylist.to/easylist/easyprivacy.txt", "easyprivacy"),
  ]);

  const allRules = [...easylistRules, ...easyprivacyRules];
  console.log(`  EasyList: ${easylistRules.length} rules`);
  console.log(`  EasyPrivacy: ${easyprivacyRules.length} rules`);
  console.log(`  Combined: ${allRules.length} rules`);
  console.log("");

  console.log("Running benchmarks...\n");

  const first30k = allRules.slice(0, MAX_RULES);

  const staticProvider = createStaticProvider();
  const dataProvider = createDataDrivenProvider();
  const hybridProvider = createHybridProvider([staticProvider, dataProvider]);

  const results: BenchmarkResult[] = [];

  const firstResult: BenchmarkResult = {
    label: "First 30K",
    parseTimeMs: 0,
    totalParsed: allRules.length,
    installedDNR: compileNetworkRulesToDNR(first30k).count,
    guaranteedCovered: [],
    guaranteedMissing: [],
    uniqueDomains: 0,
    tier0: 0,
    tier1: 0,
    tier2: 0,
    tier3: 0,
    negative: 0,
    executionTimeMs: 0,
    memoryEstimateMb: 0,
  };

  const firstDomains = new Set<string>();
  for (const r of first30k) {
    const d = extractDomainFromPattern(r.pattern);
    if (d) firstDomains.add(d.toLowerCase());
  }
  for (const g of GUARANTEED) {
    if (firstDomains.has(g)) firstResult.guaranteedCovered.push(g);
    else {
      const exists = allRules.some((r) => {
        const d = extractDomainFromPattern(r.pattern);
        return d?.toLowerCase() === g;
      });
      if (exists) firstResult.guaranteedMissing.push(g);
    }
  }
  firstResult.uniqueDomains = firstDomains.size;
  results.push(firstResult);

  results.push(await benchmark(allRules, staticProvider, "Static Tier"));
  results.push(await benchmark(allRules, dataProvider, "Data-Driven"));
  results.push(await benchmark(allRules, hybridProvider, "Hybrid"));

  const report = formatReport(results);
  console.log(report);

  console.log("\n  DETERMINISM CHECK:");
  const run1 = optimizeRules(allRules, hybridProvider, MAX_RULES);
  const run2 = optimizeRules(allRules, hybridProvider, MAX_RULES);
  const deterministic = run1.scored.every(
    (s, i) => s.score === run2.scored[i]?.score && s.rule.id === run2.scored[i]?.rule.id,
  );
  console.log(`  Hybrid provider deterministic: ${deterministic ? "YES ✓" : "NO ✗"}`);

  const run3 = optimizeRules(allRules, dataProvider, MAX_RULES);
  const run4 = optimizeRules(allRules, dataProvider, MAX_RULES);
  const detData = run3.scored.every(
    (s, i) => s.score === run4.scored[i]?.score && s.rule.id === run4.scored[i]?.rule.id,
  );
  console.log(`  Data-driven provider deterministic: ${detData ? "YES ✓" : "NO ✗"}`);

  const hybridScored = optimizeRules(allRules, hybridProvider, MAX_RULES);
  console.log(`\n  TOP 10 RULES (Hybrid) WITH REASONS:`);
  for (const s of hybridScored.scored.slice(0, 10)) {
    console.log(`\n    Pattern: ${s.rule.pattern}`);
    console.log(`    Score: ${s.score}`);
    for (const r of s.reasons) {
      console.log(`      ${r}`);
    }
  }
}

main().catch(console.error);
