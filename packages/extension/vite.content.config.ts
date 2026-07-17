import { defineConfig } from "vite";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname);
const SRC = resolve(ROOT, "src");
const DIST = resolve(ROOT, "dist");

export default defineConfig({
  build: {
    outDir: DIST,
    emptyOutDir: false,
    lib: {
      entry: resolve(SRC, "entries", "content", "index.ts"),
      formats: ["iife"],
      name: "atlasContent",
      fileName: () => "content.js",
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
    target: "chrome116",
    minify: true,
    sourcemap: false,
  },
});
