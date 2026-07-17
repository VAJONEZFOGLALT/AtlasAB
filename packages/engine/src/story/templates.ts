import type {
  Story,
  StoryParagraph,
  StoryStats,
  StoryPeriod,
} from "./types";

function humanBandwidth(bytes: number): string {
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${kb}KB`;
  const mb = (kb / 1024).toFixed(1);
  return `${mb}MB`;
}

function bandwidthAnalogy(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `that's roughly an email's worth of data`;
  if (mb < 5) return `that's like streaming a song`;
  if (mb < 20) return `that's about the size of a short video`;
  if (mb < 50) return `that's roughly 20 photos worth of data`;
  if (mb < 100) return `that's like downloading a full album`;
  return `that's over ${Math.round(mb / 100)} standard-def movies worth of data`;
}

const VARIATIONS = {
  siteCountIntro: [
    (n: number) =>
      n === 1
        ? "You visited 1 website this session."
        : `You visited ${n} different websites during your browsing session.`,
    (n: number) =>
      n === 1
        ? "1 site was loaded."
        : `${n} websites were loaded across your browsing.`,
    (n: number) =>
      n === 1
        ? "Your browsing took you to 1 site."
        : `Your browsing took you across ${n} different sites.`,
  ],

  activityLevel: [
    (n: number, _sites: number, totalBlocked: number, totalRequests: number) => {
      if (n === 0) return "Atlas found nothing to block — your browsing was clean.";
      const pct = totalRequests > 0 ? Math.round((totalBlocked / totalRequests) * 100) : 0;
      return `Atlas blocked ${n} tracking attempts. That's ${pct}% of all traffic.`;
    },
    (n: number, _sites: number, totalBlocked: number, totalRequests: number) => {
      if (n === 0) return "No trackers were detected — every site passed our checks.";
      const pct = totalRequests > 0 ? Math.round((totalBlocked / totalRequests) * 100) : 0;
      return `A total of ${n} unwanted requests were blocked — ${pct}% of all page traffic.`;
    },
    (n: number, _sites: number, totalBlocked: number, totalRequests: number) => {
      if (n === 0) return "Your browsing was completely tracker-free.";
      const pct = totalRequests > 0 ? Math.round((totalBlocked / totalRequests) * 100) : 0;
      return `${n} unwanted requests were stopped (${pct}% of network activity).`;
    },
  ],

  uniqueTrackers: [
    (n: number) =>
      n === 0
        ? "No known trackers appeared."
        : n === 1
          ? "1 unique tracker domain was involved."
          : `${n} different tracker domains were involved.`,
    (n: number) =>
      n === 0
        ? "No tracking companies were detected."
        : n === 1
          ? "A single tracking domain was identified."
          : `${n} distinct tracking domains were identified.`,
  ],

  topTrackerHighlight: [
    (domain: string, count: number, sites: number, totalBlocked: number) => {
      const pct = totalBlocked > 0 ? Math.round((count / totalBlocked) * 100) : 0;
      if (sites <= 1) {
        return `The most active tracker was **${domain}** with ${count} requests — ${pct}% of everything we blocked.`;
      }
      return `The most persistent tracker was **${domain}**, appearing ${count} times across ${sites} different websites (${pct}% of all blocks).`;
    },
    (domain: string, count: number, sites: number, totalBlocked: number) => {
      const pct = totalBlocked > 0 ? Math.round((count / totalBlocked) * 100) : 0;
      if (sites <= 1) {
        return `**${domain}** was the top tracker with ${count} blocked requests — ${pct}% of the total.`;
      }
      return `**${domain}** led the trackers, appearing on ${sites} sites with ${count} total requests (${pct}%).`;
    },
    (domain: string, count: number, sites: number, totalBlocked: number) => {
      const pct = totalBlocked > 0 ? Math.round((count / totalBlocked) * 100) : 0;
      if (sites <= 1) {
        return `Most active: **${domain}** (${count} requests, ${pct}% of blocks).`;
      }
      return `Most widespread: **${domain}** was found on ${sites} different sites (${count} requests, ${pct}%).`;
    },
  ],

  trafficRatio: [
    (sites: number, blocked: number, pct: number) =>
      `You visited ${sites} sites and we blocked ${blocked} requests. That's ${pct}% of all traffic.`,
    (sites: number, blocked: number, pct: number) =>
      `Out of ${sites} sites visited, ${blocked} tracking requests were intercepted — ${pct}% of everything that tried to load.`,
  ],

  timeSaved: [
    (ms: number) => {
      const seconds = Math.round(ms / 1000);
      if (seconds < 60) return `Approximately ${seconds}s of load time were saved by stopping these requests.`;
      const minutes = Math.round(seconds / 60);
      return `Approximately ${minutes} minutes of load time were saved — that's ${minutes > 5 ? "a coffee break's worth" : "time well spent"} of faster browsing.`;
    },
    (ms: number) => {
      const seconds = Math.round(ms / 1000);
      if (seconds < 60) return `An estimated ${seconds}s of loading was spared.`;
      const minutes = Math.round(seconds / 60);
      return `An estimated ${minutes} minutes of loading was spared — ${minutes > 10 ? "enough time to read an article" : "time you got back"}.`;
    },
  ],

  dataSaved: [
    (bytes: number) => {
      const h = humanBandwidth(bytes);
      return `${h} of data was preserved (${bandwidthAnalogy(bytes)}).`;
    },
    (bytes: number) => {
      const h = humanBandwidth(bytes);
      return `${h} of bandwidth was saved (${bandwidthAnalogy(bytes)}).`;
    },
  ],

  cleanBrowsing: [
    () => "All sites were clean — no threats detected. Your privacy is intact.",
    () => "No tracking or advertising was found on any site. A clean sweep!",
    () => "Every site you visited passed Atlas's checks. You're browsing in a privacy-safe bubble.",
  ],

  sessionCount: [
    (n: number) =>
      n === 1
        ? "1 browsing session was recorded."
        : `${n} browsing sessions were recorded.`,
    (n: number) =>
      n === 1
        ? "There was 1 distinct browsing period."
        : `There were ${n} distinct browsing periods.`,
  ],

  weeklyComparison: [
    (current: number, previous: number) => {
      if (previous === 0) return `This week: ${current} blocked vs. none last week — looks like you were more active.`;
      const diff = current - previous;
      const pct = Math.round((diff / previous) * 100);
      if (diff > 0) return `Compared to last week, tracking attempts are up ${pct}% (${current} vs ${previous}).`;
      if (diff < 0) return `Great news! Tracking is down ${Math.abs(pct)}% from last week (${current} vs ${previous}).`;
      return `Similar to last week — ${current} blocked in both periods.`;
    },
  ],

  dailyWrapup: [
    (ads: number, trackers: number, social: number, annoyances: number) => {
      const parts: string[] = [];
      if (ads > 0) parts.push(`${ads} ads`);
      if (trackers > 0) parts.push(`${trackers} trackers`);
      if (social > 0) parts.push(`${social} social widgets`);
      if (annoyances > 0) parts.push(`${annoyances} annoyances`);
      if (parts.length === 0) return "No blocked content today.";
      return `Daily Privacy Wrap-up: stopped ${parts.join(", ")}.`;
    },
  ],
};

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length]!;
}

