import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import type { BenchmarkReport } from "./runner";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function generateJSONReport(report: BenchmarkReport, outputPath: string): void {
  fs.writeFileSync(outputPath, JSON.stringify(report, null, 2));
  console.log(`\n📄 JSON report written to ${outputPath}`);
}

export function generateHTMLReport(report: BenchmarkReport, outputPath: string): void {
  const rows = report.results.map((r) => {
    const status = r.success ? "✅" : "❌";
    const blockedTop = r.topBlocked.slice(0, 5).join(", ");
    const errorCount = r.consoleErrors.length;

    return `
    <tr class="${r.success ? "" : "fail"}">
      <td>${status} ${r.label}</td>
      <td class="num">${r.loadTimeMs}ms</td>
      <td class="num ${r.blockedRequests > 0 ? "good" : "warn"}">${r.blockedRequests}</td>
      <td class="num">${r.totalRequests}</td>
      <td class="num ${r.failedRequests > 0 ? "warn" : ""}">${r.failedRequests}</td>
      <td class="num ${errorCount > 0 ? "warn" : ""}">${errorCount}</td>
      <td class="domain-list">${blockedTop || "—"}</td>
      <td>${r.error ? r.error.slice(0, 80) : "—"}</td>
    </tr>`;
  }).join("\n");

  const domainRows = report.summary.topBlockedDomainsOverall
    .map((d, i) => `
    <tr>
      <td class="num">${i + 1}</td>
      <td>${d.domain}</td>
      <td class="num">${d.count}</td>
      <td class="num">${(d.count / Math.max(report.summary.totalBlockedRequests, 1) * 100).toFixed(1)}%</td>
    </tr>`).join("\n");

  const regressions = report.regressionFailures.length > 0
    ? `<div class="regression-block">
        <h2>⚠ Regression Failures</h2>
        <p>The following sites show a >5% change in blocked requests:</p>
        <ul>
          ${report.regressionFailures.map((r) => `<li>${r.site}: ${r.previousValue} → ${r.currentValue} (threshold: ${(r.threshold * 100).toFixed(0)}%)</li>`).join("\n")}
        </ul>
       </div>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Atlas Alpha Benchmark</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #0e0e10; color: #fafafa; padding: 2rem; }
  h1 { font-size: 1.75rem; font-weight: 700; margin-bottom: 0.5rem; color: #6366f1; }
  h2 { font-size: 1.25rem; font-weight: 600; margin: 2rem 0 1rem; color: #a1a1aa; }
  .subtitle { color: #71717a; font-size: 0.875rem; margin-bottom: 2rem; }
  .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
  .stat-card { background: #161618; border: 1px solid #27272a; border-radius: 12px; padding: 1rem; }
  .stat-card .value { font-size: 1.75rem; font-weight: 700; color: #fafafa; }
  .stat-card .label { font-size: 0.75rem; color: #71717a; text-transform: uppercase; letter-spacing: 0.05em; margin-top: 0.25rem; }
  .stat-card.accent { border-color: #6366f1; }
  .stat-card.accent .value { color: #818cf8; }
  .stat-card.warn { border-color: #f59e0b; }
  .stat-card.warn .value { color: #f59e0b; }
  table { width: 100%; border-collapse: collapse; background: #161618; border: 1px solid #27272a; border-radius: 12px; overflow: hidden; }
  th { text-align: left; padding: 0.75rem 1rem; font-size: 0.75rem; color: #71717a; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #27272a; }
  td { padding: 0.75rem 1rem; font-size: 0.8125rem; border-bottom: 1px solid #1e1e20; }
  tr:last-child td { border-bottom: none; }
  tr.fail td { color: #ef4444; }
  .num { font-family: 'SF Mono', 'Fira Code', monospace; text-align: right; }
  .good { color: #22c55e; }
  .warn { color: #f59e0b; }
  .domain-list { max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .regression-block { background: #1e1e20; border: 1px solid #ef4444; border-radius: 12px; padding: 1rem; margin-bottom: 2rem; }
  .regression-block h2 { color: #ef4444; margin-top: 0; }
  .regression-block li { color: #f87171; margin: 0.5rem 0; }
  .screenshot-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1rem; margin-top: 1rem; }
  .screenshot-card { background: #161618; border: 1px solid #27272a; border-radius: 12px; overflow: hidden; }
  .screenshot-card img { width: 100%; display: block; }
  .screenshot-card .screenshot-label { padding: 0.5rem 1rem; font-size: 0.8125rem; color: #a1a1aa; }
</style>
</head>
<body>
  <h1>Atlas Alpha Benchmark</h1>
  <p class="subtitle">${report.timestamp} · Atlas v${report.atlasVersion} · ${report.config.sites.length} sites</p>

  ${regressions}

  <div class="summary-grid">
    <div class="stat-card accent">
      <div class="value">${report.summary.totalBlockedRequests}</div>
      <div class="label">Total Blocked</div>
    </div>
    <div class="stat-card">
      <div class="value">${report.summary.averageBlockedPerSite}</div>
      <div class="label">Avg Blocked/Site</div>
    </div>
    <div class="stat-card">
      <div class="value">${report.summary.averageLoadTimeMs}ms</div>
      <div class="label">Avg Load Time</div>
    </div>
    <div class="stat-card ${report.summary.failedSites > 0 ? 'warn' : ''}">
      <div class="value">${report.summary.successfulSites}/${report.summary.totalSites}</div>
      <div class="label">Sites Loaded</div>
    </div>
    <div class="stat-card">
      <div class="value">${report.summary.totalFailedRequests}</div>
      <div class="label">Failed Requests</div>
    </div>
  </div>

  ${report.summary.sitesWithZeroBlocks.length > 0 ? `
  <div style="background: #1e1e20; border: 1px solid #f59e0b; border-radius: 12px; padding: 1rem; margin-bottom: 2rem;">
    <h2 style="color: #f59e0b; margin-top: 0;">⚠ Sites With Zero Blocked Requests</h2>
    <p>${report.summary.sitesWithZeroBlocks.join(", ")}</p>
  </div>` : ""}

  ${report.summary.sitesWithErrors.length > 0 ? `
  <div style="background: #1e1e20; border: 1px solid #ef4444; border-radius: 12px; padding: 1rem; margin-bottom: 2rem;">
    <h2 style="color: #ef4444; margin-top: 0;">❌ Failed Sites</h2>
    <p>${report.summary.sitesWithErrors.join(", ")}</p>
  </div>` : ""}

  <h2>Site Results</h2>
  <table>
    <thead>
      <tr>
        <th>Site</th>
        <th class="num">Load</th>
        <th class="num">Blocked</th>
        <th class="num">Total Req</th>
        <th class="num">Failed</th>
        <th class="num">Console Err</th>
        <th>Top Blocked</th>
        <th>Error</th>
      </tr>
    </thead>
    <tbody>
      ${rows}
    </tbody>
  </table>

  <h2>Top Blocked Domains (All Sites)</h2>
  <table>
    <thead>
      <tr><th>#</th><th>Domain</th><th class="num">Count</th><th class="num">% of Total</th></tr>
    </thead>
    <tbody>${domainRows}</tbody>
  </table>

  <h2>Screenshots</h2>
  <div class="screenshot-grid">
    ${report.results.map((r) => {
      if (!r.screenshotPath) return "";
      const relPath = path.relative(path.dirname(outputPath), r.screenshotPath);
      return `<div class="screenshot-card">
        <img src="${relPath}" alt="${r.label}" loading="lazy" />
        <div class="screenshot-label">${r.label} · ${r.loadTimeMs}ms · ${r.blockedRequests} blocked</div>
      </div>`;
    }).filter(Boolean).join("\n")}
  </div>
</body>
</html>`;

  fs.writeFileSync(outputPath, html);
  console.log(`📄 HTML report written to ${outputPath}`);
}
