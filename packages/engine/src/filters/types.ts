export interface FilterListSource {
  id: string;
  name: string;
  description: string;
  url: string;
  category: FilterListCategory;
  enabled: boolean;
  updateIntervalHours: number;
}

export type FilterListCategory =
  | "ads"
  | "privacy"
  | "social"
  | "annoyances"
  | "security"
  | "custom";

export interface FilterListMetadata {
  id: string;
  name: string;
  url: string;
  version: string | null;
  ruleCount: number;
  networkRuleCount: number;
  cosmeticRuleCount: number;
  exceptionCount: number;
  downloadTimestamp: number | null;
  checksum: string | null;
  parseTimeMs: number;
  error: string | null;
}

export interface FilterListState {
  metadata: FilterListMetadata;
  source: FilterListSource;
  rawContent: string | null;
  compiledNetworkRules: CompiledNetworkRule[];
  compiledCosmeticRules: CompiledCosmeticRule[];
  lastApplied: number | null;
}

export interface CompiledNetworkRule {
  id: string;
  pattern: string;
  domain: string | null;
  sourceListId: string;
  isException: boolean;
  options: RuleOptions;
}

export interface CompiledCosmeticRule {
  id: string;
  selector: string;
  domain: string | null;
  action: "hide" | "remove" | "exception";
  sourceListId: string;
}

export interface ScriptletRule {
  id: string;
  domain: string | null;
  scriptletName: string;
  args: string[];
  sourceListId: string;
}

export interface RuleOptions {
  domains?: string[];
  excludedDomains?: string[];
  requestDomains?: string[];
  resourceTypes?: string[];
  excludedResourceTypes?: string[];
  thirdParty?: boolean | null;
  matchCase?: boolean;
  important?: boolean;
  redirect?: string;
  redirectRule?: string;
  removeparam?: string[];
  csp?: string;
  denyallow?: string[];
  methods?: string[];
}

export interface ParseResult {
  networkRules: CompiledNetworkRule[];
  cosmeticRules: CompiledCosmeticRule[];
  scriptletRules: ScriptletRule[];
  stats: ParseStats;
}

export interface ParseStats {
  totalLines: number;
  comments: number;
  emptyLines: number;
  networkRules: number;
  cosmeticRules: number;
  scriptletRules: number;
  exceptions: number;
  unsupported: number;
  invalid: number;
  skipped: number;
}

export interface FilterListDownloadResult {
  success: boolean;
  content: string | null;
  etag: string | null;
  checksum: string | null;
  statusCode: number;
  error: string | null;
}
