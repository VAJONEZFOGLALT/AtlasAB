import { describe, it, expect, vi } from "vitest";
import { createEventBus } from "./bus";

describe("EventBus", () => {
  it("should emit and receive events", () => {
    const bus = createEventBus();
    const handler = vi.fn();

    bus.on("request:blocked", handler);
    bus.emit("request:blocked", {
      requestId: "1",
      url: "https://example.com/tracker",
      domain: "tracker.com",
      type: "script",
      sourceDomain: "example.com",
      ruleId: "rule-1",
      ruleListId: "list-1",
      category: "tracker",
      timestamp: 1000,
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "request:blocked",
        payload: expect.objectContaining({
          domain: "tracker.com",
        }),
      }),
    );
  });

  it("should support unsubscribe", () => {
    const bus = createEventBus();
    const handler = vi.fn();

    const unsub = bus.on("request:blocked", handler);
    unsub();
    bus.emit("request:blocked", {
      requestId: "1",
      url: "",
      domain: "",
      type: "script",
      sourceDomain: "",
      ruleId: null,
      ruleListId: null,
      category: "tracker",
      timestamp: 0,
    });

    expect(handler).not.toHaveBeenCalled();
  });

  it("should support once", () => {
    const bus = createEventBus();
    const handler = vi.fn();

    bus.once("request:blocked", handler);
    bus.emit("request:blocked", {
      requestId: "1",
      url: "",
      domain: "",
      type: "script",
      sourceDomain: "",
      ruleId: null,
      ruleListId: null,
      category: "tracker",
      timestamp: 0,
    });
    bus.emit("request:blocked", {
      requestId: "2",
      url: "",
      domain: "",
      type: "image",
      sourceDomain: "",
      ruleId: null,
      ruleListId: null,
      category: "ad",
      timestamp: 0,
    });

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("should support off", () => {
    const bus = createEventBus();
    const handler = vi.fn();

    bus.on("request:blocked", handler);
    bus.off("request:blocked", handler);
    bus.emit("request:blocked", {
      requestId: "1",
      url: "",
      domain: "",
      type: "script",
      sourceDomain: "",
      ruleId: null,
      ruleListId: null,
      category: "tracker",
      timestamp: 0,
    });

    expect(handler).not.toHaveBeenCalled();
  });

  it("should return listener count", () => {
    const bus = createEventBus();
    const h1 = vi.fn();
    const h2 = vi.fn();

    bus.on("request:blocked", h1);
    bus.on("request:blocked", h2);

    expect(bus.listenerCount("request:blocked")).toBe(2);
  });

  it("should handle handler errors without crashing", () => {
    const bus = createEventBus();
    const throwingHandler = vi.fn().mockImplementation(() => {
      throw new Error("handler error");
    });
    const safeHandler = vi.fn();

    bus.on("request:blocked", throwingHandler);
    bus.on("request:blocked", safeHandler);

    expect(() => {
      bus.emit("request:blocked", {
        requestId: "1",
        url: "",
        domain: "",
        type: "script",
        sourceDomain: "",
        ruleId: null,
        ruleListId: null,
        category: "tracker",
        timestamp: 0,
      });
    }).not.toThrow();

    expect(safeHandler).toHaveBeenCalled();
  });

  it("should clear all handlers", () => {
    const bus = createEventBus();
    const handler = vi.fn();

    bus.on("request:blocked", handler);
    bus.clear();
    bus.emit("request:blocked", {
      requestId: "1",
      url: "",
      domain: "",
      type: "script",
      sourceDomain: "",
      ruleId: null,
      ruleListId: null,
      category: "tracker",
      timestamp: 0,
    });

    expect(handler).not.toHaveBeenCalled();
  });
});
