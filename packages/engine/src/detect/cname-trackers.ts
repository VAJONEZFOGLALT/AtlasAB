export interface CNAMETrackerPattern {
  domain: string;
  trackerType: string;
  description: string;
}

export const KNOWN_CNAME_TRACKERS: CNAMETrackerPattern[] = [
  { domain: "customeriomail.com", trackerType: "analytics", description: "Customer.io email tracking" },
  { domain: "hs-scripts.com", trackerType: "analytics", description: "HubSpot analytics" },
  { domain: "hs-analytics.net", trackerType: "analytics", description: "HubSpot analytics" },
  { domain: "hsadspixel.net", trackerType: "advertising", description: "HubSpot ads" },
  { domain: "hubspot.com", trackerType: "analytics", description: "HubSpot" },
  { domain: "sentry.io", trackerType: "analytics", description: "Sentry error tracking" },
  { domain: "nr-data.net", trackerType: "analytics", description: "New Relic browser monitoring" },
  { domain: "newrelic.com", trackerType: "analytics", description: "New Relic" },
  { domain: "google-analytics.com", trackerType: "analytics", description: "Google Analytics" },
  { domain: "googletagmanager.com", trackerType: "analytics", description: "Google Tag Manager" },
  { domain: "doubleclick.net", trackerType: "advertising", description: "Google DoubleClick" },
  { domain: "hotjar.com", trackerType: "analytics", description: "Hotjar heatmaps" },
  { domain: "hotjar.io", trackerType: "analytics", description: "Hotjar heatmaps" },
  { domain: "fullstory.com", trackerType: "analytics", description: "FullStory session replay" },
  { domain: "mouseflow.com", trackerType: "analytics", description: "Mouseflow session replay" },
  { domain: "luckyorange.com", trackerType: "analytics", description: "LuckyOrange session replay" },
  { domain: "crazyegg.com", trackerType: "analytics", description: "CrazyEgg heatmaps" },
  { domain: "clarity.ms", trackerType: "analytics", description: "Microsoft Clarity analytics" },
  { domain: "amplitude.com", trackerType: "analytics", description: "Amplitude product analytics" },
  { domain: "mixpanel.com", trackerType: "analytics", description: "Mixpanel product analytics" },
  { domain: "segment.io", trackerType: "analytics", description: "Segment CDP" },
  { domain: "segment.com", trackerType: "analytics", description: "Segment CDP" },
  { domain: "optimizely.com", trackerType: "analytics", description: "Optimizely A/B testing" },
  { domain: "scorecardresearch.com", trackerType: "analytics", description: "Scorecard Research beacon" },
  { domain: "quantserve.com", trackerType: "analytics", description: "Quantcast measurement" },
  { domain: "criteo.com", trackerType: "advertising", description: "Criteo retargeting" },
  { domain: "criteo.net", trackerType: "advertising", description: "Criteo retargeting" },
  { domain: "taboola.com", trackerType: "advertising", description: "Taboola native ads" },
  { domain: "outbrain.com", trackerType: "advertising", description: "Outbrain native ads" },
  { domain: "adsrvr.org", trackerType: "advertising", description: "The Trade Desk" },
  { domain: "adnxs.com", trackerType: "advertising", description: "AppNexus" },
  { domain: "rubiconproject.com", trackerType: "advertising", description: "Magnite RTB" },
  { domain: "openx.net", trackerType: "advertising", description: "OpenX ad exchange" },
  { domain: "pubmatic.com", trackerType: "advertising", description: "PubMatic" },
  { domain: "casalemedia.com", trackerType: "advertising", description: "Index Exchange" },
  { domain: "krxd.net", trackerType: "advertising", description: "Krux DMP" },
  { domain: "demdex.net", trackerType: "advertising", description: "Adobe Audience Manager" },
  { domain: "rlcdn.com", trackerType: "advertising", description: "LiveRamp" },
  { domain: "exelator.com", trackerType: "advertising", description: "Exelate / Nielsen" },
  { domain: "bluekai.com", trackerType: "advertising", description: "Oracle BlueKai DMP" },
  { domain: "adsafeprotected.com", trackerType: "advertising", description: "Integral Ad Science" },
  { domain: "moatads.com", trackerType: "advertising", description: "Moat / Oracle Analytics" },
  { domain: "agkn.com", trackerType: "advertising", description: "Neustar" },
];

export function isKnownCNAMETracker(domain: string): CNAMETrackerPattern | undefined {
  const parts = domain.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const sub = parts.slice(i).join(".");
    const match = KNOWN_CNAME_TRACKERS.find((t) => t.domain === sub);
    if (match) return match;
  }
  return undefined;
}

export function compileCNAMETrackerDNRRules(): { pattern: string; domain?: string }[] {
  const seen = new Set<string>();
  const rules: { pattern: string; domain?: string }[] = [];
  for (const tracker of KNOWN_CNAME_TRACKERS) {
    if (!seen.has(tracker.domain)) {
      seen.add(tracker.domain);
      rules.push({ pattern: `||${tracker.domain}^` });
    }
  }
  return rules;
}
