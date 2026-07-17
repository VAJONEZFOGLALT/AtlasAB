import { build } from "vite";
import { resolve } from "node:path";
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";

const ROOT = resolve(import.meta.dirname, "..");
const TMP_DIST = resolve(ROOT, "dist", "tmp_chrome");
const FIREFOX_DIST = resolve(ROOT, "dist", "firefox");

async function main() {
  const start = performance.now();
  console.log("📦 Building Atlas for Firefox...\n");

  // Step 1: Build Chrome version into a temp directory
  console.log("  Building main extension (UI, background)...");
  await build({
    root: ROOT,
    configFile: resolve(ROOT, "vite.config.ts"),
    mode: "production",
    logLevel: "info",
    build: {
      outDir: TMP_DIST,
    },
  });

  console.log("\n  Building content script...");
  await build({
    root: ROOT,
    configFile: resolve(ROOT, "vite.content.config.ts"),
    mode: "production",
    logLevel: "info",
    build: {
      outDir: TMP_DIST,
    },
  });

  // Step 2: Replace manifest
  console.log("\n  Applying Firefox manifest...");
  const firefoxManifestPath = resolve(ROOT, "src", "entries", "manifest.firefox.json");
  if (!existsSync(firefoxManifestPath)) {
    throw new Error("Firefox manifest not found");
  }
  const manifestContent = await readFile(firefoxManifestPath, "utf-8");
  const firefoxManifest = JSON.parse(manifestContent);
  firefoxManifest.version = process.env.npm_package_version ?? firefoxManifest.version;
  await writeFile(resolve(TMP_DIST, "manifest.json"), JSON.stringify(firefoxManifest, null, 2));

  // Step 3: Patch background.js with session storage shim
  const bgPath = resolve(TMP_DIST, "background.js");
  if (existsSync(bgPath)) {
    console.log("  Adding session storage shim to background.js...");
    const bg = await readFile(bgPath, "utf-8");

    const shimCode = `
// --- Firefox session storage shim ---
if (!chrome.storage.session) {
  const __ffSession = {
    get: (keys) => chrome.storage.local.get(keys),
    set: (items) => chrome.storage.local.set(items),
    remove: (keys) => chrome.storage.local.remove(keys),
    clear: () => chrome.storage.local.clear(),
    getBytesInUse: null,
  };
  Object.defineProperty(chrome.storage, 'session', {
    get: () => __ffSession,
    configurable: true,
  });
}
`;

    await writeFile(bgPath, shimCode + "\n" + bg);
  }

  // Step 4: Rename tmp_chrome to firefox
  await rm(FIREFOX_DIST, { recursive: true, force: true });
  try {
    const { rename } = await import("node:fs/promises");
    await rename(TMP_DIST, FIREFOX_DIST);
  } catch {
    // rename across drives may fail; use copy + delete fallback
    const { cp } = await import("node:fs/promises");
    await mkdir(FIREFOX_DIST, { recursive: true });
    await cp(TMP_DIST, FIREFOX_DIST, { recursive: true });
    await rm(TMP_DIST, { recursive: true, force: true });
  }

  const elapsed = ((performance.now() - start) / 1000).toFixed(2);
  console.log(`\n✅ Firefox build complete in ${elapsed}s`);
  console.log(`   Output: ${FIREFOX_DIST}`);
}

main().catch((err) => {
  console.error("❌ Firefox build failed:", err);
  process.exit(1);
});
