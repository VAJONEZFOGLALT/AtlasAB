import { execSync } from "node:child_process";
import { resolve } from "node:path";
import { statSync, existsSync, copyFileSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import process from "node:process";

const ROOT = resolve(import.meta.dirname, "..");
const OUT_DIR = resolve(ROOT, "dist");
const BETA_ZIP = resolve(ROOT, "atlas-beta.zip");
const BENCHMARK_SRC = resolve(ROOT, "..", "..", "BENCHMARK_REPORT.md");

async function main() {
  const start = performance.now();
  console.log("Building Atlas extension for beta...\n");

  console.log("  Step 1: Running production build...");
  execSync("npm run build", { cwd: ROOT, stdio: "inherit" });

  if (!existsSync(OUT_DIR)) {
    throw new Error("Build output directory not found: " + OUT_DIR);
  }

  if (existsSync(BENCHMARK_SRC)) {
    copyFileSync(BENCHMARK_SRC, resolve(OUT_DIR, "BENCHMARK_REPORT.md"));
  }

  console.log("  Step 2: Creating beta zip...");
  if (existsSync(BETA_ZIP)) {
    execSync(`del "${BETA_ZIP}"`, { shell: true });
  }

  const ps1 = [
    `$src = "${OUT_DIR.replace(/\\/g, "\\\\")}"`,
    `$dst = "${BETA_ZIP.replace(/\\/g, "\\\\")}"`,
    `Compress-Archive -Path "$src\\*" -DestinationPath $dst -Force`,
  ].join("\n");

  const psFile = resolve(ROOT, ".beta-zip.ps1");
  await writeFile(psFile, ps1, "utf-8");
  execSync(`powershell -ExecutionPolicy Bypass -File "${psFile}"`, { shell: true, cwd: ROOT });
  execSync(`del "${psFile}"`, { shell: true });

  const stats = statSync(BETA_ZIP);
  const elapsed = ((performance.now() - start) / 1000).toFixed(2);
  console.log("\nBeta package created: " + BETA_ZIP);
  console.log("Size: " + (stats.size / 1024 / 1024).toFixed(2) + " MB");
  console.log("Time: " + elapsed + "s");
}

main().catch((err) => {
  console.error("Failed to create beta package:", err);
  process.exit(1);
});
