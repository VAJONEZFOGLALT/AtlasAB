import { chromium } from "playwright";
import * as path from "node:path";
import * as fs from "node:fs";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXTENSION_PATH = path.resolve(__dirname, "..", "packages", "extension", "dist");

async function main() {
  console.log("=== TEST: launchPersistentContext ===\n");

  const userDataDir = path.resolve(__dirname, "..", "benchmarks", ".profile-test");
  fs.mkdirSync(userDataDir, { recursive: true });

  const browser = await chromium.launchPersistentContext(userDataDir, {
    headless: true,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      "--no-sandbox",
    ],
  });
  const blocked: string[] = [];
  page.on("requestfailed", (req) => {
    const err = req.failure()?.errorText ?? "";
    if (err.includes("ERR_BLOCKED_BY_CLIENT")) {
      blocked.push(req.url());
    }
  });

  console.log("1. Navigating to adblock test...");
  await page.goto("https://adblock.turtlecute.org", { timeout: 30000, waitUntil: "load" }).catch(() => {});
  await page.waitForTimeout(5000);
  console.log(`   Blocked: ${blocked.length}`);
  if (blocked.length > 0) {
    console.log(`   First: ${blocked[0]!.slice(0, 100)}`);
  }

  await browser.close();
  console.log("\nDone.");
}

main().catch(console.error);
