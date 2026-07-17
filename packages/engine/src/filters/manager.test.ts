import { describe, it, expect, beforeEach, vi } from "vitest";
import { createFilterListManager } from "./manager";
import type { FilterListSource } from "./types";
import type { StorageBackend } from "@atlas/storage";
import { InMemoryBackend } from "@atlas/storage";

function createMockBackend(): StorageBackend & { set: ReturnType<typeof vi.fn> } {
  const backend = new InMemoryBackend();
  return {
    get: vi.fn((key: string) => backend.get(key)),
    set: vi.fn((key: string, value: unknown) => backend.set(key, value)),
    remove: vi.fn((key: string) => backend.remove(key)),
    clear: vi.fn(() => backend.clear()),
    getMultiple: vi.fn(),
  } as unknown as StorageBackend & { set: ReturnType<typeof vi.fn> };
}

function createMockDownload(result: { content?: string }) {
  return {
    download: vi.fn().mockResolvedValue({
      success: true,
      content: "||example.com^\n##.ad\n",
      etag: null,
      checksum: "abc123",
      statusCode: 200,
      error: null,
      ...result,
    }),
  };
}

const MOCK_SOURCE: FilterListSource = {
  id: "test-list",
  name: "Test List",
  description: "A test filter list",
  url: "https://example.com/filter.txt",
  category: "ads",
  enabled: true,
  updateIntervalHours: 48,
};

describe("FilterListManager", () => {
  let storage: ReturnType<typeof createMockBackend>;
  let manager: ReturnType<typeof createFilterListManager>;

  beforeEach(async () => {
    storage = createMockBackend();
    manager = createFilterListManager(
      storage,
      createMockDownload({ content: "||example.com^\n##.ad\n" }) as unknown as ReturnType<typeof createMockDownload>,
    );
    await manager.initialize();
  });

  it("should start with no lists", () => {
    expect(manager.getLists()).toHaveLength(0);
  });

  it("should add a filter list source", async () => {
    await manager.addSource(MOCK_SOURCE);
    const lists = manager.getLists();
    expect(lists).toHaveLength(1);
    expect(lists[0]!.source.id).toBe("test-list");
  });

  it("should get a list by ID", async () => {
    await manager.addSource(MOCK_SOURCE);
    const list = manager.getList("test-list");
    expect(list).toBeDefined();
    expect(list!.source.name).toBe("Test List");
  });

  it("should return undefined for unknown list", () => {
    expect(manager.getList("nonexistent")).toBeUndefined();
  });

  it("should remove a filter list", async () => {
    await manager.addSource(MOCK_SOURCE);
    await manager.removeSource("test-list");
    expect(manager.getLists()).toHaveLength(0);
  });

  it("should return compiled network rules", async () => {
    await manager.addSource(MOCK_SOURCE);
    const rules = manager.getCompiledNetworkRules();
    expect(rules.length).toBeGreaterThan(0);
  });

  it("should return compiled cosmetic rules", async () => {
    await manager.addSource(MOCK_SOURCE);
    const rules = manager.getCompiledCosmeticRules();
    expect(rules.length).toBeGreaterThan(0);
  });

  it("should return total rule count", async () => {
    await manager.addSource(MOCK_SOURCE);
    expect(manager.getTotalRuleCount()).toBeGreaterThan(0);
  });

  it("should persist to storage after adding a list", async () => {
    await manager.addSource(MOCK_SOURCE);
    expect(storage.set).toHaveBeenCalled();
  });
});
