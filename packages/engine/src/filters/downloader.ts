import type { FilterListDownloadResult } from "./types";

export interface FilterListDownloader {
  download(url: string, etag?: string | null): Promise<FilterListDownloadResult>;
}

const DOWNLOAD_TIMEOUT_MS = 30_000;

function computeChecksum(content: string): string {
  let hash = 0;
  for (let i = 0; i < content.length; i++) {
    const char = content.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return Math.abs(hash).toString(16);
}

function fetchWithTimeout(
  fetchFn: typeof globalThis.fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  return fetchFn(url, { ...init, signal: controller.signal }).finally(() => clearTimeout(timeoutId));
}

export function createHttpDownloader(
  fetchFn: typeof globalThis.fetch = globalThis.fetch.bind(globalThis),
): FilterListDownloader {
  return {
    async download(url, etag = null) {
      try {
        const headers: Record<string, string> = {};
        if (etag) headers["If-None-Match"] = etag;

        const response = await fetchWithTimeout(fetchFn, url, { headers }, DOWNLOAD_TIMEOUT_MS);

        if (response.status === 304) {
          return {
            success: false,
            content: null,
            etag: etag,
            checksum: null,
            statusCode: 304,
            error: "not_modified",
          };
        }

        if (!response.ok) {
          return {
            success: false,
            content: null,
            etag: null,
            checksum: null,
            statusCode: response.status,
            error: `HTTP ${response.status}: ${response.statusText}`,
          };
        }

        const content = await response.text();
        const checksum = computeChecksum(content);
        const responseEtag = response.headers.get("ETag");

        return {
          success: true,
          content,
          etag: responseEtag,
          checksum,
          statusCode: response.status,
          error: null,
        };
      } catch (error) {
        return {
          success: false,
          content: null,
          etag: null,
          checksum: null,
          statusCode: 0,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    },
  };
}
