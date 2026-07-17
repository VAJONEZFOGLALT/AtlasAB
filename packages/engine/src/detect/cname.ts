import { isKnownCNAMETracker, type CNAMETrackerPattern } from "./cname-trackers";

interface ChromeDNSResolveInfo {
  resultCode: number;
  address?: string[];
  canonicalName?: string;
}

interface ChromeDNS {
  resolve(hostname: string, callback: (info: ChromeDNSResolveInfo) => void): void;
}

export interface CNAMEResult {
  domain: string;
  canonicalName: string;
  isTracked: boolean;
  tracker?: CNAMETrackerPattern;
  timestamp: number;
}

export interface CNAMECheckOptions {
  onDetected?: (result: CNAMEResult) => void;
}

export interface CNAMEChecker {
  resolve(domain: string): Promise<CNAMEResult | null>;
  getCacheSize(): number;
  clearCache(): void;
}

const CACHE_TTL_MS = 3_600_000;
const RESOLVE_TIMEOUT_MS = 3_000;

function getChromeDNS(): ChromeDNS | null {
  if (typeof chrome === "undefined") return null;
  const maybeDNS = (chrome as Record<string, unknown>).dns;
  if (!maybeDNS || typeof (maybeDNS as ChromeDNS).resolve !== "function") return null;
  return maybeDNS as ChromeDNS;
}

export function createCNAMEChecker(options: CNAMECheckOptions = {}): CNAMEChecker {
  const cache = new Map<string, CNAMEResult>();

  function getCached(domain: string): CNAMEResult | undefined {
    const cached = cache.get(domain);
    if (!cached) return undefined;
    if (Date.now() - cached.timestamp > CACHE_TTL_MS) {
      cache.delete(domain);
      return undefined;
    }
    return cached;
  }

  async function resolve(domain: string): Promise<CNAMEResult | null> {
    const cached = getCached(domain);
    if (cached) return cached;

    try {
      const dnsResult = await resolveWithTimeout(domain);

      if (!dnsResult) {
        const miss: CNAMEResult = {
          domain,
          canonicalName: "",
          isTracked: false,
          timestamp: Date.now(),
        };
        cache.set(domain, miss);
        return miss;
      }

      const tracker = isKnownCNAMETracker(dnsResult.canonicalName);
      const result: CNAMEResult = {
        domain,
        canonicalName: dnsResult.canonicalName,
        isTracked: !!tracker,
        tracker: tracker ?? undefined,
        timestamp: Date.now(),
      };

      cache.set(domain, result);

      if (result.isTracked && options.onDetected) {
        options.onDetected(result);
      }

      return result;
    } catch {
      const miss: CNAMEResult = {
        domain,
        canonicalName: "",
        isTracked: false,
        timestamp: Date.now(),
      };
      cache.set(domain, miss);
      return null;
    }
  }

  return {
    resolve,
    getCacheSize: () => cache.size,
    clearCache: () => cache.clear(),
  };
}

interface DNSResolveResult {
  canonicalName: string;
  address: string;
}

async function resolveWithTimeout(domain: string): Promise<DNSResolveResult | null> {
  const chromeDNS = getChromeDNS();
  if (!chromeDNS) return null;

  const result = await withTimeout(
    new Promise<ChromeDNSResolveInfo>((resolve) => {
      chromeDNS.resolve(domain, resolve);
    }),
    RESOLVE_TIMEOUT_MS,
  );

  if (!result || result.resultCode !== 0) {
    return null;
  }

  const addresses = result.address ?? [];
  const canonicalName = result.canonicalName ?? "";

  return {
    canonicalName: canonicalName || (addresses.length > 0 ? addresses[0]! : ""),
    address: addresses.length > 0 ? addresses[0]! : "",
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((_, reject) =>
      setTimeout(() => reject(new Error("DNS resolve timeout")), ms),
    ),
  ]);
}
