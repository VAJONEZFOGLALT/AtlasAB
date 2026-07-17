import type { EventBus, RequestBlockedPayload } from "../events";
import { EventType } from "../events";
import type { ActivityEntry } from "@atlas/core";

export interface ActivityCollector {
  initialize(): void;
  getRecentActivity(limit?: number): ActivityEntry[];
  clear(): void;
}

const MAX_ACTIVITY = 200;

export function createActivityCollector(
  eventBus: EventBus,
): ActivityCollector {
  const activity: ActivityEntry[] = [];
  let counter = 0;

  return {
    initialize() {
      eventBus.on(EventType.RequestBlocked, (event) => {
        const payload = event.payload as RequestBlockedPayload;
        counter++;
        activity.unshift({
          id: `act_${counter}_${payload.timestamp}`,
          url: payload.url,
          domain: payload.domain,
          type: payload.type,
          category: payload.category,
          timestamp: payload.timestamp,
          sourceDomain: payload.sourceDomain,
        });

        if (activity.length > MAX_ACTIVITY) {
          activity.length = MAX_ACTIVITY;
        }
      });
    },

    getRecentActivity(limit = 50) {
      return activity.slice(0, limit);
    },

    clear() {
      activity.length = 0;
    },
  };
}
