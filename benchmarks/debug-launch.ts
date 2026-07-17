//
// Debug launcher: Uses CDP to capture extension service worker console output
//
import { chromium } from "playwright";
import * as path from "node:path";
import * as fs from "node:fs";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXTENSION_PATH = path.resolve(__dirname, "..", "packages", "extension", "dist");

async function main() {
  console.log("Launching Chromium with Atlas extension...");

  const browser = await chromium.launch({
    headless: false,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      "--no-sandbox",
      "--disable-setuid-sandbox",
    ],
  });

  const context = await browser.newContext();
  const page = await context.newPage();
  page.on("pageerror", (err) => console.log(`[PAGE-ERR] ${err.message}`));

  const cdpSession = await context.newCDPSession(page);

  await cdpSession.send("Target.setAutoAttach", {
    autoAttach: true,
    waitForDebuggerOnStart: false,
    flatten: true,
  });

  cdpSession.on("Runtime.consoleAPICalled", (event: any) => {
    const args = event.args.map((a: any) => a.value ?? a.description ?? String(a)).join(" ");
    console.log(`  [EXT] ${args}`);
  });

  cdpSession.on("Runtime.exceptionThrown", (event: any) => {
    console.log(`  [EXT-ERR] ${event.exceptionDetails?.text ?? JSON.stringify(event)}`);
  });

  await page.goto("about:blank", { timeout: 5000 });

  console.log("\nWaiting for extension to initialize (60s)...\n");
  await page.waitForTimeout(60000);

  console.log("\nNow navigating to adblock test...");
  await page.goto("https://adblock.turtlecute.org", { timeout: 30000, waitUntil: "domcontentloaded" });
  await page.waitForTimeout(15000);

  console.log("\nDone.");
  await browser.close();
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
