import type { EventBus } from "../events";
import { EventType } from "../events";
import type { StorageService } from "@atlas/storage";
import type { BlockingStats } from "@atlas/core";

export interface StatsCollector {
  initialize(): void;
  getStats(): Promise<BlockingStats>;
  resetStats(): Promise<void>;
  flush(): Promise<void>;
  getTodayBlocked(): number;
  getTotalBlocked(): number;
}

const MILLIS_PER_DAY = 86_400_000;
const FLUSH_INTERVAL_MS = 2_000;
const FLUSH_EVENT_THRESHOLD = 50;

export function createStatsCollector(
  eventBus: EventBus,
  storage: StorageService,
): StatsCollector {
  let cachedStats: BlockingStats | null = null;
  let pendingChanges = 0;
  let flushTimer: ReturnType<typeof setTimeout> | null = null;
  let flushPromise: Promise<void> | null = null;

  async function loadStats(): Promise<BlockingStats> {
    if (cachedStats) return cachedStats;
    const stored = await storage.get("stats");
    const stats: BlockingStats = stored
      ? {
          ...stored,
          totalBlocked: Math.max(0, stored.totalBlocked),
          todayBlocked: Math.max(0, stored.todayBlocked),
        }
      : {
          totalBlocked: 0,
          todayBlocked: 0,
          requestsByType: {},
          requestsByDomain: {},
          lastReset: Date.now(),
        };
    cachedStats = stats;
    return stats;
  }

  async function flushNow(): Promise<void> {
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }

    if (!cachedStats) return;
    const changes = pendingChanges;
    if (changes === 0) return;

    if (flushPromise) return flushPromise;

    flushPromise = (async () => {
      try {
        await storage.set("stats", {
          ...cachedStats!,
          totalBlocked: Math.max(0, cachedStats!.totalBlocked),
          todayBlocked: Math.max(0, cachedStats!.todayBlocked),
        });
      } finally {
        pendingChanges = Math.max(0, pendingChanges - changes);
        flushPromise = null;
      }
    })();

    return flushPromise;
  }

  function scheduleFlush(): void {
    if (flushTimer !== null) return;

    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushNow();
    }, FLUSH_INTERVAL_MS);
  }

  function markDirty(): void {
    pendingChanges++;
    if (pendingChanges >= FLUSH_EVENT_THRESHOLD) {
      flushNow();
    } else {
      scheduleFlush();
    }
  }

  function checkDailyReset(stats: BlockingStats): void {
    const now = Date.now();
    if (now - stats.lastReset >= MILLIS_PER_DAY) {
      eventBus.emit(EventType.DailyStatsRollover, {
        previousDay: {
          date: new Date(stats.lastReset).toISOString().split("T")[0]!,
          total: stats.todayBlocked,
        },
        timestamp: now,
      });
      stats.todayBlocked = 0;
      stats.lastReset = now;
    }
  }

  const pendingEvents: Array<{ domain: string; type: string; timestamp: number }> = [];

  function handleRequestBlocked(event: {
    payload: { domain: string; type: string; timestamp: number };
  }): void {
    if (!cachedStats) {
      pendingEvents.push({
        domain: event.payload.domain,
        type: event.payload.type,
        timestamp: event.payload.timestamp,
      });
      return;
    }

    checkDailyReset(cachedStats);

    cachedStats.totalBlocked++;
    cachedStats.todayBlocked++;
    cachedStats.requestsByType[event.payload.type] =
      (cachedStats.requestsByType[event.payload.type] ?? 0) + 1;
    cachedStats.requestsByDomain[event.payload.domain] =
      (cachedStats.requestsByDomain[event.payload.domain] ?? 0) + 1;

    markDirty();
  }

  function drainPendingEvents(): void {
    if (!cachedStats) return;
    for (const evt of pendingEvents) {
      checkDailyReset(cachedStats);
      cachedStats.totalBlocked++;
      cachedStats.todayBlocked++;
      cachedStats.requestsByType[evt.type] =
        (cachedStats.requestsByType[evt.type] ?? 0) + 1;
      cachedStats.requestsByDomain[evt.domain] =
        (cachedStats.requestsByDomain[evt.domain] ?? 0) + 1;
    }
    pendingEvents.length = 0;
    if (cachedStats.totalBlocked > 0) markDirty();
  }

  return {
    initialize() {
      eventBus.on(EventType.RequestBlocked, (e) => {
        handleRequestBlocked(e);
      });

      eventBus.on(EventType.StatsReset, async () => {
        const empty: BlockingStats = {
          totalBlocked: 0,
          todayBlocked: 0,
          requestsByType: {},
          requestsByDomain: {},
          lastReset: Date.now(),
        };
        cachedStats = empty;
        pendingEvents.length = 0;
        pendingChanges = 0;
        await storage.set("stats", empty);
      });

      loadStats().then(() => {
        drainPendingEvents();
      }).catch((error) => {
        console.error("[StatsCollector] Failed to load stats, using defaults:", error);
        cachedStats = {
          totalBlocked: 0,
          todayBlocked: 0,
          requestsByType: {},
          requestsByDomain: {},
          lastReset: Date.now(),
        };
        drainPendingEvents();
      });
    },

    async getStats() {
      return loadStats();
    },

    async resetStats() {
      const stats = await loadStats();
      eventBus.emit(EventType.StatsReset, {
        previousStats: {
          totalBlocked: stats.totalBlocked,
          todayBlocked: stats.todayBlocked,
        },
        timestamp: Date.now(),
      });
    },

    async flush() {
      await flushNow();
    },

    getTodayBlocked() {
      return cachedStats?.todayBlocked ?? 0;
    },

    getTotalBlocked() {
      return cachedStats?.totalBlocked ?? 0;
    },
  };
}
