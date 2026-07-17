export const EventType = {
  // Request lifecycle
  RequestBlocked: "request:blocked",
  RequestAllowed: "request:allowed",

  // Classification
  AdBlocked: "ad:blocked",
  TrackerBlocked: "tracker:blocked",
  SocialBlocked: "social:blocked",
  AnnoyanceBlocked: "annoyance:blocked",
  FingerprintBlocked: "fingerprint:blocked",

  // Rule matching
  RuleMatched: "rule:matched",
  RuleListUpdated: "ruleList:updated",

  // Protection state
  ProtectionEnabled: "protection:enabled",
  ProtectionDisabled: "protection:disabled",
  ProtectionModeChanged: "protection:modeChanged",

  // Settings
  SettingsChanged: "settings:changed",

  // Page lifecycle
  WebsiteLoaded: "website:loaded",
  WebsiteUnloaded: "website:unloaded",

  // Cosmetic (future)
  CosmeticRuleApplied: "cosmetic:applied",

  // Stats
  StatsReset: "stats:reset",
  DailyStatsRollover: "stats:dailyRollover",
} as const;

export type EventType = (typeof EventType)[keyof typeof EventType];

export interface RequestBlockedPayload {
  requestId: string;
  url: string;
  domain: string;
  type: RequestType;
  sourceDomain: string;
  ruleId: string | null;
  ruleListId: string | null;
  category: BlockingCategory;
  timestamp: number;
}

export interface RequestAllowedPayload {
  requestId: string;
  url: string;
  domain: string;
  type: RequestType;
  sourceDomain: string;
  reason: "not_matched" | "trusted" | "paused";
  timestamp: number;
}

export interface AdBlockedPayload {
  requestId: string;
  url: string;
  domain: string;
  sourceDomain: string;
  ruleId: string;
  timestamp: number;
}

export interface TrackerBlockedPayload {
  requestId: string;
  url: string;
  domain: string;
  sourceDomain: string;
  trackerType: TrackerType;
  ruleId: string;
  timestamp: number;
}

export interface SocialBlockedPayload {
  requestId: string;
  url: string;
  domain: string;
  sourceDomain: string;
  ruleId: string;
  timestamp: number;
}

export interface AnnoyanceBlockedPayload {
  requestId: string;
  url: string;
  domain: string;
  sourceDomain: string;
  annoyanceType: AnnoyanceType;
  ruleId: string;
  timestamp: number;
}

export interface FingerprintBlockedPayload {
  requestId: string;
  url: string;
  domain: string;
  sourceDomain: string;
  technique: FingerprintingTechnique;
  ruleId: string;
  timestamp: number;
}

export interface RuleMatchedPayload {
  ruleId: string;
  ruleListId: string;
  url: string;
  category: BlockingCategory;
  tabId: number;
  timestamp: number;
}

export interface RuleListUpdatedPayload {
  listId: string;
  listName: string;
  rulesAdded: number;
  rulesRemoved: number;
  timestamp: number;
}

export interface ProtectionEnabledPayload {
  timestamp: number;
}

export interface ProtectionDisabledPayload {
  timestamp: number;
}

export interface ProtectionModeChangedPayload {
  previousMode: string;
  newMode: string;
  timestamp: number;
}

export interface SettingsChangedPayload {
  changes: Record<string, unknown>;
  timestamp: number;
}

export interface WebsiteLoadedPayload {
  url: string;
  domain: string;
  timestamp: number;
}

export interface WebsiteUnloadedPayload {
  url: string;
  domain: string;
  timestamp: number;
}

export interface CosmeticRuleAppliedPayload {
  url: string;
  domain: string;
  selector: string;
  ruleId: string;
  timestamp: number;
}

export interface StatsResetPayload {
  previousStats: {
    totalBlocked: number;
    todayBlocked: number;
  };
  timestamp: number;
}

export interface DailyStatsRolloverPayload {
  previousDay: {
    date: string;
    total: number;
  };
  timestamp: number;
}

export type AtlasEventPayload = {
  [EventType.RequestBlocked]: RequestBlockedPayload;
  [EventType.RequestAllowed]: RequestAllowedPayload;
  [EventType.AdBlocked]: AdBlockedPayload;
  [EventType.TrackerBlocked]: TrackerBlockedPayload;
  [EventType.SocialBlocked]: SocialBlockedPayload;
  [EventType.AnnoyanceBlocked]: AnnoyanceBlockedPayload;
  [EventType.FingerprintBlocked]: FingerprintBlockedPayload;
  [EventType.RuleMatched]: RuleMatchedPayload;
  [EventType.RuleListUpdated]: RuleListUpdatedPayload;
  [EventType.ProtectionEnabled]: ProtectionEnabledPayload;
  [EventType.ProtectionDisabled]: ProtectionDisabledPayload;
  [EventType.ProtectionModeChanged]: ProtectionModeChangedPayload;
  [EventType.SettingsChanged]: SettingsChangedPayload;
  [EventType.WebsiteLoaded]: WebsiteLoadedPayload;
  [EventType.WebsiteUnloaded]: WebsiteUnloadedPayload;
  [EventType.CosmeticRuleApplied]: CosmeticRuleAppliedPayload;
  [EventType.StatsReset]: StatsResetPayload;
  [EventType.DailyStatsRollover]: DailyStatsRolloverPayload;
};

export type RequestType =
  | "script"
  | "image"
  | "stylesheet"
  | "font"
  | "media"
  | "websocket"
  | "xmlhttprequest"
  | "sub_frame"
  | "main_frame"
  | "ping"
  | "beacon"
  | "other";

export type BlockingCategory =
  | "ad"
  | "tracker"
  | "social"
  | "annoyance"
  | "fingerprinting"
  | "malware"
  | "other";

export type TrackerType =
  | "analytics"
  | "advertising"
  | "social_media"
  | "beacon"
  | "session_replay"
  | "heatmap"
  | "fingerprinting"
  | "unknown";

export type AnnoyanceType =
  | "cookie_notice"
  | "newsletter_popup"
  | "overlay"
  | "notification_request"
  | "mobile_sticky"
  | "other";

export type FingerprintingTechnique =
  | "canvas"
  | "webgl"
  | "audio"
  | "font"
  | "webrtc"
  | "battery"
  | "screen"
  | "timezone"
  | "other";
