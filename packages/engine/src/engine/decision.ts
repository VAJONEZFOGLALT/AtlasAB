import type { RequestType, BlockingCategory } from "../events";

export interface RequestDecision {
  action: "block" | "allow";
  requestId: string;
  url: string;
  domain: string;
  type: RequestType;
  sourceDomain: string;
  category: BlockingCategory;
  ruleId: string | null;
  ruleListId: string | null;
  timestamp: number;
  reason: string;
}

export interface MatchResult {
  matched: boolean;
  ruleId: string | null;
  ruleListId: string | null;
  category: BlockingCategory;
}

export interface ProtectionConfig {
  mode: "paused" | "selective" | "full";
  enabledCategories: BlockingCategory[];
  trustedDomains: string[];
  customRules: string[];
}
