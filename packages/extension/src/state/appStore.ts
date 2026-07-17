import { create } from "zustand";
import type {
  ExtensionState,
  BlockingStats,
  FilterList,
  ExtensionSettings,
  ThemeSettings,
  ActivityEntry,
} from "@atlas/core";
import type { FilterListState } from "@atlas/engine";
import { BlockingMode, ThemeMode } from "@atlas/core";
import type { StorageService } from "@atlas/storage";

export interface AppState {
  extension: ExtensionState;
  settings: ExtensionSettings;
  stats: BlockingStats;
  filterLists: FilterList[];
  theme: ThemeSettings;
  activity: ActivityEntry[];
  disabledDomains: string[];
  isInitialized: boolean;
  isHydrating: boolean;

  initialize: (storage: StorageService) => Promise<void>;
  setEnabled: (enabled: boolean) => void;
  setBlockingMode: (mode: BlockingMode) => void;
  updateSettings: (
    storage: StorageService,
    partial: Partial<ExtensionSettings>,
  ) => Promise<void>;
  updateTheme: (
    storage: StorageService,
    partial: Partial<ThemeSettings>,
  ) => Promise<void>;
  setFilterListEnabled: (
    storage: StorageService,
    id: string,
    enabled: boolean,
  ) => Promise<void>;
  setDomainDisabled: (
    storage: StorageService,
    domain: string,
    disabled: boolean,
  ) => Promise<void>;
  updateFromRelay: (data: {
    stats: BlockingStats;
    activity: ActivityEntry[];
  }) => void;
  resetStats: (storage: StorageService) => Promise<void>;
}

export const useAppStore = create<AppState>()((set, get) => ({
  extension: {
    themeMode: ThemeMode.System,
    blockingMode: BlockingMode.Full,
    isEnabled: true,
    version: "0.1.0",
  },
  settings: {
    showStatsBadge: true,
    autoUpdateFilters: true,
    updateIntervalHours: 24,
    allowCosmeticFiltering: true,
    fingerprintingCanvas: true,
    fingerprintingWebGL: true,
    fingerprintingAudio: true,
    fingerprintingFont: true,
    fingerprintingWebRTC: false,
    logLevel: 1,
  },
  stats: {
    totalBlocked: 0,
    todayBlocked: 0,
    requestsByType: {},
    requestsByDomain: {},
    lastReset: Date.now(),
  },
  filterLists: [],
  theme: {
    mode: ThemeMode.System,
    accentColor: "#6366f1",
    reducedMotion: false,
  },
  activity: [],
  disabledDomains: [],
  isInitialized: false,
  isHydrating: false,

  initialize: async (storage) => {
    set({ isHydrating: true });
    try {
      await storage.migrate();
      const all = await storage.getAll();

      const rawLists = all.filterLists as unknown as Array<{ source: FilterListState["source"] }>;
      const mappedLists: FilterList[] = rawLists
        .filter((item) => item?.source)
        .map((item) => ({
          id: item.source.id,
          name: item.source.name,
          description: item.source.description,
          url: item.source.url,
          enabled: item.source.enabled,
          category: item.source.category,
          lastUpdated: null,
        }));

      set({
        extension: {
          ...get().extension,
          themeMode: all.theme.mode,
        },
        settings: all.settings,
        stats: all.stats,
        filterLists: mappedLists,
        theme: all.theme,
        disabledDomains: all.disabledDomains ?? [],
        isInitialized: true,
        isHydrating: false,
      });
    } catch (error) {
      console.error("Failed to initialize app store:", error);
      set({ isInitialized: true, isHydrating: false });
    }
  },

  setEnabled: (enabled) => {
    set((state) => ({
      extension: { ...state.extension, isEnabled: enabled },
    }));
  },

  setBlockingMode: (mode) => {
    set((state) => ({
      extension: { ...state.extension, blockingMode: mode },
    }));
  },

  updateSettings: async (storage, partial) => {
    const current = get().settings;
    const updated = { ...current, ...partial };
    set({ settings: updated });
    await storage.set("settings", updated);
  },

  updateTheme: async (storage, partial) => {
    const current = get().theme;
    const updated = { ...current, ...partial };
    set({ theme: updated });
    await storage.set("theme", updated);
  },

  setFilterListEnabled: async (storage, id, enabled) => {
    set((state) => ({
      filterLists: state.filterLists.map((list) =>
        list.id === id ? { ...list, enabled } : list,
      ),
    }));
    await storage.set("filterLists", get().filterLists);
  },

  setDomainDisabled: async (storage, domain, disabled) => {
    const current = get().disabledDomains;
    let updated: string[];
    if (disabled) {
      if (!current.includes(domain)) {
        updated = [...current, domain];
      } else {
        updated = current;
      }
    } else {
      updated = current.filter((d) => d !== domain);
    }
    set({ disabledDomains: updated });
    await storage.set("disabledDomains", updated);
  },

  updateFromRelay: (data) => {
    set({ stats: data.stats, activity: data.activity });
  },

  resetStats: async (storage) => {
    const empty: BlockingStats = {
      totalBlocked: 0,
      todayBlocked: 0,
      requestsByType: {},
      requestsByDomain: {},
      lastReset: Date.now(),
    };
    set({ stats: empty });
    await storage.set("stats", empty);
  },
}));
