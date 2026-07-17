export interface CookieConsentRule {
  domain: string;
  selector: string;
  action: "accept" | "reject" | "customize";
  buttonSelectors: string[];
}

export interface CookieBannerBlocker {
  initialize(): Promise<void>;
  getRuleForDomain(domain: string): CookieConsentRule | null;
  blockBanner(domain: string): Promise<boolean>;
  getBlockedCount(): number;
}
