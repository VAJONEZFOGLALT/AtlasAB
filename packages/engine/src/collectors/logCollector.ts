import type { EventBus, RequestBlockedPayload, RequestAllowedPayload } from "../events";
import { EventType } from "../events";

export interface LogEntry {
  id: string;
  timestamp: number;
  url: string;
  domain: string;
  sourceDomain: string;
  type: string;
  category: string;
  blocked: boolean;
  ruleId: string | null;
  ruleListId: string | null;
  duration: number | null;
}

export interface LogFilter {
  domain?: string;
  sourceDomain?: string;
  type?: string;
  blocked?: boolean;
  ruleListId?: string;
  search?: string;
}

export interface LogCollector {
  initialize(): void;
  getEntries(limit?: number): LogEntry[];
  getFiltered(filter: LogFilter, limit?: number): LogEntry[];
  getCount(): number;
  clear(): void;
  setMaxEntries(max: number): void;
  pause(): void;
  resume(): void;
  isPaused(): boolean;
  exportJson(): string;
  exportCsv(): string;
}

const DEFAULT_MAX_ENTRIES = 10_000;

export function createLogCollector(
  eventBus: EventBus,
  maxEntries: number = DEFAULT_MAX_ENTRIES,
): LogCollector {
  const buffer: LogEntry[] = [];
  let paused = false;
  let counter = 0;
  let capacity = maxEntries;

  function push(entry: LogEntry): void {
    if (paused) return;
    buffer.unshift(entry);
    if (buffer.length > capacity) {
      buffer.length = capacity;
    }
  }

  function getEntryDuration(_timestamp: number): number | null {
    return null;
  }

  function matchesFilter(entry: LogEntry, filter: LogFilter): boolean {
    if (filter.domain) {
      const d = filter.domain.toLowerCase();
      if (!entry.domain.toLowerCase().includes(d)) return false;
    }
    if (filter.sourceDomain) {
      const sd = filter.sourceDomain.toLowerCase();
      if (!entry.sourceDomain.toLowerCase().includes(sd)) return false;
    }
    if (filter.type) {
      if (entry.type !== filter.type) return false;
    }
    if (filter.blocked !== undefined) {
      if (entry.blocked !== filter.blocked) return false;
    }
    if (filter.ruleListId) {
      if (entry.ruleListId !== filter.ruleListId) return false;
    }
    if (filter.search) {
      const q = filter.search.toLowerCase();
      if (
        !entry.domain.toLowerCase().includes(q) &&
        !entry.url.toLowerCase().includes(q) &&
        !entry.sourceDomain.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  }

  return {
    initialize() {
      eventBus.on(EventType.RequestBlocked, (event) => {
        const payload = event.payload as RequestBlockedPayload;
        counter++;
        push({
          id: `log_${counter}_${payload.timestamp}`,
          timestamp: payload.timestamp,
          url: payload.url,
          domain: payload.domain,
          sourceDomain: payload.sourceDomain,
          type: payload.type,
          category: payload.category,
          blocked: true,
          ruleId: payload.ruleId,
          ruleListId: payload.ruleListId,
          duration: getEntryDuration(payload.timestamp),
        });
      });

      eventBus.on(EventType.RequestAllowed, (event) => {
        const payload = event.payload as RequestAllowedPayload;
        counter++;
        push({
          id: `log_${counter}_${payload.timestamp}`,
          timestamp: payload.timestamp,
          url: payload.url,
          domain: payload.domain,
          sourceDomain: payload.sourceDomain,
          type: payload.type,
          category: "other",
          blocked: false,
          ruleId: null,
          ruleListId: null,
          duration: getEntryDuration(payload.timestamp),
        });
      });
    },

    getEntries(limit = 500) {
      return buffer.slice(0, limit);
    },

    getFiltered(filter: LogFilter, limit = 500) {
      const results: LogEntry[] = [];
      for (const entry of buffer) {
        if (results.length >= limit) break;
        if (matchesFilter(entry, filter)) {
          results.push(entry);
        }
      }
      return results;
    },

    getCount() {
      return buffer.length;
    },

    clear() {
      buffer.length = 0;
    },

    setMaxEntries(max: number) {
      capacity = Math.max(100, max);
      if (buffer.length > capacity) {
        buffer.length = capacity;
      }
    },

    pause() {
      paused = true;
    },

    resume() {
      paused = false;
    },

    isPaused() {
      return paused;
    },

    exportJson() {
      return JSON.stringify(buffer, null, 2);
    },

    exportCsv() {
      const headers = [
        "timestamp",
        "domain",
        "url",
        "sourceDomain",
        "type",
        "category",
        "blocked",
        "ruleId",
        "ruleListId",
        "duration",
      ];
      const rows = buffer.map((e) =>
        [
          e.timestamp,
          e.domain,
          `"${e.url.replace(/"/g, '""')}"`,
          e.sourceDomain,
          e.type,
          e.category,
          e.blocked ? "blocked" : "allowed",
          e.ruleId ?? "",
          e.ruleListId ?? "",
          e.duration ?? "",
        ].join(","),
      );
      return [headers.join(","), ...rows].join("\n");
    },
  };
}
