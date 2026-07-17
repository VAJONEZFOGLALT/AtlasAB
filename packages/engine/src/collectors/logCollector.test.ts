import { describe, it, expect, beforeEach } from "vitest";
import { createLogCollector } from "./logCollector";
import { createEventBus } from "../events/bus";

describe("LogCollector", () => {
  let eventBus: ReturnType<typeof createEventBus>;
  let collector: ReturnType<typeof createLogCollector>;

  beforeEach(() => {
    eventBus = createEventBus();
    collector = createLogCollector(eventBus, 1000);
    collector.initialize();
  });

  it("should start empty", () => {
    expect(collector.getCount()).toBe(0);
    expect(collector.getEntries()).toHaveLength(0);
  });

  it("should record blocked requests", () => {
    eventBus.emit("request:blocked", {
      requestId: "req-1",
      url: "https://tracker.com/pixel.gif",
      domain: "tracker.com",
      type: "image",
      sourceDomain: "example.com",
      ruleId: "rule-1",
      ruleListId: "easylist",
      category: "ad",
      timestamp: 1000,
    });

    expect(collector.getCount()).toBe(1);
    const entries = collector.getEntries();
    expect(entries[0]!.blocked).toBe(true);
    expect(entries[0]!.domain).toBe("tracker.com");
  });

  it("should record allowed requests", () => {
    eventBus.emit("request:allowed", {
      requestId: "req-1",
      url: "https://example.com/style.css",
      domain: "example.com",
      type: "stylesheet",
      sourceDomain: "example.com",
      reason: "not_matched",
      timestamp: 1000,
    });

    expect(collector.getCount()).toBe(1);
    expect(collector.getEntries()[0]!.blocked).toBe(false);
  });

  it("should respect pause/resume", () => {
    collector.pause();
    expect(collector.isPaused()).toBe(true);

    eventBus.emit("request:blocked", {
      requestId: "req-1", url: "", domain: "a.com", type: "script",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "tracker", timestamp: 0,
    });
    expect(collector.getCount()).toBe(0);

    collector.resume();
    expect(collector.isPaused()).toBe(false);

    eventBus.emit("request:blocked", {
      requestId: "req-2", url: "", domain: "b.com", type: "image",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "ad", timestamp: 0,
    });
    expect(collector.getCount()).toBe(1);
  });

  it("should enforce max entries (ring buffer)", () => {
    const small = createLogCollector(eventBus, 5);
    small.initialize();
    for (let i = 0; i < 10; i++) {
      eventBus.emit("request:blocked", {
        requestId: `req-${i}`, url: "", domain: `d${i}.com`, type: "script",
        sourceDomain: "", ruleId: null, ruleListId: null, category: "tracker", timestamp: i,
      });
    }
    expect(small.getCount()).toBe(5);
    expect(small.getEntries()[0]!.domain).toBe("d9.com");
  });

  it("should filter by blocked status", () => {
    eventBus.emit("request:blocked", {
      requestId: "r1", url: "", domain: "a.com", type: "script",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "ad", timestamp: 1,
    });
    eventBus.emit("request:allowed", {
      requestId: "r2", url: "", domain: "b.com", type: "image",
      sourceDomain: "", reason: "not_matched", timestamp: 2,
    });

    const blocked = collector.getFiltered({ blocked: true });
    expect(blocked).toHaveLength(1);
    expect(blocked[0]!.domain).toBe("a.com");

    const allowed = collector.getFiltered({ blocked: false });
    expect(allowed).toHaveLength(1);
    expect(allowed[0]!.domain).toBe("b.com");
  });

  it("should filter by domain search", () => {
    eventBus.emit("request:blocked", {
      requestId: "r1", url: "", domain: "doubleclick.net", type: "script",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "ad", timestamp: 1,
    });
    eventBus.emit("request:blocked", {
      requestId: "r2", url: "", domain: "facebook.net", type: "image",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "social", timestamp: 2,
    });

    const results = collector.getFiltered({ domain: "doubleclick" });
    expect(results).toHaveLength(1);
    expect(results[0]!.domain).toBe("doubleclick.net");
  });

  it("should filter by source domain", () => {
    eventBus.emit("request:blocked", {
      requestId: "r1", url: "", domain: "tracker.com", type: "script",
      sourceDomain: "news.example.com", ruleId: null, ruleListId: null, category: "ad", timestamp: 1,
    });
    eventBus.emit("request:blocked", {
      requestId: "r2", url: "", domain: "tracker.com", type: "image",
      sourceDomain: "blog.example.com", ruleId: null, ruleListId: null, category: "tracker", timestamp: 2,
    });

    const results = collector.getFiltered({ sourceDomain: "news.example.com" });
    expect(results).toHaveLength(1);
  });

  it("should filter by resource type", () => {
    eventBus.emit("request:blocked", {
      requestId: "r1", url: "", domain: "a.com", type: "script",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "ad", timestamp: 1,
    });
    eventBus.emit("request:blocked", {
      requestId: "r2", url: "", domain: "b.com", type: "image",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "ad", timestamp: 2,
    });

    expect(collector.getFiltered({ type: "script" })).toHaveLength(1);
    expect(collector.getFiltered({ type: "image" })).toHaveLength(1);
    expect(collector.getFiltered({ type: "font" })).toHaveLength(0);
  });

  it("should search across domain, URL, and source", () => {
    eventBus.emit("request:blocked", {
      requestId: "r1", url: "https://ads.com/ad.js", domain: "ads.com", type: "script",
      sourceDomain: "news.com", ruleId: null, ruleListId: null, category: "ad", timestamp: 1,
    });
    eventBus.emit("request:blocked", {
      requestId: "r2", url: "https://tracker.net/pixel", domain: "tracker.net", type: "image",
      sourceDomain: "blog.com", ruleId: null, ruleListId: null, category: "tracker", timestamp: 2,
    });

    expect(collector.getFiltered({ search: "ads.com" })).toHaveLength(1);
    expect(collector.getFiltered({ search: "blog" })).toHaveLength(1);
    expect(collector.getFiltered({ search: "nonexistent" })).toHaveLength(0);
  });

  it("should export JSON", () => {
    eventBus.emit("request:blocked", {
      requestId: "r1", url: "https://a.com/track", domain: "a.com", type: "script",
      sourceDomain: "x.com", ruleId: "r1", ruleListId: "list1", category: "ad", timestamp: 100,
    });

    const json = collector.exportJson();
    const parsed = JSON.parse(json);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]!.domain).toBe("a.com");
  });

  it("should export CSV", () => {
    eventBus.emit("request:blocked", {
      requestId: "r1", url: "https://a.com/track", domain: "a.com", type: "script",
      sourceDomain: "x.com", ruleId: "r1", ruleListId: "list1", category: "ad", timestamp: 100,
    });

    const csv = collector.exportCsv();
    expect(csv).toContain("timestamp");
    expect(csv).toContain("a.com");
    expect(csv).toContain("blocked");
  });

  it("should clear all entries", () => {
    eventBus.emit("request:blocked", {
      requestId: "r1", url: "", domain: "a.com", type: "script",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "ad", timestamp: 1,
    });
    expect(collector.getCount()).toBe(1);

    collector.clear();
    expect(collector.getCount()).toBe(0);
    expect(collector.getEntries()).toHaveLength(0);
  });

  it("should order most recent first", () => {
    eventBus.emit("request:blocked", {
      requestId: "r1", url: "", domain: "first.com", type: "script",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "ad", timestamp: 100,
    });
    eventBus.emit("request:blocked", {
      requestId: "r2", url: "", domain: "second.com", type: "image",
      sourceDomain: "", ruleId: null, ruleListId: null, category: "tracker", timestamp: 200,
    });

    const entries = collector.getEntries();
    expect(entries[0]!.domain).toBe("second.com");
    expect(entries[1]!.domain).toBe("first.com");
  });
});
