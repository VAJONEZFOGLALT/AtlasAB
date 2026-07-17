export const EXTENSION_NAME = "Atlas" as const;
export const EXTENSION_ID = "atlas-browser-privacy" as const;

export const STORAGE_KEYS = {
  SETTINGS: "atlas:settings",
  FILTER_LISTS: "atlas:filterLists",
  STATS: "atlas:stats",
  CUSTOM_RULES: "atlas:customRules",
  THEME: "atlas:theme",
  DISABLED_DOMAINS: "atlas:disabledDomains",
  CUSTOM_COSMETIC_RULES: "atlas:customCosmeticRules",
} as const;

export const DEFAULT_SETTINGS = {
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
} as const;

export const DEFAULT_THEME = {
  mode: "system" as const,
  accentColor: "#6366f1",
  reducedMotion: false,
} as const;

export const UPDATE_ALARM_NAME = "atlas:updateFilters" as const;
export const STATS_RESET_ALARM_NAME = "atlas:resetStats" as const;

export const ANIMATION_DURATIONS = {
  fast: 150,
  normal: 200,
  slow: 300,
} as const;
