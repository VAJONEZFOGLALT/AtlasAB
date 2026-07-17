import { describe, it, expect, vi } from "vitest";
import { createHttpDownloader } from "./downloader";

describe("createHttpDownloader", () => {
  it("should download and return content on success", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      text: () => Promise.resolve("||example.com^"),
      headers: new Map([["ETag", '"abc123"']]),
    });

    const downloader = createHttpDownloader(mockFetch as unknown as typeof fetch);
    const result = await downloader.download("https://example.com/filter.txt");

    expect(result.success).toBe(true);
    expect(result.content).toBe("||example.com^");
    expect(result.checksum).toBeTruthy();
    expect(result.statusCode).toBe(200);
  });

  it("should handle 304 not modified", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 304,
      statusText: "Not Modified",
      headers: new Map(),
    });

    const downloader = createHttpDownloader(mockFetch as unknown as typeof fetch);
    const result = await downloader.download("https://example.com/filter.txt", '"old-etag"');

    expect(result.success).toBe(false);
    expect(result.content).toBeNull();
    expect(result.error).toBe("not_modified");
    expect(result.statusCode).toBe(304);
  });

  it("should handle HTTP errors", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: "Not Found",
      headers: new Map(),
    });

    const downloader = createHttpDownloader(mockFetch as unknown as typeof fetch);
    const result = await downloader.download("https://example.com/missing.txt");

    expect(result.success).toBe(false);
    expect(result.content).toBeNull();
    expect(result.error).toContain("404");
  });

  it("should handle network failures", async () => {
    const mockFetch = vi.fn().mockRejectedValue(new Error("Network failure"));

    const downloader = createHttpDownloader(mockFetch as unknown as typeof fetch);
    const result = await downloader.download("https://example.com/filter.txt");

    expect(result.success).toBe(false);
    expect(result.content).toBeNull();
    expect(result.error).toBe("Network failure");
  });

  it("should include ETag in request headers when provided", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      text: () => Promise.resolve("content"),
      headers: new Map(),
    });

    const downloader = createHttpDownloader(mockFetch as unknown as typeof fetch);
    await downloader.download("https://example.com/filter.txt", '"my-etag"');

    expect(mockFetch).toHaveBeenCalledWith(
      "https://example.com/filter.txt",
      expect.objectContaining({
        headers: { "If-None-Match": '"my-etag"' },
      }),
    );
  });
});