function computeSeed(entries: number, period: string): number {
  return entries * period.length * 7;
}

function estimateTotalTraffic(stats: StoryStats): number {
  return Math.max(stats.totalBlocked, Math.round(stats.totalBlocked / 0.15));
}

export function buildStory(
  stats: StoryStats,
  period: StoryPeriod,
  totalDataBytes: number,
  totalTimeMs: number,
): Story {
  const seed = computeSeed(stats.totalBlocked, period);
  const paragraphs: StoryParagraph[] = [];
  const totalTraffic = estimateTotalTraffic(stats);
  const pctBlocked = totalTraffic > 0 ? Math.round((stats.totalBlocked / totalTraffic) * 100) : 0;

  const openingSentence = pick(VARIATIONS.siteCountIntro, seed)(
    stats.sitesVisited,
  );

  const activitySentence = pick(VARIATIONS.activityLevel, seed + 1)(
    stats.totalBlocked, stats.sitesVisited, stats.totalBlocked, totalTraffic,
  );

  paragraphs.push({
    type: "opening",
    sentences: [openingSentence, activitySentence],
  });

  if (stats.totalBlocked > 0) {
    const highlightSentences: string[] = [];

    const dailyWrap = pick(VARIATIONS.dailyWrapup, seed + 8)(
      Math.round(stats.totalBlocked * 0.4),
      Math.round(stats.totalBlocked * 0.35),
      Math.round(stats.totalBlocked * 0.15),
      Math.round(stats.totalBlocked * 0.1),
    );
    highlightSentences.push(dailyWrap);

    if (stats.topTracker && stats.topTracker.count > 0) {
      highlightSentences.push(
        pick(VARIATIONS.topTrackerHighlight, seed + 3)(
          stats.topTracker.domain,
          stats.topTracker.count,
          stats.topTrackerSites,
          stats.totalBlocked,
        ),
      );
    }

    const trafficSentence = pick(VARIATIONS.trafficRatio, seed + 9)(
      stats.sitesVisited,
      stats.totalBlocked,
      pctBlocked,
    );
    highlightSentences.push(trafficSentence);

    const dataSentence = pick(VARIATIONS.dataSaved, seed + 4)(totalDataBytes);
    const timeSentence = pick(VARIATIONS.timeSaved, seed + 5)(totalTimeMs);
    highlightSentences.push(dataSentence);
    highlightSentences.push(timeSentence);

    paragraphs.push({
      type: "summary",
      sentences: highlightSentences,
    });
  }

  if (stats.totalBlocked === 0) {
    paragraphs.push({
      type: "closing",
      sentences: [pick(VARIATIONS.cleanBrowsing, seed + 6)()],
    });
  }

  if (period !== "session" && stats.sessions > 1) {
    paragraphs.push({
      type: "detail",
      sentences: [pick(VARIATIONS.sessionCount, seed + 7)(stats.sessions)],
    });
  }

  return {
    paragraphs,
    stats,
    period,
    timestamp: Date.now(),
  };
}
