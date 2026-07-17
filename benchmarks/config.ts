export interface BenchmarkSite {
  url: string;
  label: string;
  category: string;
  waitForSelector?: string;
  timeoutMs: number;
}

export interface BenchmarkConfig {
  sites: BenchmarkSite[];
  extensions: ExtensionConfig[];
  headless: boolean;
  concurrency: number;
  requestTimeoutMs: number;
  navigationTimeoutMs: number;
}

export interface ExtensionConfig {
  name: string;
  path: string | null;
  loadExtensions: boolean;
}

const BASE_URL = "https";

export const DEFAULT_CONFIG: BenchmarkConfig = {
  sites: [
    { url: "https://adblock.turtlecute.org", label: "Adblock Test", category: "test", timeoutMs: 30000 },
    { url: "https://www.youtube.com", label: "YouTube", category: "video", waitForSelector: "ytd-app", timeoutMs: 30000 },
    { url: "https://www.reddit.com", label: "Reddit", category: "social", waitForSelector: "shreddit-app", timeoutMs: 30000 },
    { url: "https://x.com", label: "X (Twitter)", category: "social", timeoutMs: 30000 },
    { url: "https://www.cnn.com", label: "CNN", category: "news", waitForSelector: "body", timeoutMs: 30000 },
    { url: "https://www.fandom.com", label: "Fandom", category: "entertainment", timeoutMs: 30000 },
    { url: "https://www.forbes.com", label: "Forbes", category: "news", timeoutMs: 30000 },
    { url: "https://www.nytimes.com", label: "NY Times", category: "news", timeoutMs: 30000 },
    { url: "https://www.bbc.com", label: "BBC", category: "news", timeoutMs: 30000 },
    { url: "https://www.wikipedia.org", label: "Wikipedia", category: "reference", timeoutMs: 30000 },
  ],
  extensions: [
    { name: "Atlas", path: null, loadExtensions: false },
  ],
  headless: true,
  concurrency: 1,
  requestTimeoutMs: 10000,
  navigationTimeoutMs: 30000,
};

import { existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function getExtensionPath(): string | null {
  const extPath = process.env.ATLAS_EXTENSION_PATH;
  if (extPath) return extPath;

  const candidate = resolve(__dirname, "..", "packages", "extension", "dist");
  if (existsSync(join(candidate, "manifest.json"))) {
    return candidate;
  }
  return null;
}

import * as path from "node:path";
