import type { StorageBackend } from "@atlas/storage";

export class ChromeStorageBackend implements StorageBackend {
  constructor(
    private readonly area: "local" | "sync" | "session" = "local",
  ) {}

  private get storage(): chrome.storage.StorageArea {
    return chrome.storage[this.area];
  }

  async get<T>(key: string): Promise<T | null> {
    const result = await this.storage.get(key);
    return (result[key] as T) ?? null;
  }

  async set<T>(key: string, value: T): Promise<void> {
    await this.storage.set({ [key]: value });
  }

  async remove(key: string): Promise<void> {
    await this.storage.remove(key);
  }

  async clear(): Promise<void> {
    await this.storage.clear();
  }

  async getMultiple<T extends string[]>(
    keys: T,
  ): Promise<{ [P in T[number]]?: unknown }> {
    const result = await this.storage.get(keys);
    return result as { [P in T[number]]?: unknown };
  }
}
