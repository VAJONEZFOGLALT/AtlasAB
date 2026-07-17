import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { copyFile, mkdir, writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import tailwindcss from "tailwindcss";
import autoprefixer from "autoprefixer";

const ROOT = resolve(import.meta.dirname);
const SRC = resolve(ROOT, "src");
const DIST = resolve(ROOT, "dist");
const PUBLIC = resolve(ROOT, "public");

const isFirefox = process.env.ATLAS_TARGET === "firefox";
const outDir = isFirefox ? resolve(ROOT, "dist", "firefox") : DIST;

function makeManifest(): Plugin {
  const chromeManifestPath = resolve(SRC, "entries", "manifest.json");
  const firefoxManifestPath = resolve(SRC, "entries", "manifest.firefox.json");
  const manifestPath = isFirefox && existsSync(firefoxManifestPath)
    ? firefoxManifestPath
    : chromeManifestPath;
  return {
    name: "make-manifest",
    async writeBundle() {
      await mkdir(outDir, { recursive: true });
      const content = JSON.parse(
        await import("node:fs").then((fs) =>
          fs.promises.readFile(manifestPath, "utf-8"),
        ),
      );
      content.version = process.env.npm_package_version ?? content.version;
      await writeFile(
        resolve(outDir, "manifest.json"),
        JSON.stringify(content, null, 2),
      );
    },
  };
}

function flattenHTML(): Plugin {
  const htmlMap = [
    { from: "src/entries/popup/index.html", to: "popup/index.html", srcDir: "src/entries/popup" },
    { from: "src/entries/dashboard/index.html", to: "dashboard/index.html", srcDir: "src/entries/dashboard" },
  ];
  return {
    name: "flatten-html",
    async writeBundle() {
      const fs = await import("node:fs/promises");
      for (const { from, to, srcDir } of htmlMap) {
          const src = resolve(outDir, from);
          const dest = resolve(outDir, to);
        try {
          await fs.mkdir(resolve(dest, ".."), { recursive: true });
          const content = await fs.readFile(src, "utf-8");
          await fs.writeFile(dest, content);
          await fs.rm(src);
        } catch {
          // source HTML may not exist yet
        }
        try {
          await fs.rm(resolve(outDir, srcDir), { recursive: true, force: true });
        } catch {
          // source directory may already be gone
        }
      }
      try {
        await fs.rm(resolve(outDir, "src"), { recursive: true, force: true });
      } catch {
        // src directory may not exist
      }
    },
  };
}

async function collectFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = await collectFiles(full);
      files.push(...sub);
    } else {
      files.push(full);
    }
  }
  return files;
}

function generateIcons(): Plugin {
  return {
    name: "generate-icons",
    async buildStart() {
      const { execSync } = await import("node:child_process");
      execSync("node scripts/generate-icons.mjs", { cwd: ROOT, stdio: "inherit" });
    },
  };
}

function copyAssets(): Plugin {
  return {
    name: "copy-assets",
    async writeBundle() {
      const files = await collectFiles(PUBLIC);
      await Promise.all(
        files.map(async (f) => {
          const relativePath = resolve(ROOT, f).replace(resolve(ROOT, PUBLIC) + "\\", "").replace(resolve(ROOT, PUBLIC) + "/", "");
          const dest = resolve(outDir, relativePath);
          await mkdir(resolve(dest, ".."), { recursive: true });
          await copyFile(f, dest);
        }),
      );
    },
  };
}

import type { Plugin } from "vite";

export default defineConfig({
  plugins: [react(), generateIcons(), makeManifest(), flattenHTML(), copyAssets()],
  css: {
    postcss: {
      plugins: [
        tailwindcss({ config: resolve(ROOT, "tailwind.config.ts") }),
        autoprefixer(),
      ],
    },
  },
  build: {
    outDir,
    emptyOutDir: true,
    rollupOptions: {
      input: {
        background: resolve(SRC, "entries", "background", "index.ts"),
        content: resolve(SRC, "entries", "content", "index.ts"),
        popup: resolve(SRC, "entries", "popup", "index.html"),
        dashboard: resolve(SRC, "entries", "dashboard", "index.html"),
      },
      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === "background") return "background.js";
          if (chunk.name === "content") return "content.js";
          if (chunk.name === "popup") return "popup/popup.js";
          if (chunk.name === "dashboard") return "dashboard/dashboard.js";
          return "[name]/[name].js";
        },
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
    target: "chrome116",
    minify: true,
    sourcemap: false,
  },
});
