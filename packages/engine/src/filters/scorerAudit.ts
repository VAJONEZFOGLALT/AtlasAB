/* eslint-disable no-console */
import { parseFilterList } from "./parser";
import { createHttpDownloader } from "./downloader";
import { compileNetworkRulesToDNR } from "./compiler";
import { scoreAndSortRules, scoreRule } from "./scorer";

const GUARANTEED = [
  "doubleclick.net",
  "googlesyndication.com",
  "googleadservices.com",
  "google-analytics.com",
  "googletagmanager.com",
  "facebook.net",
  "connect.facebook.net",
  "amazon-adsystem.com",
  "taboola.com",
  "outbrain.com",
  "scorecardresearch.com",
];

const MAX_DNR = 30_000;

async function audit(url: string, label: string) {
  console.log(`\n${"=".repeat(70)}`);
  console.log(`  ${label}`);
  console.log(`${"=".repeat(70)}`);

  const downloader = createHttpDownloader();
  const dl = await downloader.download(url);
  if (!dl.success || !dl.content) {
    console.log("  Download failed");
    return;
  }

  const parseStart = performance.now();
  const parseResult = parseFilterList(dl.content, label);
  const parseTime = performance.now() - parseStart;

  const networkRules = parseResult.networkRules.filter((r) => !r.isException);
  console.log(`\n  Parsed: ${parseResult.stats.totalLines} lines in ${parseTime.toFixed(0)}ms`);
  console.log(`  Network rules: ${parseResult.stats.networkRules}`);
  console.log(`  After removing exceptions: ${networkRules.length}`);

  const scored = scoreAndSortRules(networkRules);
  console.log(`\n  PRIORITY DISTRIBUTION:`);
  console.log(`    Tier 0 (score >= 1000): ${scored.tier0}`);
  console.log(`    Tier 1 (score 500-999): ${scored.tier1}`);
  console.log(`    Tier 2 (score 200-499): ${scored.tier2}`);
  console.log(`    Tier 3 (score 0-199):   ${scored.tier3}`);
  console.log(`    Negative (score < 0):   ${scored.negative}`);

  const first30k = networkRules.slice(0, MAX_DNR);
  const smart30k = scored.scored.slice(0, MAX_DNR).map((s) => s.rule);

  const first30kDNR = compileNetworkRulesToDNR(first30k);
  const smart30kDNR = compileNetworkRulesToDNR(smart30k);

  console.log(`\n  DNR COMPILATION:`);
  console.log(`    First-30K strategy: ${first30kDNR.count} DNR rules`);
  console.log(`    Smart-30K strategy: ${smart30kDNR.count} DNR rules`);

  function getDomainCounts(rules: typeof networkRules): Map<string, number> {
    const counts = new Map<string, number>();
    for (const r of rules) {
      const s = scoreRule(r);
      if (s.extractedDomain) {
        const d = s.extractedDomain.toLowerCase();
        counts.set(d, (counts.get(d) ?? 0) + 1);
      }
    }
    return counts;
  }

  function countDomainCoverage(
    domains: string[],
    rules: typeof networkRules,
  ): { covered: string[]; missing: string[]; totalRules: number } {
    const covered: string[] = [];
    const missing: string[] = [];

    for (const domain of domains) {
      const matchingRules = rules.filter((r) => {
        const s = scoreRule(r);
        return s.extractedDomain?.toLowerCase() === domain.toLowerCase();
      });
      if (matchingRules.length > 0) {
        covered.push(domain);
      } else {
        missing.push(domain);
      }
    }

    return { covered, missing, totalRules: rules.length };
  }

  const firstCoverage = countDomainCoverage(GUARANTEED, first30k);
  const smartCoverage = countDomainCoverage(GUARANTEED, smart30k);

  console.log(`\n  GUARANTEED DOMAIN COVERAGE (first-30K):`);
  console.log(`    Covered: ${firstCoverage.covered.join(", ")}`);
  if (firstCoverage.missing.length > 0) {
    console.log(`    MISSING: ${firstCoverage.missing.join(", ")}`);
  }

  console.log(`\n  GUARANTEED DOMAIN COVERAGE (smart-30K):`);
  console.log(`    Covered: ${smartCoverage.covered.join(", ")}`);
  if (smartCoverage.missing.length > 0) {
    console.log(`    MISSING: ${smartCoverage.missing.join(", ")}`);
  }

  const firstDomains = getDomainCounts(first30k);
  const smartDomains = getDomainCounts(smart30k);

  const uniqueFirst = new Set(firstDomains.keys());
  const uniqueSmart = new Set(smartDomains.keys());
  const onlyInFirst = [...uniqueFirst].filter((d) => !uniqueSmart.has(d));
  const onlyInSmart = [...uniqueSmart].filter((d) => !uniqueFirst.has(d));

  console.log(`\n  DOMAIN COMPARISON:`);
  console.log(`    Unique domains in first-30K: ${firstDomains.size}`);
  console.log(`    Unique domains in smart-30K: ${smartDomains.size}`);
  console.log(`    Domains lost by switching:   ${onlyInFirst.length}`);
  console.log(`    Domains gained by switching: ${onlyInSmart.length}`);

  if (onlyInFirst.length > 0) {
    console.log(`\n  TOP 10 DOMAINS LOST:`);
    const sorted = onlyInFirst
      .map((d) => ({ domain: d, count: firstDomains.get(d)! }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    for (const d of sorted) {
      console.log(`    ${d.domain} (${d.count} rules)`);
    }
  }

  if (onlyInSmart.length > 0) {
    console.log(`\n  TOP 10 DOMAINS GAINED:`);
    const sorted = onlyInSmart
      .map((d) => ({ domain: d, count: smartDomains.get(d)! }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    for (const d of sorted) {
      console.log(`    ${d.domain} (${d.count} rules)`);
    }
  }

  console.log(`\n  TOP 50 HIGHEST-PRIORITY DOMAINS:`);
  const top50 = scored.scored
    .filter((s) => s.extractedDomain)
    .filter((s, i, arr) => arr.findIndex((x) => x.extractedDomain === s.extractedDomain) === i)
    .slice(0, 50);
  for (const s of top50) {
    const scoreLabel =
      s.score >= 1000 ? "TIER0" : s.score >= 500 ? "TIER1" : s.score >= 200 ? "TIER2" : s.score >= 0 ? "TIER3" : "NEG";
    console.log(`    [${scoreLabel}] ${s.extractedDomain} (score: ${s.score})`);
  }

  const topPattern = scored.scored.slice(0, 5);
  console.log(`\n  TOP 5 RULES WITH SCORING REASONS:`);
  for (const s of topPattern) {
    console.log(`    Pattern: ${s.rule.pattern}`);
    console.log(`    Score: ${s.score}`);
    for (const r of s.reasons) {
      console.log(`      - ${r}`);
    }
    console.log("");
  }
}

async function main() {
  const lists = [
    { url: "https://easylist.to/easylist/easylist.txt", label: "EasyList" },
    { url: "https://easylist.to/easylist/easyprivacy.txt", label: "EasyPrivacy" },
  ];

  for (const list of lists) {
    console.log(`\nDownloading ${list.label}...`);
    await audit(list.url, list.label);
  }

  console.log(`\n${"=".repeat(70)}`);
  console.log("  SUMMARY");
  console.log(`${"=".repeat(70)}`);
  console.log(`\n  Total DNR slot budget: ${MAX_DNR}`);
  console.log(`  Guaranteed domains: ${GUARANTEED.length}`);
  console.log(`\n  The smart-30K strategy ensures Tier 0/1 domains`);
  console.log(`  (DoubleClick, Google, Facebook, Amazon Ads, etc.)`);
  console.log(`  are always prioritized over generic rules.`);
  console.log(`\n  First-30K strategy picks rules in download order.`);
  console.log(`  Since EasyList is downloaded before EasyPrivacy,`);
  console.log(`  EasyList fills all 30K slots and EasyPrivacy's`);
  console.log(`  rules are entirely dropped. Smart-30K interleaves`);
  console.log(`  both lists by priority.`);
  console.log(``);
}

main().catch(console.error);
