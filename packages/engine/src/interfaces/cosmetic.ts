export interface CosmeticRule {
  id: string;
  selector: string;
  domain: string;
  type: "hide" | "remove" | "inject";
  stylesheet?: string;
  script?: string;
}

export interface CosmeticFilteringEngine {
  initialize(): Promise<void>;
  getRulesForDomain(domain: string): CosmeticRule[];
  applyRules(domain: string, rules: CosmeticRule[]): Promise<void>;
  clearCache(): void;
}
