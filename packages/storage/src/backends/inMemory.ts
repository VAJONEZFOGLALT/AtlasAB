import type { StorageBackend } from "../backend";

export class InMemoryBackend implements StorageBackend {
  private readonly store = new Map<string, unknown>();

  async get<T>(key: string): Promise<T | null> {
    return (this.store.get(key) as T) ?? null;
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.store.set(key, value);
  }

  async remove(key: string): Promise<void> {
    this.store.delete(key);
  }

  async clear(): Promise<void> {
    this.store.clear();
  }

  async getMultiple<T extends string[]>(
    keys: T,
  ): Promise<{ [P in T[number]]?: unknown }> {
    const result: Record<string, unknown> = {};
    for (const key of keys) {
      const value = this.store.get(key);
      if (value !== undefined) result[key] = value;
    }
    return result as { [P in T[number]]?: unknown };
  }
}
