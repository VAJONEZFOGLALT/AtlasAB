import { chromium, type Browser, type Page, type BrowserContext } from "playwright";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CONFIG, type BenchmarkConfig, type BenchmarkSite } from "./config";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface BlockedRequest {
  url: string;
  type: string;
  domain: string;
  statusCode: number | null;
  wasBlocked: boolean;
}

export interface SiteResult {
  label: string;
  url: string;
  category: string;
  success: boolean;
  loadTimeMs: number;
  totalRequests: number;
  blockedRequests: number;
  allowedRequests: number;
  failedRequests: number;
  consoleErrors: ConsoleError[];
  blockedDomains: Record<string, number>;
  requestTypes: Record<string, number>;
  topBlocked: string[];
  error: string | null;
  screenshotPath: string | null;
}

export interface ConsoleError {
  message: string;
  source: string;
  line: number;
}

export interface BenchmarkReport {
  timestamp: string;
  atlasVersion: string;
  config: {
    sites: string[];
    headless: boolean;
  };
  results: SiteResult[];
  summary: SummaryStats;
  regressionFailures: RegressionFailure[];
}

export interface SummaryStats {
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
  topBlockedDomainsOverall: Array<{ domain: string; count: number }>;
}

export interface RegressionFailure {
  site: string;
  metric: string;
  previousValue: number;
  currentValue: number;
  threshold: number;
}

export interface BenchmarkHistory {
  [siteLabel: string]: {
    blockedRequests: number;
  };
}

const HISTORY_FILE = path.resolve(__dirname, "history.json");

function loadHistory(): BenchmarkHistory {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      return JSON.parse(fs.readFileSync(HISTORY_FILE, "utf-8"));
    }
  } catch {
    // history file may not exist
  }
  return {};
}

function saveHistory(history: BenchmarkHistory): void {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2));
}

function extractDomain(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    // invalid URL
    return url;
  }
}

