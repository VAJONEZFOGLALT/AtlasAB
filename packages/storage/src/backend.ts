export interface StorageBackend {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
  getMultiple<T extends string[]>(
    keys: T,
  ): Promise<{ [P in T[number]]?: unknown }>;
}
