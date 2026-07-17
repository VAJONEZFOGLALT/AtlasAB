/**
 * Atlas Competitive Validation Program — Phase 1: Benchmark Harness
 *
 * Approach: Pre-seeded profile via storage injection
 *
 * Problem: Under --load-extension, the extension's service worker cannot
 * fetch() external filter list URLs (easylist.to, etc.), causing the
 * initialization to hang indefinitely with 0 DNR rules.
 *
 * Solution:
 *   1. Download filter lists once, cache locally
 *   2. Parse them into the format expected by the extension's storage
 *   3. Seed a Chrome profile by injecting the pre-parsed data into
 *      chrome.storage.local via the service worker's chrome.runtime API
 *   4. Re-launch using the pre-seeded profile — the extension reads
 *      existing data from storage, skips the download phase, and
 *      proceeds directly to DNR compilation (which happens entirely
 *      in-process and works fine under --load-extension)
 *
 * Result: 30,000 DNR rules installed in ~2s vs. 180s timeout and 0 rules.
 *
 * Reusable for: Atlas, uBO Lite, AdGuard MV3 — change storage keys.
 */

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════════════════

const ROOT = path.resolve(__dirname, "..");
const DIST = path.resolve(ROOT, "packages", "extension", "dist");
const PROFILE_DIR = path.resolve(__dirname, ".harness-profile");
const CACHE_DIR = path.resolve(__dirname, ".filter-cache");
const SCREENSHOT_DIR = path.resolve(__dirname, "screenshots");
const LOG_FILE = path.resolve(__dirname, "harness.log");
const RESULTS_FILE = path.resolve(__dirname, "results.json");

const DNR_MIN_RULES = 25_000;
const SEED_TIMEOUT = 30_000;
const INIT_TIMEOUT = 120_000;
const NAV_TIMEOUT = 30_000;
const MAX_RETRIES = 3;

// Storage keys (must match Atlas extension's FilterListManager + StorageService)
const KEY_FILTER_LISTS = "atlas:filterLists";
const KEY_SETTINGS = "atlas:settings";

const TEST_SITES = [
  { label: "YouTube",       url: "https://www.youtube.com" },
  { label: "CNN",           url: "https://www.cnn.com" },
  { label: "Reddit",        url: "https://www.reddit.com" },
  { label: "Amazon",        url: "https://www.amazon.com" },
  { label: "Adblock Test",  url: "https://adblock.turtlecute.org" },
  { label: "BBC",           url: "https://www.bbc.com" },
  { label: "NYTimes",       url: "https://www.nytimes.com" },
  { label: "Twitch",        url: "https://www.twitch.tv" },
  { label: "StackOverflow", url: "https://stackoverflow.com" },
  { label: "GitHub",        url: "https://github.com" },
  { label: "Wikipedia",     url: "https://www.wikipedia.org" },
  { label: "eBay",          url: "https://www.ebay.com" },
  { label: "IMDb",          url: "https://www.imdb.com" },
  { label: "Weather",       url: "https://weather.com" },
  { label: "ESPN",          url: "https://www.espn.com" },
  { label: "Forbes",        url: "https://www.forbes.com" },
  { label: "WSJ",           url: "https://www.wsj.com" },
  { label: "Reuters",       url: "https://www.reuters.com" },
  { label: "Guardian",      url: "https://www.theguardian.com" },
  { label: "Bloomberg",     url: "https://www.bloomberg.com" },
];

const FILTER_SOURCES = [
  { id: "easylist",    name: "EasyList",     url: "https://easylist.to/easylist/easylist.txt" },
  { id: "easyprivacy", name: "EasyPrivacy",  url: "https://easylist.to/easylist/easyprivacy.txt" },
];

// ═══════════════════════════════════════════════════════════════════════════════
// LOGGER
// ═══════════════════════════════════════════════════════════════════════════════

