import type { StorageBackend } from "./backend";
import type {
  StorageSchema,
  StorageKey,
  StorageValue,
} from "@atlas/core";
import { STORAGE_KEYS, DEFAULT_SETTINGS, DEFAULT_THEME } from "@atlas/core";

const KEY_MAP: Record<StorageKey, string> = {
  settings: STORAGE_KEYS.SETTINGS,
  filterLists: STORAGE_KEYS.FILTER_LISTS,
  stats: STORAGE_KEYS.STATS,
  customRules: STORAGE_KEYS.CUSTOM_RULES,
  theme: STORAGE_KEYS.THEME,
  disabledDomains: STORAGE_KEYS.DISABLED_DOMAINS,
  customCosmeticRules: STORAGE_KEYS.CUSTOM_COSMETIC_RULES,
};

export class StorageService {
  constructor(private readonly backend: StorageBackend) {}

  private storageKey<K extends StorageKey>(key: K): string {
    return KEY_MAP[key];
  }

  async get<K extends StorageKey>(key: K): Promise<StorageValue<K> | null> {
    const sk = this.storageKey(key);
    const result = await this.backend.get<StorageValue<K>>(sk);
    if (result !== null) return result;
    const defaults = this.getDefaults();
    if (key in defaults) {
      return defaults[key] as StorageValue<K>;
    }
    return null;
  }

  async set<K extends StorageKey>(
    key: K,
    value: StorageValue<K>,
  ): Promise<void> {
    return this.backend.set(this.storageKey(key), value);
  }

  async remove(key: StorageKey): Promise<void> {
    return this.backend.remove(this.storageKey(key));
  }

  async getAll(): Promise<StorageSchema> {
    const keys = Object.values(STORAGE_KEYS);
    const data = (await this.backend.getMultiple(keys)) as Record<
      string,
      unknown
    >;
    return {
      settings: (data[STORAGE_KEYS.SETTINGS] ?? DEFAULT_SETTINGS) as StorageSchema["settings"],
      filterLists: (data[STORAGE_KEYS.FILTER_LISTS] ?? []) as StorageSchema["filterLists"],
      stats: (data[STORAGE_KEYS.STATS] ?? {
        totalBlocked: 0,
        todayBlocked: 0,
        requestsByType: {},
        requestsByDomain: {},
        lastReset: Date.now(),
      }) as StorageSchema["stats"],
      customRules: (data[STORAGE_KEYS.CUSTOM_RULES] ?? []) as StorageSchema["customRules"],
      theme: (data[STORAGE_KEYS.THEME] ?? DEFAULT_THEME) as StorageSchema["theme"],
      disabledDomains: (data[STORAGE_KEYS.DISABLED_DOMAINS] ?? []) as StorageSchema["disabledDomains"],
      customCosmeticRules: (data[STORAGE_KEYS.CUSTOM_COSMETIC_RULES] ?? []) as StorageSchema["customCosmeticRules"],
    };
  }

  async clear(): Promise<void> {
    return this.backend.clear();
  }

  async migrate(): Promise<void> {
    for (const key of Object.keys(KEY_MAP) as StorageKey[]) {
      const sk = this.storageKey(key);
      const existing = await this.backend.get(sk);
      if (existing === null) {
        const defaults = this.getDefaults();
        if (key in defaults) {
          await this.backend.set(sk, defaults[key]);
        }
      }
    }
  }

  private getDefaults(): Partial<StorageSchema> {
    return {
      settings: DEFAULT_SETTINGS as StorageSchema["settings"],
      theme: DEFAULT_THEME as StorageSchema["theme"],
      filterLists: [] as StorageSchema["filterLists"],
      customRules: [] as StorageSchema["customRules"],
      disabledDomains: [] as StorageSchema["disabledDomains"],
      customCosmeticRules: [] as StorageSchema["customCosmeticRules"],
      stats: {
        totalBlocked: 0,
        todayBlocked: 0,
        requestsByType: {},
        requestsByDomain: {},
        lastReset: Date.now(),
      } as StorageSchema["stats"],
    };
  }
}
