export { EventType, createEventBus } from "./events";
export type {
  EventBus,
  AtlasEvent,
  EventHandler,
  UnsubscribeFn,
  AtlasEventPayload,
  RequestBlockedPayload,
  RequestAllowedPayload,
  AdBlockedPayload,
  TrackerBlockedPayload,
  SocialBlockedPayload,
  AnnoyanceBlockedPayload,
  FingerprintBlockedPayload,
  RuleMatchedPayload,
  ProtectionEnabledPayload,
  ProtectionDisabledPayload,
  ProtectionModeChangedPayload,
  SettingsChangedPayload,
  WebsiteLoadedPayload,
  WebsiteUnloadedPayload,
  StatsResetPayload,
  DailyStatsRolloverPayload,
  RequestType,
  BlockingCategory,
  TrackerType,
  AnnoyanceType,
  FingerprintingTechnique,
} from "./events";

export { ProtectionEngine } from "./engine";
export type { ProtectionEngineDependencies, RequestDecision, ProtectionConfig, MatchResult } from "./engine";
export { classifyRequest } from "./engine";

export { createRuleMatcher } from "./matcher";
export type { RuleMatcher, CompiledRule } from "./matcher";

export { createStatsCollector, createActivityCollector, createLogCollector } from "./collectors";
export type { StatsCollector, ActivityCollector, ActivityEntry, LogCollector, LogEntry, LogFilter } from "./collectors";

export { createExtensionBridge, createDNRRequestSource, createRequestLogger } from "./bridge";
export type { ExtensionBridge, DNRRequestSource, RequestLogger, RequestLogEntry, RequestLogFilter } from "./bridge";
export { compileRules, createDNRSession } from "./dnr/ruleCompiler";
export type { DNRRule, DNRRuleSet } from "./dnr/ruleCompiler";

export {
  createCosmeticFilteringEngine,
  parseCosmeticFilter,
  buildHideStyleSheet,
  buildRemoveStyleSheet,
  createDOMPatcher,
  createCosmeticContentBridge,
  readRulesFromBackground,
  builtinScriptlets,
  getScriptletDefinition,
  generateScriptletCode,
  enterPickerMode,
  exitPickerMode,
  generateSelector,
  saveCustomCosmeticRule,
  applyCustomCosmeticRule,
  loadCustomCosmeticRules,
  loadAndApplyCustomCosmeticRules,
} from "./cosmetic";
export type {
  CosmeticFilteringEngine,
  CosmeticFilteringEngineConfig,
  CosmeticFilterRule,
  CosmeticRuleAction,
  DOMPatcher,
  CosmeticContentBridge,
  ScriptletDefinition,
} from "./cosmetic";

export {
  createFilterListManager,
  parseFilterList,
  createHttpDownloader,
  compileNetworkRuleToDNR,
  compileNetworkRulesToDNR,
  compileCosmeticRulesForDomain,
  DEFAULT_FILTER_SOURCES,
  scoreRule,
  scoreAndSortRules,
  getPriorityDistribution,
  createStaticProvider,
  createDataDrivenProvider,
  createHybridProvider,
  optimizeRules,
  createScoringContext,
  extractDomainFromPattern,
} from "./filters";
export type {
  FilterListManager,
  FilterListSource,
  FilterListState,
  FilterListMetadata,
  FilterListCategory,
  CompiledNetworkRule,
  CompiledCosmeticRule,
  ScriptletRule,
  ParseResult,
  ParseStats,
  NetworkRulesForDNR,
  CosmeticRulesForPage,
  FilterListDownloader,
  RuleScore,
  ScoredRuleSet,
  ScoreProvider,
  ScoringContext,
  OptimizerConfig,
  OptimizerStrategy,
} from "./filters";

export { createStoryGenerator, groupIntoSessions, buildStory } from "./story";
export type {
  StoryGenerator,
  Story,
  StorySession,
  StoryStats,
  StoryParagraph,
  StoryInput,
  StoryPeriod,
} from "./story";

export type {
  CosmeticRule,
  CookieConsentRule,
  CookieBannerBlocker,
  FingerprintingProtection,
  DNSQuery,
  DNSFilterResult,
  DNSProtection,
} from "./interfaces";

export {
  createCNAMEChecker,
  KNOWN_CNAME_TRACKERS,
  isKnownCNAMETracker,
  compileCNAMETrackerDNRRules,
  createFingerprintingProtection,
  generateFingerprintingScripts,
} from "./detect";
export type {
  CNAMEChecker,
  CNAMEResult,
  CNAMECheckOptions,
  CNAMETrackerPattern,
  FingerprintingConfig,
} from "./detect";
