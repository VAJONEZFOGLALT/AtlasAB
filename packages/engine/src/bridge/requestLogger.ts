import type { EventBus } from "../events";
import { EventType } from "../events";
import type { RequestBlockedPayload, RequestAllowedPayload } from "../events";

export interface RequestLogEntry {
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

export interface RequestLogFilter {
  domain?: string;
  sourceDomain?: string;
  type?: string;
  blocked?: boolean;
  ruleListId?: string;
  search?: string;
}

export interface RequestLogger {
  initialize(): void;
  destroy(): void;
  getEntries(filter?: RequestLogFilter, limit?: number): RequestLogEntry[];
  getCount(): number;
  clear(): void;
  pause(): void;
  resume(): void;
  isPaused(): boolean;
  exportJson(): string;
  exportCsv(): string;
}

const DEFAULT_MAX_ENTRIES = 5000;

export function createRequestLogger(
  eventBus: EventBus,
  maxEntries: number = DEFAULT_MAX_ENTRIES,
): RequestLogger {
  const buffer: RequestLogEntry[] = [];
  let paused = false;
  let counter = 0;
  const capacity = maxEntries;
  const unsubs: (() => void)[] = [];

  function push(entry: RequestLogEntry): void {
    if (paused) return;
    buffer.unshift(entry);
    if (buffer.length > capacity) {
      buffer.length = capacity;
    }
  }

  function matchesFilter(entry: RequestLogEntry, filter: RequestLogFilter): boolean {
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
      const unsubBlocked = eventBus.on(EventType.RequestBlocked, (event) => {
        const payload = event.payload as RequestBlockedPayload;
        counter++;
        push({
          id: `rlog_${counter}_${payload.timestamp}`,
          timestamp: payload.timestamp,
          url: payload.url,
          domain: payload.domain,
          sourceDomain: payload.sourceDomain,
          type: payload.type,
          category: payload.category,
          blocked: true,
          ruleId: payload.ruleId,
          ruleListId: payload.ruleListId,
          duration: null,
        });
      });
      unsubs.push(unsubBlocked);

      const unsubAllowed = eventBus.on(EventType.RequestAllowed, (event) => {
        const payload = event.payload as RequestAllowedPayload;
        counter++;
        push({
          id: `rlog_${counter}_${payload.timestamp}`,
          timestamp: payload.timestamp,
          url: payload.url,
          domain: payload.domain,
          sourceDomain: payload.sourceDomain,
          type: payload.type,
          category: "other",
          blocked: false,
          ruleId: null,
          ruleListId: null,
          duration: null,
        });
      });
      unsubs.push(unsubAllowed);
    },

    destroy() {
      for (const unsub of unsubs) {
        unsub();
      }
      unsubs.length = 0;
      buffer.length = 0;
    },

    getEntries(filter?: RequestLogFilter, limit = 500): RequestLogEntry[] {
      if (!filter) {
        return buffer.slice(0, limit);
      }
      const results: RequestLogEntry[] = [];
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
