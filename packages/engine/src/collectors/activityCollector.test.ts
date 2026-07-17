import { describe, it, expect, beforeEach } from "vitest";
import { createEventBus } from "../events/bus";
import { createActivityCollector } from "./activityCollector";

describe("ActivityCollector", () => {
  let eventBus: ReturnType<typeof createEventBus>;
  let collector: ReturnType<typeof createActivityCollector>;

  beforeEach(() => {
    eventBus = createEventBus();
    collector = createActivityCollector(eventBus);
    collector.initialize();
  });

  it("should start with empty activity", () => {
    expect(collector.getRecentActivity()).toHaveLength(0);
  });

  it("should record blocked requests", () => {
    eventBus.emit("request:blocked", {
      requestId: "req-1",
      url: "https://tracker.com/pixel.gif",
      domain: "tracker.com",
      type: "image",
      sourceDomain: "example.com",
      ruleId: "rule-1",
      ruleListId: "list-1",
      category: "tracker",
      timestamp: 1000,
    });

    const activity = collector.getRecentActivity();
    expect(activity).toHaveLength(1);
    expect(activity[0]!.domain).toBe("tracker.com");
    expect(activity[0]!.category).toBe("tracker");
  });

  it("should return most recent first", () => {
    eventBus.emit("request:blocked", {
      requestId: "req-1",
      url: "",
      domain: "first.com",
      type: "script",
      sourceDomain: "",
      ruleId: null,
      ruleListId: null,
      category: "ad",
      timestamp: 100,
    });

    eventBus.emit("request:blocked", {
      requestId: "req-2",
      url: "",
      domain: "second.com",
      type: "image",
      sourceDomain: "",
      ruleId: null,
      ruleListId: null,
      category: "tracker",
      timestamp: 200,
    });

    const activity = collector.getRecentActivity();
    expect(activity[0]!.domain).toBe("second.com");
    expect(activity[1]!.domain).toBe("first.com");
  });

  it("should limit returned items", () => {
    for (let i = 0; i < 10; i++) {
      eventBus.emit("request:blocked", {
        requestId: `req-${i}`,
        url: "",
        domain: `domain${i}.com`,
        type: "script",
        sourceDomain: "",
        ruleId: null,
        ruleListId: null,
        category: "tracker",
        timestamp: i,
      });
    }

    expect(collector.getRecentActivity(3)).toHaveLength(3);
  });

  it("should clear activity", () => {
    eventBus.emit("request:blocked", {
      requestId: "req-1",
      url: "",
      domain: "tracker.com",
      type: "script",
      sourceDomain: "",
      ruleId: null,
      ruleListId: null,
      category: "tracker",
      timestamp: 0,
    });

    collector.clear();
    expect(collector.getRecentActivity()).toHaveLength(0);
  });
});
