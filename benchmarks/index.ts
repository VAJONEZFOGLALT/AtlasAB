import * as path from "node:path";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runBenchmark } from "./runner";
import { generateJSONReport, generateHTMLReport } from "./reporter";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUTPUT_DIR = path.resolve(__dirname, "output");
const JSON_PATH = path.join(OUTPUT_DIR, "benchmark.json");
const HTML_PATH = path.join(OUTPUT_DIR, "benchmark.html");
const SCREENSHOTS_DIR = path.resolve(__dirname, "screenshots");

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

async function main(): Promise<void> {
  ensureDir(OUTPUT_DIR);
  ensureDir(SCREENSHOTS_DIR);

  console.log("=".repeat(70));
  console.log("  Atlas Alpha Benchmark");
  console.log("=".repeat(70));
  console.log();

  const startTime = Date.now();

  const report = await runBenchmark();

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log();
  console.log("=".repeat(70));
  console.log("  BENCHMARK COMPLETE");
  console.log("=".repeat(70));
  console.log();
  console.log(`  Sites tested:     ${report.summary.totalSites}`);
  console.log(`  Successful:       ${report.summary.successfulSites}`);
  console.log(`  Failed:           ${report.summary.failedSites}`);
  console.log(`  Total blocked:    ${report.summary.totalBlockedRequests}`);
  console.log(`  Avg blocked/site: ${report.summary.averageBlockedPerSite}`);
  console.log(`  Avg load time:    ${report.summary.averageLoadTimeMs}ms`);
  console.log(`  Total time:       ${elapsed}s`);
  console.log();

  if (report.summary.sitesWithZeroBlocks.length > 0) {
    console.log(`  ⚠ Sites with zero blocked requests:`);
    for (const site of report.summary.sitesWithZeroBlocks) {
      console.log(`    - ${site}`);
    }
    console.log();
  }

  if (report.summary.sitesWithErrors.length > 0) {
    console.log(`  ❌ Sites with navigation errors:`);
    for (const site of report.summary.sitesWithErrors) {
      console.log(`    - ${site}`);
    }
    console.log();
  }

  if (report.regressionFailures.length > 0) {
    console.log(`  ⚠ REGRESSION FAILURES:`);
    for (const r of report.regressionFailures) {
      console.log(`    - ${r.site}: ${r.previousValue} → ${r.currentValue}`);
    }
    console.log();
  }

  console.log(`  Top blocked domains:`);
  for (const d of report.summary.topBlockedDomainsOverall.slice(0, 10)) {
    console.log(`    ${d.domain}: ${d.count}`);
  }
  console.log();

  generateJSONReport(report, JSON_PATH);
  generateHTMLReport(report, HTML_PATH);

  console.log(`\n  📁 Report directory: ${OUTPUT_DIR}`);
}

main().catch((error) => {
  console.error("Benchmark failed:", error);
  process.exit(1);
});
