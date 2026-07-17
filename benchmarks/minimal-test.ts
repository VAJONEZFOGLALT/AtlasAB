import { chromium } from "playwright";
import * as path from "node:path";
import * as fs from "node:fs";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXTENSION_PATH = path.resolve(__dirname, "..", "packages", "extension", "dist");
const EXTENSION_ID = "fljblhkgopnkhfihfmbpbbmnfojbpcge";

async function main() {
  console.log("=== EXTENSION FINAL DIAGNOSTIC ===\n");

  const userDataDir = path.resolve(__dirname, "..", "benchmarks", ".chrome-profile");

  const browser = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      "--no-sandbox",
    ],
  });

  const page = browser.pages()[0] ?? await browser.newPage();

  // Step 1: Navigate to example.com to trigger webRequest
  console.log("1. Navigating to example.com...");
  await page.goto("https://example.com", { timeout: 15000, waitUntil: "load" });
  console.log("   Done. Checking DNR state via extension page...\n");

  // Step 2: Open the dashboard using a hack: navigate via a page that has chrome.runtime
  // Actually, open chrome-extension:// using the correct approach
  const dashUrl = `chrome-extension://${EXTENSION_ID}/dashboard/index.html`;
  console.log(`2. Opening dashboard: ${dashUrl}`);

  try {
    await page.goto(dashUrl, { timeout: 10000 });
  } catch (e) {
    console.log(`   Navigation error: ${e}`);
  }

  // Wait for it to fail and then check what we can
  await page.waitForTimeout(2000);

  // Step 3: Visit a real website and check for blocked requests
  console.log("\n3. Visiting pages and checking for blocked requests...");
  const testSites = [
    "https://example.com",
    "https://adblock.turtlecute.org",
  ];

  for (const url of testSites) {
    const testPage = await browser.newPage();
    const blocked: string[] = [];

    testPage.on("requestfailed", (req) => {
      const err = req.failure()?.errorText ?? "";
      if (err.includes("ERR_BLOCKED_BY_CLIENT")) {
        blocked.push(req.url());
      }
    });

    console.log(`   ${url}...`);
    await testPage.goto(url, { timeout: 15000, waitUntil: "load" }).catch(() => {});
    await testPage.waitForTimeout(2000);
    console.log(`   Blocked: ${blocked.length}`);
    if (blocked.length > 0) {
      console.log(`   First blocked: ${blocked[0]?.slice(0, 100)}`);
    }
    await testPage.close();
  }

  await browser.close();
  console.log("\nDone.");
}

main().catch(console.error);
