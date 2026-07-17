import { describe, it, expect, vi, beforeEach } from "vitest";
import { createEventBus } from "../events/bus";
import { EventType } from "../events/events";
import type { StorageService } from "@atlas/storage";
import { createStatsCollector } from "./statsCollector";

function createMockStorage(): StorageService {
  const store = new Map<string, unknown>();
  return {
    get: vi.fn(async (key: string) => store.get(key) ?? null),
    set: vi.fn(async (key: string, value: unknown) => { store.set(key, value); }),
    remove: vi.fn(async (key: string) => { store.delete(key); }),
    getAll: vi.fn(),
    clear: vi.fn(),
    migrate: vi.fn(),
  } as unknown as StorageService;
}

describe("StatsCollector", () => {
  let eventBus: ReturnType<typeof createEventBus>;
  let storage: StorageService;
  let collector: ReturnType<typeof createStatsCollector>;

  beforeEach(() => {
    eventBus = createEventBus();
    storage = createMockStorage();
    collector = createStatsCollector(eventBus, storage);
    collector.initialize();
  });

  it("should start with zero stats", async () => {
    const stats = await collector.getStats();
    expect(stats.totalBlocked).toBe(0);
    expect(stats.todayBlocked).toBe(0);
  });

  it("should increment stats on blocked request", async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));

    eventBus.emit(EventType.RequestBlocked, {
      requestId: "req-1",
      url: "https://tracker.com/pixel.gif",
      domain: "tracker.com",
      type: "image",
      sourceDomain: "example.com",
      ruleId: "rule-1",
      ruleListId: "list-1",
      category: "tracker",
      timestamp: Date.now(),
    });

    await new Promise((resolve) => setTimeout(resolve, 50));

    const stats = await collector.getStats();
    expect(stats.totalBlocked).toBe(1);
    expect(stats.todayBlocked).toBe(1);
    expect(stats.requestsByDomain["tracker.com"]).toBe(1);
    expect(stats.requestsByType["image"]).toBe(1);
  });

  it("should accumulate multiple blocked requests", async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));

    for (let i = 0; i < 5; i++) {
      eventBus.emit(EventType.RequestBlocked, {
        requestId: `req-${i}`,
        url: `https://tracker${i}.com/pixel.gif`,
        domain: `tracker${i}.com`,
        type: "image",
        sourceDomain: "example.com",
        ruleId: "rule-1",
        ruleListId: "list-1",
        category: "tracker",
        timestamp: Date.now(),
      });
    }

    await new Promise((resolve) => setTimeout(resolve, 100));

    const stats = await collector.getStats();
    expect(stats.totalBlocked).toBe(5);
  });
});
