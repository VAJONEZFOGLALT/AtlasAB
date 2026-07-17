import { describe, it, expect } from "vitest";
import { classifyRequest } from "./classifier";

describe("classifyRequest", () => {
  it("should classify doubleclick.net as ad", () => {
    const result = classifyRequest(
      "https://ad.doubleclick.net/something.js",
      "script",
    );
    expect(result.category).toBe("ad");
    expect(result.confidence).toBeGreaterThan(0.9);
  });

  it("should classify google-analytics.com as tracker", () => {
    const result = classifyRequest(
      "https://www.google-analytics.com/collect",
      "beacon",
    );
    expect(result.category).toBe("tracker");
    expect(result.trackerType).toBe("analytics");
  });

  it("should classify facebook.net as social", () => {
    const result = classifyRequest(
      "https://connect.facebook.net/en_US/fbevents.js",
      "script",
    );
    expect(result.category).toBe("social");
  });

  it("should return low confidence for unknown domains", () => {
    const result = classifyRequest(
      "https://mycdn.example.com/script.js",
      "script",
    );
    expect(result.category).toBe("tracker");
    expect(result.confidence).toBe(0.3);
  });

  it("should return other for non-script requests to unknown domains", () => {
    const result = classifyRequest(
      "https://mycdn.example.com/image.jpg",
      "image",
    );
    expect(result.category).toBe("other");
    expect(result.confidence).toBe(0);
  });

  it("should handle invalid URLs gracefully", () => {
    const result = classifyRequest("not-a-url", "script");
    expect(result.category).toBe("tracker");
    expect(result.confidence).toBe(0.3);
  });
});