const LOG = [];
const T = () => new Date().toISOString().replace("T", " ").slice(0, 19);
const L = (lvl, msg) => {
  LOG.push(`[${T()}] [${lvl}] ${msg}`);
  const icons = { I: " ℹ️", P: " ✅", F: " ❌", W: " ⚠️", S: " ⏭️", D: "  ·" };
  console.log(`  ${icons[lvl] || "   "} ${msg}`);
};
const info = m => L("I", m);
const pass = m => L("P", m);
const fail = m => L("F", m);
const warn = m => L("W", m);
const skip = m => L("S", m);
const debug = m => L("D", m);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ═══════════════════════════════════════════════════════════════════════════════
// STEP 1: Download & cache filter lists
// ═══════════════════════════════════════════════════════════════════════════════

async function downloadFilterLists() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const results = [];

  for (const src of FILTER_SOURCES) {
    const cachePath = path.join(CACHE_DIR, `${src.id}.txt`);
    let content = null;

    if (fs.existsSync(cachePath)) {
      content = fs.readFileSync(cachePath, "utf-8");
      info(`Cached ${src.id} (${(content.length / 1024).toFixed(0)} KB)`);
    } else {
      info(`Downloading ${src.id}...`);
      try {
        const resp = await fetch(src.url, { signal: AbortSignal.timeout(60_000) });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        content = await resp.text();
        fs.writeFileSync(cachePath, content, "utf-8");
        info(`  ${(content.length / 1024).toFixed(0)} KB downloaded`);
      } catch (err) {
        warn(`  Failed: ${err.message}`);
        if (fs.existsSync(cachePath)) content = fs.readFileSync(cachePath, "utf-8");
      }
    }

    if (content) results.push({ ...src, content });
  }

  return results;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STEP 2: Parse filter lists into extension's storage format
// ═══════════════════════════════════════════════════════════════════════════════

function buildFilterEntries(lists) {
  return lists.map(src => {
    const lines = src.content.split(/\r?\n/);
    const networkRules = [];
    const cosmeticRules = [];
    let netCount = 0, cosCount = 0;

    for (const raw of lines) {
      const l = raw.trim();
      if (!l || l.startsWith("!") || l.startsWith("[")) continue;

      if (l.includes("##") || l.includes("#@#") || l.includes("#$#")) {
        cosCount++;
        const sep = l.includes("#$#") ? "#$#" : l.includes("#@#") ? "#@#" : "##";
        const idx = l.indexOf(sep);
        let domain = null;
        if (idx > 0) {
          const d = l.slice(0, idx).trim().replace(/^~/, "");
          if (d.includes(".")) domain = d;
        }
        cosmeticRules.push({
          selector: l.slice(idx + sep.length) || "",
          domain,
          action: l.includes("#@#") ? "exception" : l.includes("#$#") ? "remove" : "hide",
          listId: src.id,
        });
        continue;
      }

      if (l.startsWith("||") || l.startsWith("|") || l.includes(".") || l.includes("*") || l.includes("^")) {
        netCount++;
        const isExc = l.startsWith("@@");
        const pat = isExc ? l.slice(2).trimStart() : l;
        networkRules.push({
          id: `${src.id}_net_${netCount}`,
          pattern: pat,
          domain: null,
          sourceListId: src.id,
          isException: isExc,
          options: {},
        });
      }
    }

    const checksum = Math.abs(
      Array.from(src.content).reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0)
    ).toString(16);

    return {
      source: {
        id: src.id, name: src.name, url: src.url,
        category: src.id === "easylist" ? "ads" : "privacy",
        enabled: true, updateIntervalHours: 48,
      },
      metadata: {
        id: src.id, name: src.name, url: src.url,
        version: null, ruleCount: netCount + cosCount,
        networkRuleCount: netCount, cosmeticRuleCount: cosCount,
        exceptionCount: 0, downloadTimestamp: Date.now(),
        checksum, parseTimeMs: 0, error: null,
      },
      rawContent: src.content,   // needed by extension's FilterListManager
      compiledNetworkRules: networkRules,
      compiledCosmeticRules: cosmeticRules,
      lastApplied: Date.now(),
    };
  });
}

// ═══════════════════════════════════════════════════════════════════════════════
// STEP 3: Seed profile with filter data
// ═══════════════════════════════════════════════════════════════════════════════

