import type { ThemeMode, BlockingMode } from "./enums";

export interface ExtensionState {
  themeMode: ThemeMode;
  blockingMode: BlockingMode;
  isEnabled: boolean;
  version: string;
}

export interface FilterList {
  id: string;
  name: string;
  description: string;
  url: string;
  enabled: boolean;
  category: FilterListCategory;
  lastUpdated: number | null;
}

export type FilterListCategory =
  | "ads"
  | "privacy"
  | "social"
  | "annoyances"
  | "security"
  | "custom";

export interface BlockingStats {
  totalBlocked: number;
  todayBlocked: number;
  requestsByType: Record<string, number>;
  requestsByDomain: Record<string, number>;
  lastReset: number;
}

export interface ExtensionSettings {
  showStatsBadge: boolean;
  autoUpdateFilters: boolean;
  updateIntervalHours: number;
  allowCosmeticFiltering: boolean;
  fingerprintingCanvas: boolean;
  fingerprintingWebGL: boolean;
  fingerprintingAudio: boolean;
  fingerprintingFont: boolean;
  fingerprintingWebRTC: boolean;
  logLevel: number;
}

export interface ThemeSettings {
  mode: ThemeMode;
  accentColor: string;
  reducedMotion: boolean;
}

export interface StorageSchema {
  settings: ExtensionSettings;
  filterLists: FilterList[];
  stats: BlockingStats;
  customRules: string[];
  theme: ThemeSettings;
  disabledDomains: string[];
  customCosmeticRules: string[];
}

export type StorageKey = keyof StorageSchema;

export type StorageValue<K extends StorageKey> = StorageSchema[K];

export interface Message<T extends string = string, P = unknown> {
  type: T;
  payload: P;
  source: "atlas";
  timestamp: number;
}

export type EmptyObject = Record<string, never>;

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type ReadinessState =
  | "starting"
  | "downloading"
  | "parsing"
  | "optimizing"
  | "installing"
  | "ready"
  | "error";

export interface ReadinessInfo {
  state: ReadinessState;
  progress: number;
  phaseTimes: {
    storage: number;
    download: number;
    parse: number;
    optimize: number;
    dnrInstall: number;
    totalStartup: number;
  };
  listsTotal: number;
  listsCompleted: number;
  errors: string[];
}

export interface ActivityEntry {
  id: string;
  url: string;
  domain: string;
  type: string;
  category: string;
  timestamp: number;
  sourceDomain: string;
}