export async function runBenchmark(
  config: BenchmarkConfig = DEFAULT_CONFIG,
): Promise<BenchmarkReport> {
  const results: SiteResult[] = [];
  const regressionFailures: RegressionFailure[] = [];
  const history = loadHistory();
  const extensionPath = process.env.ATLAS_EXTENSION_PATH || path.resolve(__dirname, "..", "packages", "extension", "dist");

  async function getExtensionId(page: any): Promise<string | null> {
    try {
      await page.goto("chrome://extensions", { timeout: 3000 }).catch(() => {});
      const text = await page.evaluate(() => document.body?.innerText ?? "").catch(() => "");
      const match = text.match(/chrome-extension:\/\/([a-z]+)/);
      return match?.[1] ?? null;
    } catch {
      return null;
    }
  }

  const profileDir = path.resolve(__dirname, ".benchmark-profile");
  fs.mkdirSync(profileDir, { recursive: true });

  const browser = await chromium.launchPersistentContext(profileDir, {
    headless: false,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      "--no-sandbox",
      "--window-position=-32000,-32000",
    ],
  });

  const screenshotDir = path.resolve(__dirname, "screenshots");
  fs.mkdirSync(screenshotDir, { recursive: true });

  const page = browser.pages()[0] ?? await browser.newPage();
  console.log("\n  Warming up: triggering extension background worker...");
  await page.goto("https://example.com", { timeout: 15000, waitUntil: "load" }).catch(() => {});

  // Give extension time to download and compile filter lists
  console.log("  Waiting 25s for Atlas to initialize and install DNR rules...");
  await page.waitForTimeout(25000);
  console.log("  Warmup complete.\n");

  for (const site of config.sites) {
    console.log(`\n  [${site.label}] Navigating to ${site.url}...`);

    const blockedRequests: BlockedRequest[] = [];
    const consoleErrors: ConsoleError[] = [];

    page.on("requestfailed", (request) => {
      const url = request.url();
      const domain = extractDomain(url);
      const wasBlocked = request.failure()?.errorText?.includes("ERR_BLOCKED_BY_CLIENT") ?? false;
      blockedRequests.push({
        url,
        type: request.resourceType(),
        domain,
        statusCode: null,
        wasBlocked,
      });
    });

    page.on("response", (response) => {
      const url = response.url();
      const domain = extractDomain(url);
      const status = response.status();
      const wasBlocked = status === 0;

      if (wasBlocked || status >= 400) {
        blockedRequests.push({
          url,
          type: response.request().resourceType(),
          domain,
          statusCode: status,
          wasBlocked,
        });
      }
    });

    page.on("pageerror", (err) => {
      consoleErrors.push({
        message: err.message,
        source: "page",
        line: 0,
      });
    });

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push({
          message: msg.text(),
          source: "console",
          line: 0,
        });
      }
    });

    const startTime = Date.now();
    let loadTimeMs = 0;
    let navigationSuccess = true;
    let navigationError: string | null = null;

    try {
      await page.goto(site.url, {
        waitUntil: "networkidle",
        timeout: site.timeoutMs,
      });
      loadTimeMs = Date.now() - startTime;
    } catch (error) {
      loadTimeMs = Date.now() - startTime;
      navigationSuccess = false;
      navigationError = error instanceof Error ? error.message : String(error);
    }

    const screenshotPath = path.join(screenshotDir, `${site.label.replace(/[^a-zA-Z0-9]/g, "_")}.png`);
    try {
      await page.screenshot({ path: screenshotPath, fullPage: false });
    } catch {
    }

    const blockedCount = blockedRequests.filter((r) => r.wasBlocked).length;
    const failedCount = blockedRequests.filter((r) => !r.wasBlocked && (r.statusCode ?? 0) >= 400).length;
    const allowedCount = blockedRequests.filter((r) => !r.wasBlocked && (r.statusCode ?? 0) < 400).length;
    const totalRequests = blockedRequests.length;

    const blockedDomains: Record<string, number> = {};
    const requestTypes: Record<string, number> = {};
    const topBlocked: string[] = [];

    for (const r of blockedRequests) {
      if (r.wasBlocked) {
        blockedDomains[r.domain] = (blockedDomains[r.domain] ?? 0) + 1;
        requestTypes[r.type] = (requestTypes[r.type] ?? 0) + 1;
      }
    }

    const sorted = Object.entries(blockedDomains).sort((a, b) => b[1] - a[1]);
    const topBlockedDomains = sorted.slice(0, 10).map(([d]) => d);

    const result: SiteResult = {
      label: site.label,
      url: site.url,
      category: site.category,
      success: navigationSuccess,
      loadTimeMs,
      totalRequests,
      blockedRequests: blockedCount,
      allowedRequests: allowedCount,
      failedRequests: failedCount,
      consoleErrors: consoleErrors.slice(0, 20),
      blockedDomains,
      requestTypes,
      topBlocked: topBlockedDomains,
      error: navigationError,
      screenshotPath: fs.existsSync(screenshotPath) ? screenshotPath : null,
    };

    results.push(result);
    console.log(`    Load: ${loadTimeMs}ms, Blocked: ${blockedCount}, Total: ${totalRequests}, Errors: ${failedCount}`);

    const prevBlocked = history[site.label]?.blockedRequests;
    if (prevBlocked !== undefined && blockedCount > 0) {
      const change = Math.abs(blockedCount - prevBlocked) / Math.max(prevBlocked, 1);
      if (change > 0.05) {
        regressionFailures.push({
          site: site.label,
          metric: "blockedRequests",
          previousValue: prevBlocked,
          currentValue: blockedCount,
          threshold: 0.05,
        });
        console.log(`    ⚠ REGRESSION: blocked requests changed by ${(change * 100).toFixed(1)}%`);
      }
    }
  }

    await browser.close(); // browser is actually a BrowserContext (launchPersistentContext)
    await (browser as any)._close?.();

  const successfulResults = results.filter((r) => r.success);
  const failedResults = results.filter((r) => !r.success);

  const totalBlocked = results.reduce((s, r) => s + r.blockedRequests, 0);
  const avgBlocked = successfulResults.length > 0 ? totalBlocked / successfulResults.length : 0;
  const avgLoadTime = successfulResults.length > 0
    ? successfulResults.reduce((s, r) => s + r.loadTimeMs, 0) / successfulResults.length
    : 0;

  const topDomainsOverall: Record<string, number> = {};
  for (const r of results) {
    for (const [domain, count] of Object.entries(r.blockedDomains)) {
      topDomainsOverall[domain] = (topDomainsOverall[domain] ?? 0) + count;
    }
  }
  const topDomainsSorted = Object.entries(topDomainsOverall)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([domain, count]) => ({ domain, count }));

  const report: BenchmarkReport = {
    timestamp: new Date().toISOString(),
    atlasVersion: "0.1.0",
    config: {
      sites: config.sites.map((s) => s.url),
      headless: config.headless,
    },
    results,
    summary: {
      totalSites: results.length,
      successfulSites: successfulResults.length,
      failedSites: failedResults.length,
      averageLoadTimeMs: Math.round(avgLoadTime),
      totalBlockedRequests: totalBlocked,
      totalAllowedRequests: results.reduce((s, r) => s + r.allowedRequests, 0),
      totalFailedRequests: results.reduce((s, r) => s + r.failedRequests, 0),
      averageBlockedPerSite: Math.round(avgBlocked),
      sitesWithErrors: failedResults.map((r) => r.label),
      sitesWithZeroBlocks: results.filter((r) => r.blockedRequests === 0).map((r) => r.label),
      topBlockedDomainsOverall: topDomainsSorted,
    },
    regressionFailures,
  };

  const newHistory: BenchmarkHistory = {};
  for (const r of results) {
    newHistory[r.label] = { blockedRequests: r.blockedRequests };
  }
  saveHistory(newHistory);

  return report;
}