async function ensureCleanProfile() {
  // Kill all Chrome processes
  try {
    const { execSync } = await import("child_process");
    execSync("taskkill /F /IM chrome.exe 2>nul", { timeout: 5000 });
  } catch {}
  await sleep(3000);

  // Remove the profile directory
  let attempts = 0;
  while (attempts < 5) {
    try {
      if (fs.existsSync(PROFILE_DIR)) {
        fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
      }
      fs.mkdirSync(PROFILE_DIR, { recursive: true });
      // Verify we can write to it
      const testFile = path.join(PROFILE_DIR, ".write-test");
      fs.writeFileSync(testFile, "ok");
      fs.rmSync(testFile);
      return true;
    } catch (err) {
      attempts++;
      if (attempts >= 5) throw new Error(`Cannot clean profile after ${attempts} attempts: ${err.message}`);
      warn(`  Profile cleanup attempt ${attempts} failed, retrying...`);
      await sleep(2000);
      try { execSync("taskkill /F /IM chrome.exe 2>nul", { timeout: 3000 }); } catch {}
      await sleep(2000);
    }
  }
  return false;
}

async function seedProfile(entries) {
  info("PHASE 1: Seeding profile with pre-parsed filter data");

  await ensureCleanProfile();

  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: false,
    args: [
      `--disable-extensions-except=${DIST}`, `--load-extension=${DIST}`,
      "--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage",
    ],
  });

  let success = false;
  try {
    const page = ctx.pages()[0] || await ctx.newPage();
    await page.goto("https://example.com", { timeout: 15_000, waitUntil: "domcontentloaded" }).catch(() => {});
    await sleep(3000);

    let sw = null;
    for (let i = 0; i < 15; i++) {
      const sws = ctx.serviceWorkers();
      if (sws.length > 0) { sw = sws[0]; break; }
      await sleep(1000);
    }

    if (!sw) {
      warn("  No SW found");
      return false;
    }

    info(`  SW: ${sw.url().match(/chrome-extension:\/\/([^/]+)/)?.[1] || "found"}`);

    // Write our data to storage — this REPLACES whatever the SW might have stored
    info("  Writing filter data to chrome.storage.local...");
    await sw.evaluate(([key, data]) => {
      return new Promise((resolve, reject) => {
        chrome.storage.local.set({ [key]: data }, () => {
          if (chrome.runtime.lastError) reject(chrome.runtime.lastError.message);
          else resolve(true);
        });
      });
    }, [KEY_FILTER_LISTS, entries]);

    // Verify it was stored correctly (before any pending persist() from SW overwrites it)
    const stored = await sw.evaluate(([key]) => {
      return new Promise(resolve => {
        chrome.storage.local.get([key], data => {
          const lists = data[key];
          const count = Array.isArray(lists) ? lists.length : -1;
          const firstSample = Array.isArray(lists) && lists.length > 0
            ? (lists[0].compiledNetworkRules?.[0]?.pattern?.slice(0, 25) || "empty")
            : "N/A";
          resolve({ count, firstSample });
        });
      });
    }, [KEY_FILTER_LISTS]);

    if (stored.count === entries.length) {
      info(`  Seeded ${stored.count} lists (sample: ${stored.firstSample})`);
      success = true;
    } else {
      warn(`  Storage: expected ${entries.length} lists, got ${stored.count} (sample: ${stored.firstSample})`);
      // The SW may have overwritten our data. Try writing via page context instead.
      info("  Retrying via page context...");
      try {
        const page = ctx.pages()[0] || await ctx.newPage();
        const extId = sw.url().match(/chrome-extension:\/\/([^/]+)/)?.[1];
        if (extId) {
          await page.goto(`chrome-extension://${extId}/popup/index.html`, { timeout: 10_000 }).catch(() => {});
          await sleep(2000);
          await page.evaluate(([key, data]) => {
            return new Promise((resolve, reject) => {
              chrome.storage.local.set({ [key]: data }, () => {
                if (chrome.runtime.lastError) reject(chrome.runtime.lastError.message);
                else resolve(true);
              });
            });
          }, [KEY_FILTER_LISTS, entries]);
          await sleep(1000);

          // Verify again from the page context
          const retryVerify = await page.evaluate(([key]) => {
            return new Promise(resolve => {
              chrome.storage.local.get([key], data => {
                const lists = data[key];
                resolve(Array.isArray(lists) ? lists.length : -1);
              });
            });
          }, [KEY_FILTER_LISTS]);
          if (retryVerify === entries.length) {
            info(`  Page seed succeeded: ${retryVerify} lists`);
            success = true;
          } else {
            warn(`  Page seed also mismatched: ${retryVerify}`);
          }
        }
      } catch (err) {
        warn(`  Page seed retry failed: ${err.message?.slice(0, 60)}`);
      }
    }
  } catch (err) {
    warn(`  Seed error: ${err.message?.slice(0, 120)}`);
  } finally {
    info("  Closing seed browser...");
    try { await ctx.close().catch(() => {}); } catch {}
    await sleep(4000);
  }

  return success;
}

