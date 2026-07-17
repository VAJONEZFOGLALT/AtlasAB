import { chromium } from "playwright";
import * as path from "node:path";
import * as fs from "node:fs";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SITES = [
  { label: "Adblock Test", url: "https://adblock.turtlecute.org" },
  { label: "YouTube", url: "https://www.youtube.com" },
  { label: "Reddit", url: "https://www.reddit.com" },
  { label: "X (Twitter)", url: "https://x.com" },
  { label: "CNN", url: "https://www.cnn.com" },
  { label: "Fandom", url: "https://www.fandom.com" },
  { label: "Forbes", url: "https://www.forbes.com" },
  { label: "NY Times", url: "https://www.nytimes.com" },
  { label: "BBC", url: "https://www.bbc.com" },
  { label: "Wikipedia", url: "https://www.wikipedia.org" },
];

interface SiteResult {
  label: string;
  blocked: number;
  loadTimeMs: number;
  totalRequests: number;
  errors: number;
}

async function main() {
  const profileDir = path.resolve(__dirname, ".baseline-profile");
  const context = await chromium.launchPersistentContext(profileDir, {
    headless: false,
    args: ["--no-sandbox"],
  });

  const page = context.pages()[0] ?? await context.newPage();
  const results: SiteResult[] = [];

  for (const site of SITES) {
    const failed: string[] = [];
    page.on("requestfailed", (req) => {
      const err = req.failure()?.errorText ?? "";
      failed.push(err);
    });

    const start = Date.now();
    try {
      await page.goto(site.url, { timeout: 30000, waitUntil: "networkidle" });
    } catch {}
    const loadTimeMs = Date.now() - start;

    const totalBlockedByChrome = failed.filter((f) => f.includes("ERR_BLOCKED_BY_CLIENT")).length;

    results.push({
      label: site.label,
      blocked: totalBlockedByChrome,
      loadTimeMs,
      totalRequests: failed.length,
      errors: failed.filter((f) => !f.includes("ERR_BLOCKED_BY_CLIENT")).length,
    });

    console.log(`  ${site.label}: ${totalBlockedByChrome} blocked, ${failed.length} total, ${loadTimeMs}ms`);
  }

  await context.close();

  const output = {
    timestamp: new Date().toISOString(),
    config: "No extension",
    results,
  };

  const outPath = path.resolve(__dirname, "output", "baseline.json");
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
  console.log(`\nBaseline written to ${outPath}`);

  console.log("\n=== SUMMARY ===");
  const totalBlocked = results.reduce((s, r) => s + r.blocked, 0);
  console.log(`Total blocked (no extension): ${totalBlocked}`);
  for (const r of results) {
    if (r.blocked > 0) {
      console.log(`  ${r.label}: ${r.blocked} blocked by Chrome itself`);
    }
  }
}

main().catch(console.error);
