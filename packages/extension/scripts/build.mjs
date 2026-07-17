import { build } from "vite";
import { resolve } from "node:path";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";

const ROOT = resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const isFirefox = args.includes("--target") && args[args.indexOf("--target") + 1] === "firefox";
const OUT_DIR = isFirefox ? resolve(ROOT, "dist", "firefox") : resolve(ROOT, "dist");

async function main() {
  const start = performance.now();
  console.log(`📦 Building Atlas extension${isFirefox ? " (Firefox)" : ""}...\n`);

  if (isFirefox) {
    await mkdir(OUT_DIR, { recursive: true });
  }

  console.log("  Building main extension (UI, background)...");
  await build({
    root: ROOT,
    configFile: resolve(ROOT, "vite.config.ts"),
    mode: "production",
    logLevel: "info",
    build: {
      outDir: OUT_DIR,
    },
  });

  console.log("\n  Building content script (self-contained IIFE)...");
  await build({
    root: ROOT,
    configFile: resolve(ROOT, "vite.content.config.ts"),
    mode: "production",
    logLevel: "info",
    build: {
      outDir: OUT_DIR,
    },
  });

  if (isFirefox) {
    console.log("\n  Applying Firefox-specific patches...");
    await applyFirefoxPatches(OUT_DIR);
  }

  const elapsed = ((performance.now() - start) / 1000).toFixed(2);
  console.log(`\n✅ Build complete in ${elapsed}s`);
}

async function applyFirefoxPatches(distDir) {
  const manifestPath = resolve(distDir, "manifest.json");
  const backgroundPath = resolve(distDir, "background.js");
  const firefoxManifestPath = resolve(import.meta.dirname, "..", "src", "entries", "manifest.firefox.json");

  if (!existsSync(firefoxManifestPath)) {
    throw new Error("Firefox manifest not found at src/entries/manifest.firefox.json");
  }

  const manifestContent = await readFile(firefoxManifestPath, "utf-8");
  const firefoxManifest = JSON.parse(manifestContent);
  firefoxManifest.version = process.env.npm_package_version ?? firefoxManifest.version;
  await writeFile(manifestPath, JSON.stringify(firefoxManifest, null, 2));
  console.log("  ✓ Replaced manifest.json with Firefox version");

  if (existsSync(backgroundPath)) {
    const bg = await readFile(backgroundPath, "utf-8");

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

    const patchedBg = shimCode + "\n" + bg;
    await writeFile(backgroundPath, patchedBg);
    console.log("  ✓ Injected session storage shim into background.js");
  }

  console.log("  ✓ Firefox patches applied");
}

main().catch((err) => {
  console.error("❌ Build failed:", err);
  process.exit(1);
});
