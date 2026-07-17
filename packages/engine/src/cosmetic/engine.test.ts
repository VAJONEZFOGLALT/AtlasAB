import { describe, it, expect, beforeEach } from "vitest";
import { createCosmeticFilteringEngine } from "./engine";

describe("CosmeticFilteringEngine", () => {
  let engine: ReturnType<typeof createCosmeticFilteringEngine>;

  beforeEach(() => {
    engine = createCosmeticFilteringEngine({
      observeMutations: false,
    });
  });

  it("should start with zero applied count", () => {
    expect(engine.getAppliedCount()).toBe(0);
  });

  it("should store and retrieve site rules", () => {
    const rules = [
      { id: "1", selector: ".ad", domain: "example.com", action: "hide" as const, listId: "l1" },
    ];
    engine.setSiteRules("example.com", rules);
    expect(engine.getAppliedCount()).toBe(0);
  });

  it("should respect disabled per-site setting", () => {
    engine.setEnabled("example.com", false);
    expect(engine.isEnabled("example.com")).toBe(false);
  });

  it("should default to enabled for unknown domains", () => {
    expect(engine.isEnabled("unknown.com")).toBe(true);
  });

  it("should clear cache", () => {
    engine.setSiteRules("example.com", [
      { id: "1", selector: ".ad", domain: "example.com", action: "hide" as const, listId: "l1" },
    ]);
    engine.clearCache();
    expect(engine.getAppliedCount()).toBe(0);
  });

  it("should handle re-enable after disable", () => {
    engine.setEnabled("example.com", false);
    expect(engine.isEnabled("example.com")).toBe(false);

    engine.setEnabled("example.com", true);
    expect(engine.isEnabled("example.com")).toBe(true);
  });
});
