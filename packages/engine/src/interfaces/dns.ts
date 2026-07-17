export interface DNSQuery {
  domain: string;
  type: "A" | "AAAA" | "CNAME" | "MX" | "TXT" | "NS" | "other";
}

export interface DNSFilterResult {
  action: "allow" | "block" | "redirect";
  redirectIp?: string;
  reason: string;
}

export interface DNSProtection {
  initialize(): Promise<void>;
  filterQuery(query: DNSQuery): Promise<DNSFilterResult>;
  addBlockedDomain(domain: string): void;
  removeBlockedDomain(domain: string): void;
  getBlockedDomains(): string[];
}