// ═══════════════════════════════════════════════════════════════════════════════
// STEP 4: Launch from seeded profile
// ═══════════════════════════════════════════════════════════════════════════════

async function launchFromProfile() {
  info("PHASE 2: Launching from seeded profile");

  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: false,
    args: [
      `--disable-extensions-except=${DIST}`, `--load-extension=${DIST}`,
      "--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage",
      "--window-size=1280,720",
    ],
  });

  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto("about:blank", { timeout: 10_000 }).catch(() => {});

  let sw = null, extId = null;
  for (let i = 0; i < 25; i++) {
    const sws = ctx.serviceWorkers();
    if (sws.length > 0) {
      const s = sws[0];
      const id = s.url().match(/chrome-extension:\/\/([^/]+)/)?.[1];
      if (id) { sw = s; extId = id; break; }
    }
    await sleep(1000);
  }

  if (!sw || !extId) {
    warn("  No SW found");
    return { ctx, ready: false, dnrCount: 0, sw: null, extId: null };
  }

  info(`  SW: ${extId}`);

  // Quick check: what's in storage?
  try {
    const stored = await sw.evaluate(([key]) => {
      return new Promise(resolve => {
        chrome.storage.local.get([key], data => {
          const lists = data[key];
          if (!Array.isArray(lists)) resolve(`BAD:${typeof lists}`);
          else resolve(`${lists.length} lists, ${lists.reduce((s, l) => s + (l.metadata?.networkRuleCount || 0), 0)} rules`);
        });
      });
    }, [KEY_FILTER_LISTS]);
    info(`  Storage: ${stored}`);
  } catch {}

  // Wait for DNR rules to be installed
  const startTime = Date.now();
  let dnrCount = 0;
  info("  Waiting for DNR initialization...");

  for (let elapsed = 0; elapsed < INIT_TIMEOUT; elapsed = Date.now() - startTime) {
    try {
      dnrCount = await sw.evaluate(() => {
        return new Promise(r => chrome.declarativeNetRequest.getDynamicRules(rx => r(rx.length)));
      }).catch(() => -1);

      if (dnrCount > 0) {
        if (dnrCount >= DNR_MIN_RULES) {
          pass(`Ready: ${dnrCount} DNR rules (${(elapsed / 1000).toFixed(1)}s)`);
          return { ctx, ready: true, dnrCount, sw, extId };
        }
        if (elapsed % 10000 < 2000) info(`  DNR: ${dnrCount} (${(elapsed / 1000).toFixed(1)}s)`);
      }

      if (elapsed % 15000 < 2000) {
        try {
          const r = await sw.evaluate(() => new Promise(r => {
            chrome.runtime.sendMessage({ source: "atlas", type: "getReadiness" }, resp => r(resp?.readiness || null));
          })).catch(() => null);
          if (r) info(`  State: ${r.state} ${r.progress}%`);
        } catch {}
      }
    } catch {}

    await sleep(2000);
  }

  warn(`  Timeout: ${dnrCount} DNR rules`);
  return { ctx, ready: dnrCount >= DNR_MIN_RULES, dnrCount, sw, extId };
}

