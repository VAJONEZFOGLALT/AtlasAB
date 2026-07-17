export interface MessageBus {
  send<T extends string, P>(type: T, payload: P): void;
  on<T extends string, P>(type: T, handler: (payload: P) => void): () => void;
}

export function createMessageBus(): MessageBus {
  const listeners = new Map<string, Set<(payload: unknown) => void>>();

  return {
    send(type, payload) {
      const handlers = listeners.get(type);
      if (!handlers) return;
      for (const handler of handlers) {
        handler(payload);
      }
    },

    on(type, handler) {
      if (!listeners.has(type)) {
        listeners.set(type, new Set());
      }
      const handlers = listeners.get(type)!;
      handlers.add(handler as (payload: unknown) => void);

      return () => {
        handlers.delete(handler as (payload: unknown) => void);
      };
    },
  };
}
