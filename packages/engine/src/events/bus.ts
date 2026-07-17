import type { EventType, AtlasEventPayload } from "./events";

export type AtlasEvent = {
  [K in EventType]: {
    type: K;
    payload: AtlasEventPayload[K];
    timestamp: number;
  };
}[EventType];

export type EventHandler<E extends EventType = EventType> = (
  event: AtlasEvent & { type: E },
) => void;

export type UnsubscribeFn = () => void;

export interface EventBus {
  emit<E extends EventType>(
    type: E,
    payload: AtlasEventPayload[E],
  ): void;
  on<E extends EventType>(
    type: E,
    handler: EventHandler<E>,
  ): UnsubscribeFn;
  once<E extends EventType>(
    type: E,
    handler: EventHandler<E>,
  ): UnsubscribeFn;
  off<E extends EventType>(
    type: E,
    handler: EventHandler<E>,
  ): void;
  clear(): void;
  listenerCount(type: EventType): number;
}

export function createEventBus(): EventBus {
  const handlers = new Map<EventType, Set<EventHandler>>();

  function getHandlers<E extends EventType>(
    type: E,
  ): Set<EventHandler<E>> {
    let set = handlers.get(type);
    if (!set) {
      set = new Set();
      handlers.set(type, set);
    }
    return set as Set<EventHandler<E>>;
  }

  return {
    emit(type, payload) {
      const set = handlers.get(type);
      if (!set) return;
      const event = { type, payload, timestamp: Date.now() } as AtlasEvent;
      for (const handler of set) {
        try {
          handler(event);
        } catch (error) {
          console.error(`[EventBus] Error in handler for ${type}:`, error);
        }
      }
    },

    on(type, handler) {
      getHandlers(type).add(handler as EventHandler);
      return () => {
        getHandlers(type).delete(handler as EventHandler);
      };
    },

    once(type, handler) {
      const wrapper: EventHandler = (event) => {
        handler(event as never);
        getHandlers(type).delete(wrapper);
      };
      getHandlers(type).add(wrapper);
      return () => {
        getHandlers(type).delete(wrapper);
      };
    },

    off(type, handler) {
      getHandlers(type).delete(handler as EventHandler);
    },

    clear() {
      handlers.clear();
    },

    listenerCount(type) {
      return handlers.get(type)?.size ?? 0;
    },
  };
}
