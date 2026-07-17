import type {
  BlockingCategory,
  RequestType,
  TrackerType,
} from "../events";

export interface ClassifierResult {
  category: BlockingCategory;
  trackerType?: TrackerType;
  confidence: number;
}

const TRACKER_DOMAINS: ReadonlySet<string> = new Set([
  "google-analytics.com",
  "googletagmanager.com",
  "facebook.net",
  "facebook.com",
  "doubleclick.net",
  "scorecardresearch.com",
  "quantserve.com",
  "criteo.com",
  "criteo.net",
  "taboola.com",
  "outbrain.com",
  "hotjar.com",
  "mouseflow.com",
  "fullstory.com",
  "amplitude.com",
  "mixpanel.com",
  "segment.io",
  "segment.com",
  "optimizely.com",
  "crazyegg.com",
  "luckyorange.com",
  "clarity.ms",
  "bing.com",
  "adsrvr.org",
  "adnxs.com",
  "rubiconproject.com",
  "openx.net",
  "pubmatic.com",
  "casalemedia.com",
  "agkn.com",
  "moatads.com",
  "adsafeprotected.com",
  "amazon-adsystem.com",
  "sovrn.com",
  "indexww.com",
  "appnexus.com",
  "contextweb.com",
  "rlcdn.com",
  "exelator.com",
  "bluekai.com",
  "demdex.net",
  "krxd.net",
  "sharethis.com",
  "addthis.com",
  "disqus.com",
]);

const AD_DOMAINS: ReadonlySet<string> = new Set([
  "adserver.com",
  "adsrvr.org",
  "adnxs.com",
  "ad.doubleclick.net",
  "googleadservices.com",
  "googlesyndication.com",
  "adservice.google.com",
  "pagead2.googlesyndication.com",
  "adzerk.net",
  "exponential.com",
  "tribalfusion.com",
  "turn.com",
  "revjet.com",
  "propellerads.com",
  "popads.net",
  "adsterra.com",
  "trafficfactory.biz",
  "clickadu.com",
  "mgid.com",
]);

const SOCIAL_DOMAINS: ReadonlySet<string> = new Set([
  "connect.facebook.net",
  "platform.twitter.com",
  "platform.linkedin.com",
  "platform.instagram.com",
  "platform.pinterest.com",
  "platform.tiktok.com",
  "platform.youtube.com",
  "staticxx.facebook.com",
  "twitter.com",
  "pinterest.com",
  "linkedin.com",
  "tumblr.com",
  "reddit.com",
  "redditstatic.com",
  "sb.scorecardresearch.com",
]);

const CONFIDENCE_AD_MATCH = 0.95;
const CONFIDENCE_SOCIAL_MATCH = 0.9;
const CONFIDENCE_TRACKER_MATCH = 0.85;
const CONFIDENCE_SCRIPT_GUESS = 0.3;
const CONFIDENCE_NONE = 0;

function extractDomain(url: string): string {
  try {
    const parsed = new URL(url);
    let hostname = parsed.hostname;
    if (hostname.startsWith("www.")) {
      hostname = hostname.slice(4);
    }
    return hostname;
  } catch {
    return "";
  }
}

function domainMatches(domain: string, set: ReadonlySet<string>): boolean {
  if (set.has(domain)) return true;
  const parts = domain.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const sub = parts.slice(i).join(".");
    if (set.has(sub)) return true;
  }
  return false;
}

export function classifyRequest(
  url: string,
  type: RequestType,
): ClassifierResult {
  const domain = extractDomain(url);

  if (domainMatches(domain, TRACKER_DOMAINS)) {
    let trackerType: TrackerType = "advertising";
    if (
      domain.includes("analytics") ||
      domain.includes("amplitude") ||
      domain.includes("mixpanel") ||
      domain.includes("hotjar")
    ) {
      trackerType = "analytics";
    } else if (
      domain.includes("social") ||
      domain.includes("facebook") ||
      domain.includes("twitter")
    ) {
      trackerType = "social_media";
    }

    if (domainMatches(domain, AD_DOMAINS)) {
      return { category: "ad", trackerType, confidence: CONFIDENCE_AD_MATCH };
    }
    if (domainMatches(domain, SOCIAL_DOMAINS)) {
      return { category: "social", trackerType, confidence: CONFIDENCE_SOCIAL_MATCH };
    }
    return { category: "tracker", trackerType, confidence: CONFIDENCE_TRACKER_MATCH };
  }

  if (domainMatches(domain, AD_DOMAINS)) {
    return { category: "ad", confidence: CONFIDENCE_SOCIAL_MATCH };
  }

  if (domainMatches(domain, SOCIAL_DOMAINS)) {
    return { category: "social", confidence: CONFIDENCE_SOCIAL_MATCH };
  }

  if (type === "script" || type === "xmlhttprequest" || type === "beacon") {
    return { category: "tracker", trackerType: "unknown", confidence: CONFIDENCE_SCRIPT_GUESS };
  }

  return { category: "other", confidence: CONFIDENCE_NONE };
}