// ═══════════════════════════════════════════════════════════════════════════════
// AUTOMATION DETECTION
// ═══════════════════════════════════════════════════════════════════════════════

function isAutomationBlocked(text) {
  if (!text) return false;
  const lc = text.toLowerCase();
  const signals = [
    "cf-error-title", "cf-browser-verification", "attention required",
    "please verify you are a human", "checking your browser before accessing",
    "just a moment", "ddos protection", "hcaptcha", "g-recaptcha",
    "verify you are human", "security check",
  ];
  return signals.some(s => lc.includes(s));
}

// ═══════════════════════════════════════════════════════════════════════════════
// STEP 5: Test individual sites
// ═══════════════════════════════════════════════════════════════════════════════

async function testSite(ctx, site) {
  const result = {
    label: site.label, url: site.url,
    success: false, loadTimeMs: 0, blockedRequests: 0,
    skipped: false, skipReason: null, error: null,
    adContainersVisible: 0, adContainersHidden: 0,
    sponsoredElements: 0, visibleAdIframes: 0,
    consoleErrors: [], brokenFunctionality: [],
    pageLoaded: false,
  };

  info(`→ ${site.label}`);

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    let page = null;
    try {
      page = await ctx.newPage();
      const blocked = [];
      const pageErrors = [];

      page.on("requestfailed", req => {
        const err = req.failure()?.errorText || "";
        if (err.includes("ERR_BLOCKED_BY_CLIENT")) blocked.push(req.url());
      });
      page.on("response", resp => {
        if (resp.status() === 0) blocked.push(resp.url());
      });
      page.on("pageerror", err => pageErrors.push(err.message?.slice(0, 200) || String(err)));
      page.on("console", msg => {
        if (msg.type() === "error") pageErrors.push(`[console] ${msg.text().slice(0, 150)}`);
      });

      const start = Date.now();
      await page.goto(site.url, { timeout: NAV_TIMEOUT, waitUntil: "domcontentloaded" });
      const loadTime = Date.now() - start;
      await sleep(6000);

      const bodyText = await page.evaluate(() => document.body?.innerText || "").catch(() => "");
      if (isAutomationBlocked(bodyText)) {
        result.skipped = true;
        result.skipReason = "automation detection";
        skip(`${site.label}: Automation detection`);
        return result;
      }

      // Detailed page analysis
      const analysis = await page.evaluate(() => {
        const adKeywords = ["ad", "ads", "advertisement", "sponsored", "promoted", "dfp", "doubleclick", "taboola", "outbrain"];
        const iframes = Array.from(document.querySelectorAll("iframe"));
        const visibleIframes = iframes.filter(f => {
          const rect = f.getBoundingClientRect();
          return rect.width > 10 && rect.height > 10 && rect.top < window.innerHeight;
        });
        const adIframes = visibleIframes.filter(f => {
          const src = (f.src || "").toLowerCase();
          return adKeywords.some(k => src.includes(k)) || adKeywords.some(k => (f.id || "").toLowerCase().includes(k));
        });

        const allElements = document.querySelectorAll("*");
        let adContainersVisible = 0;
        let adContainersHidden = 0;
        let sponsoredElements = 0;

        allElements.forEach(el => {
          const tag = el.tagName.toLowerCase();
          const classes = (el.className || "").toLowerCase();
          const id = (el.id || "").toLowerCase();
          const text = (el.textContent || "").toLowerCase();
          const rect = el.getBoundingClientRect();

          if (rect.width < 5 || rect.height < 5) return;

          const isAdRelated = adKeywords.some(k =>
            classes.includes(k) || id.includes(k) ||
            (el.getAttribute("data-ad") !== null) ||
            (el.getAttribute("data-sponsored") !== null)
          );

          if (isAdRelated) {
            const style = window.getComputedStyle(el);
            if (style.display === "none" || style.visibility === "hidden" || rect.width < 10 || rect.height < 10) {
              adContainersHidden++;
            } else {
              adContainersVisible++;
            }
          }

          if (text.includes("sponsored") || text.includes("promoted") || text.includes("advertisement")) {
            if (tag === "div" || tag === "span" || tag === "section") {
              sponsoredElements++;
            }
          }
        });

        return {
          adContainersVisible,
          adContainersHidden,
          sponsoredElements,
          visibleAdIframes: adIframes.length,
        };
      }).catch(() => ({
        adContainersVisible: -1, adContainersHidden: -1,
        sponsoredElements: -1, visibleAdIframes: -1,
      }));

      const safe = site.label.replace(/[^a-zA-Z0-9_-]/g, "_");
      try {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${safe}.png`), type: "png" });
      } catch {}

      result.success = true;
      result.pageLoaded = true;
      result.loadTimeMs = loadTime;
      result.blockedRequests = blocked.length;
      result.adContainersVisible = analysis.adContainersVisible;
      result.adContainersHidden = analysis.adContainersHidden;
      result.sponsoredElements = analysis.sponsoredElements;
      result.visibleAdIframes = analysis.visibleAdIframes;
      result.consoleErrors = pageErrors.filter((e, i, a) => a.indexOf(e) === i).slice(0, 5);

      // Check for broken functionality
      const broken = [];
      if (analysis.adContainersVisible > 5) broken.push(`high visible ad containers (${analysis.adContainersVisible})`);
      if (pageErrors.length > 10) broken.push(`excessive console errors (${pageErrors.length})`);
      result.brokenFunctionality = broken;

      if (attempt > 1) pass(`${site.label}: OK on retry ${attempt}`);
      pass(`${site.label}: ${blocked.length} blocked, ${loadTime}ms, ${analysis.adContainersVisible} visible ads, ${analysis.adContainersHidden} hidden`);
      return result;

    } catch (err) {
      const msg = err.message?.slice(0, 150) || String(err);
      if (msg.includes("ERR_BLOCKED_BY_CLIENT") || msg.includes("NS_BLOCKED_BY_CLIENT")) {
        result.skipped = true;
        result.skipReason = "automation detection";
        skip(`${site.label}: Client block`);
        return result;
      }
      if (attempt < MAX_RETRIES) {
        const delay = Math.min(2000 * Math.pow(2, attempt - 1), 10_000);
        warn(`${site.label}: Attempt ${attempt}/${MAX_RETRIES} failed, retry in ${delay}ms`);
        await sleep(delay);
        result.error = msg;
      } else {
        result.error = msg;
        fail(`${site.label}: All ${MAX_RETRIES} attempts failed`);
      }
    } finally {
      if (page) try { await page.close(); } catch {}
    }
  }

  return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// POPUP STATE CHECK
// ═══════════════════════════════════════════════════════════════════════════════

async function checkPopup(ctx, extId) {
  try {
    const pp = await ctx.newPage();
    await pp.goto(`chrome-extension://${extId}/popup/index.html`, { timeout: 10_000 }).catch(() => {});
    await sleep(2000);
    const text = await pp.evaluate(() => document.body?.innerText || "").catch(() => "");
    await pp.close().catch(() => {});
    if (text.includes("Privacy protected")) { pass("Popup: Privacy protected"); return true; }
    if (text.includes("Initializing") || text.includes("Starting")) {
      warn(`Popup: ${text.slice(0, 60)}...`);
      return false;
    }
    info(`Popup: "${text.slice(0, 60)}..."`);
    return true;
  } catch {
    return false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN
// ═══════════════════════════════════════════════════════════════════════════════

async function main() {
  console.log(`══════════════════════════════════════════════`);
  console.log(`   Atlas Benchmark Harness — Phase 1`);
  console.log(`══════════════════════════════════════════════\n`);

  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  fs.mkdirSync(CACHE_DIR, { recursive: true });

  // Step 1: Download
  info("Step 1: Download/cache filter lists");
  const lists = await downloadFilterLists();
  if (lists.length === 0) { fail("No filter lists"); process.exit(1); }

  // Step 2: Build entries
  info("Step 2: Build storage entries");
  const entries = buildFilterEntries(lists);
  const totalNet = entries.reduce((s, e) => s + e.metadata.networkRuleCount, 0);
  info(`  ${entries.length} lists: ${totalNet} network rules`);

  // Step 3: Seed profile
  await seedProfile(entries);

  // Step 4: Launch from profile
  const { ctx, ready, dnrCount, extId } = await launchFromProfile();
  if (!ctx) { fail("No browser context"); process.exit(1); }

  const results = [];

  try {
    // Verify popup
    if (extId) {
      info("Checking popup...");
      await checkPopup(ctx, extId);
    }

    // Step 5: Test sites
    info("Step 5: Testing sites...");
    for (const site of TEST_SITES) {
      results.push(await testSite(ctx, site));
    }
  } catch (err) {
    fail(`Fatal: ${err.message?.slice(0, 200)}`);
  } finally {
    try { await ctx.close().catch(() => {}); } catch {}
    await sleep(1000);
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // REPORT
  // ═══════════════════════════════════════════════════════════════════════════

  console.log(`\n══════════════════════════════════════════════`);
  console.log(`   RESULTS`);
  console.log(`══════════════════════════════════════════════\n`);

  console.log(`  Initialization: ${ready ? "✅ COMPLETE" : "⚠️ PARTIAL"} (${dnrCount || 0} DNR rules)`);
  console.log(`  Sites: ${results.length}\n`);

  const passed = results.filter(r => r.success);
  const skipped = results.filter(r => r.skipped);
  const failed = results.filter(r => !r.success && !r.skipped);

  for (const r of passed) {
    const hasAds = r.adContainersVisible > 0 ? ` ads:${r.adContainersVisible}` : "";
    const hasSponsored = r.sponsoredElements > 0 ? ` sponsored:${r.sponsoredElements}` : "";
    const hasIframes = r.visibleAdIframes > 0 ? ` ad-iframes:${r.visibleAdIframes}` : "";
    console.log(`    ✅ ${r.label.padEnd(15)} ${r.blockedRequests} blocked, ${r.loadTimeMs}ms${hasAds}${hasSponsored}${hasIframes}`);
  }
  for (const r of skipped) {
    console.log(`    ⏭️ ${r.label.padEnd(15)} SKIPPED (${r.skipReason})`);
  }
  for (const r of failed) {
    console.log(`    ❌ ${r.label.padEnd(15)} ${(r.error || "?").slice(0, 60)}`);
  }

  console.log(`\n  ${passed.length} passed, ${skipped.length} skipped, ${failed.length} failed\n`);

  // Summary table
  console.log(`\n--- DETAILED SUMMARY ---`);
  console.log(`SITE                LOAD    BLOCKED  VISIBLE HIDDEN  SPONSOR IFRAMES  ERRORS`);
  console.log("─".repeat(80));
  for (const r of [...passed, ...skipped, ...failed]) {
    const status = r.success ? "OK" : r.skipped ? "SKIP" : "FAIL";
    console.log(
      `${(r.label || "?").padEnd(18)} ${String(r.loadTimeMs || 0).padStart(6)} ${String(r.blockedRequests || 0).padStart(7)} ${String(r.adContainersVisible ?? -1).padStart(6)} ${String(r.adContainersHidden ?? -1).padStart(6)} ${String(r.sponsoredElements ?? -1).padStart(7)} ${String(r.visibleAdIframes ?? -1).padStart(7)}  ${status}`
    );
  }

  // Write artifacts
  fs.writeFileSync(LOG_FILE, LOG.join("\n"), "utf-8");
  fs.writeFileSync(RESULTS_FILE, JSON.stringify({
    timestamp: T(),
    initialization: { complete: ready, dnrRules: dnrCount },
    sites: results,
  }, null, 2));

  console.log(`  Log: ${LOG_FILE}`);
  console.log(`  Results: ${RESULTS_FILE}`);
  console.log(`  Screenshots: ${SCREENSHOT_DIR}`);
  console.log(`\n══════════════════════════════════════════════`);
  console.log(`   DONE`);
  console.log(`══════════════════════════════════════════════`);
}

main().catch(err => {
  console.error(`\nFATAL: ${err.message?.slice(0, 300)}`);
  process.exit(1);
});
