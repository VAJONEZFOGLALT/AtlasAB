import type { EventBus } from "../events";
import { EventType } from "../events";
import type { RequestDecision, ProtectionConfig } from "./decision";
import type { MatchResult } from "./decision";
import { classifyRequest } from "./classifier";
import type { RuleMatcher } from "../matcher/matcher";
import type { StorageService } from "@atlas/storage";
import type { BlockingCategory, TrackerType, RequestType } from "../events";

export interface ProtectionEngineDependencies {
  eventBus: EventBus;
  ruleMatcher: RuleMatcher;
  storage: StorageService;
}

export class ProtectionEngine {
  private readonly eventBus: EventBus;
  private readonly ruleMatcher: RuleMatcher;
  private readonly storage: StorageService;
  private config: ProtectionConfig = {
    mode: "full",
    enabledCategories: ["ad", "tracker", "social", "annoyance", "fingerprinting", "malware"],
    trustedDomains: [],
    customRules: [],
  };

  private currentSourceDomain: string | null = null;
  private requestCounter = 0;

  constructor(deps: ProtectionEngineDependencies) {
    this.eventBus = deps.eventBus;
    this.ruleMatcher = deps.ruleMatcher;
    this.storage = deps.storage;
  }

  async initialize(): Promise<void> {
    const settings = await this.storage.get("settings");
    if (settings) {
      this.config.trustedDomains = [];
    }

    this.eventBus.on(EventType.SettingsChanged, (event) => {
      const changes = event.payload.changes;
      if (typeof changes.blockingMode === "string") {
        this.config.mode = changes.blockingMode as ProtectionConfig["mode"];
      }
    });

    this.eventBus.on(EventType.ProtectionEnabled, () => {
      this.config.mode = "full";
    });

    this.eventBus.on(EventType.ProtectionDisabled, () => {
      this.config.mode = "paused";
    });

    this.eventBus.on(EventType.WebsiteLoaded, (event) => {
      this.currentSourceDomain = event.payload.domain;
    });

    this.eventBus.on(EventType.WebsiteUnloaded, () => {
      this.currentSourceDomain = null;
    });
  }

  async decide(
    url: string,
    type: RequestType,
    sourceDomain?: string,
  ): Promise<RequestDecision> {
    this.requestCounter++;
    const requestId = `req_${this.requestCounter}_${Date.now()}`;
    const srcDomain = sourceDomain ?? this.currentSourceDomain ?? "unknown";
    const domain = this.extractDomain(url);

    if (this.config.mode === "paused") {
      const decision: RequestDecision = {
        action: "allow",
        requestId,
        url,
        domain,
        type,
        sourceDomain: srcDomain,
        category: "other",
        ruleId: null,
        ruleListId: null,
        timestamp: Date.now(),
        reason: "Protection is paused",
      };
      this.eventBus.emit(EventType.RequestAllowed, {
        requestId: decision.requestId,
        url: decision.url,
        domain: decision.domain,
        type: decision.type,
        sourceDomain: decision.sourceDomain,
        reason: "paused",
        timestamp: decision.timestamp,
      });
      return decision;
    }

    if (this.isTrusted(srcDomain)) {
      const decision: RequestDecision = {
        action: "allow",
        requestId,
        url,
        domain,
        type,
        sourceDomain: srcDomain,
        category: "other",
        ruleId: null,
        ruleListId: null,
        timestamp: Date.now(),
        reason: "Source domain is trusted",
      };
      this.eventBus.emit(EventType.RequestAllowed, {
        requestId: decision.requestId,
        url: decision.url,
        domain: decision.domain,
        type: decision.type,
        sourceDomain: decision.sourceDomain,
        reason: "trusted",
        timestamp: decision.timestamp,
      });
      return decision;
    }

    const match: MatchResult = await this.ruleMatcher.match(
      url,
      type,
      srcDomain,
    );

    if (match.matched && this.isCategoryEnabled(match.category)) {
      const decision: RequestDecision = {
        action: "block",
        requestId,
        url,
        domain,
        type,
        sourceDomain: srcDomain,
        category: match.category,
        ruleId: match.ruleId,
        ruleListId: match.ruleListId,
        timestamp: Date.now(),
        reason: `Matched rule ${match.ruleId}`,
      };

      this.eventBus.emit(EventType.RequestBlocked, {
        requestId: decision.requestId,
        url: decision.url,
        domain: decision.domain,
        type: decision.type,
        sourceDomain: decision.sourceDomain,
        ruleId: decision.ruleId,
        ruleListId: decision.ruleListId,
        category: decision.category,
        timestamp: decision.timestamp,
      });

      const classification = classifyRequest(url, type);
      this.emitClassificationEvent(decision, classification);

      this.eventBus.emit(EventType.RuleMatched, {
        ruleId: match.ruleId!,
        ruleListId: match.ruleListId!,
        url,
        category: match.category,
        tabId: -1,
        timestamp: Date.now(),
      });

      return decision;
    }

    const decision: RequestDecision = {
      action: "allow",
      requestId,
      url,
      domain,
      type,
      sourceDomain: srcDomain,
      category: "other",
      ruleId: null,
      ruleListId: null,
      timestamp: Date.now(),
      reason: match.matched
        ? "Category not enabled"
        : "No matching rule found",
    };
    this.eventBus.emit(EventType.RequestAllowed, {
      requestId: decision.requestId,
      url: decision.url,
      domain: decision.domain,
      type: decision.type,
      sourceDomain: decision.sourceDomain,
      reason: "not_matched",
      timestamp: decision.timestamp,
    });
    return decision;
  }

  private emitClassificationEvent(
    decision: RequestDecision,
    classification: { category: BlockingCategory; trackerType?: string },
  ): void {
    const basePayload = {
      requestId: decision.requestId,
      url: decision.url,
      domain: decision.domain,
      sourceDomain: decision.sourceDomain,
      ruleId: decision.ruleId ?? "",
      timestamp: decision.timestamp,
    };

    switch (classification.category) {
      case "ad":
        this.eventBus.emit(EventType.AdBlocked, basePayload);
        break;
      case "tracker":
        this.eventBus.emit(EventType.TrackerBlocked, {
          ...basePayload,
          trackerType: classification.trackerType as TrackerType ?? "unknown",
        });
        break;
      case "social":
        this.eventBus.emit(EventType.SocialBlocked, basePayload);
        break;
      case "annoyance":
        this.eventBus.emit(EventType.AnnoyanceBlocked, {
          ...basePayload,
          annoyanceType: "other",
        });
        break;
      case "fingerprinting":
        this.eventBus.emit(EventType.FingerprintBlocked, {
          ...basePayload,
          technique: "other",
        });
        break;
    }
  }

  setConfig(config: Partial<ProtectionConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): ProtectionConfig {
    return { ...this.config };
  }

  private isTrusted(domain: string): boolean {
    return this.config.trustedDomains.some(
      (d) => domain === d || domain.endsWith(`.${d}`),
    );
  }

  private isCategoryEnabled(category: BlockingCategory): boolean {
    if (this.config.mode === "selective") {
      return this.config.enabledCategories.includes(category);
    }
    return this.config.mode === "full";
  }

  private extractDomain(url: string): string {
    try {
      const parsed = new URL(url);
      return parsed.hostname;
    } catch {
      return "";
    }
  }
}


