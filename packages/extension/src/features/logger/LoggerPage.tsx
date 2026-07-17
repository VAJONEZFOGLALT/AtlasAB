import { useEffect, useState, useRef, useCallback } from "react";
import { Text, Button, Divider, Badge } from "@atlas/ui";
import type { LogEntry, LogFilter } from "@atlas/engine";

const THROTTLE_MS = 300;
const PAGE_SIZE = 100;

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function extractDomain(url: string): string {
  try { return new URL(url).hostname; } catch { return url; }
}

function isThirdParty(entry: LogEntry): boolean {
  const reqDomain = extractDomain(entry.url);
  const srcDomain = entry.sourceDomain;
  if (!srcDomain || !reqDomain) return false;
  return reqDomain !== srcDomain && !reqDomain.endsWith(`.${srcDomain}`);
}

const RESOURCE_COLORS: Record<string, string> = {
  script: "bg-accent-muted text-accent",
  image: "bg-success-muted text-success",
  stylesheet: "bg-warning-muted text-warning",
  font: "bg-accent-muted text-accent",
  media: "bg-accent-muted text-accent",
  fetch: "bg-accent-muted text-accent",
  xmlhttprequest: "bg-accent-muted text-accent",
  sub_frame: "bg-danger-muted text-danger",
  main_frame: "bg-danger-muted text-danger",
  ping: "bg-warning-muted text-warning",
  beacon: "bg-warning-muted text-warning",
  other: "bg-surface-active text-text-secondary",
};

async function fetchLogEntries(
  filter: LogFilter,
  limit: number,
): Promise<{ entries: LogEntry[]; count: number }> {
  return new Promise<{ entries: LogEntry[]; count: number }>((resolve) => {
    try {
      chrome.runtime.sendMessage(
        { source: "atlas", type: "getLogEntries", filter, limit },
        (response: Record<string, unknown>) => {
          if (response?.entries) {
            resolve({ entries: response.entries as LogEntry[], count: response.count as number });
          } else {
            resolve({ entries: [], count: 0 });
          }
        },
      );
    } catch {
      resolve({ entries: [], count: 0 });
    }
  });
}

export function LoggerPage() {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState<LogEntry | null>(null);
  const [search, setSearch] = useState("");
  const [filterDomain, setFilterDomain] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterBlocked, setFilterBlocked] = useState<string>("all");
  const [filterSourceDomain, setFilterSourceDomain] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const buildFilter = useCallback((): LogFilter => {
    const f: LogFilter = {};
    if (filterDomain) f.domain = filterDomain;
    if (filterSourceDomain) f.sourceDomain = filterSourceDomain;
    if (filterType) f.type = filterType;
    if (filterBlocked === "blocked") f.blocked = true;
    else if (filterBlocked === "allowed") f.blocked = false;
    if (search) f.search = search;
    return f;
  }, [filterDomain, filterSourceDomain, filterType, filterBlocked, search]);

  const refresh = useCallback(async () => {
    if (paused) return;
    const result = await fetchLogEntries(buildFilter(), 1000);
    setEntries(result.entries);
    setTotalCount(result.count);
  }, [paused, buildFilter]);

  useEffect(() => {
    refresh();
    pollRef.current = setInterval(refresh, THROTTLE_MS);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [refresh]);

  const handleScroll = useCallback(() => {
    if (!containerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    if (scrollHeight - scrollTop - clientHeight < 200) {
      setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, entries.length));
    }
  }, [entries.length]);

  const handlePause = async () => {
    const newPaused = !paused;
    setPaused(newPaused);
    try {
      chrome.runtime.sendMessage({
        source: "atlas",
        type: newPaused ? "logPause" : "logResume",
      });
    } catch {
      // extension context may not be available
    }
  };

  const handleClear = async () => {
    try {
      chrome.runtime.sendMessage({ source: "atlas", type: "logClear" });
    } catch {
      // extension context may not be available
    }
    setEntries([]);
    setTotalCount(0);
  };

  const handleExport = async (format: "json" | "csv") => {
    try {
      chrome.runtime.sendMessage(
        { source: "atlas", type: "logExport", format },
        (response: Record<string, unknown>) => {
          if (response?.data) {
            const blob = new Blob([response.data as string], { type: "text/plain" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `atlas-log.${format}`;
            a.click();
            URL.revokeObjectURL(url);
          }
        },
      );
    } catch {
      // extension context may not be available
    }
  };

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filterDomain, filterType, filterBlocked, search, filterSourceDomain]);

  const visibleEntries = entries.slice(0, visibleCount);
  const blockedCount = entries.filter((e) => e.blocked).length;
  const uniqueDomains = new Set(entries.map((e) => e.domain)).size;

  return (
    <div className="h-full flex flex-col animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border">
        <div>
          <Text as="h2" size="xl" weight="bold">Request Logger</Text>
          <Text size="sm" color="tertiary" className="mt-0.5">
            {totalCount} entries · {blockedCount} blocked · {uniqueDomains} domains
          </Text>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-text-tertiary">
            <span className={`w-2 h-2 rounded-full ${paused ? "bg-warning" : "bg-success"}`} />
            {paused ? "Paused" : "Live"}
          </div>
          <Button variant="secondary" size="sm" onClick={handlePause}>
            {paused ? "Resume" : "Pause"}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleExport("json")}>
            JSON
          </Button>
          <Button variant="secondary" size="sm" onClick={() => handleExport("csv")}>
            CSV
          </Button>
          <Button variant="ghost" size="sm" onClick={handleClear}>
            Clear
          </Button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-2 px-6 py-2.5 border-b border-border bg-surface-alt">
        <input
          type="text"
          placeholder="Search domains, URLs..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 h-8 px-3 rounded-lg bg-surface border border-border text-sm text-text-primary placeholder-text-tertiary outline-none focus:border-accent transition-colors"
        />
        <input
          type="text"
          placeholder="Domain"
          value={filterDomain}
          onChange={(e) => setFilterDomain(e.target.value)}
          className="w-40 h-8 px-3 rounded-lg bg-surface border border-border text-sm text-text-primary placeholder-text-tertiary outline-none focus:border-accent transition-colors"
        />
        <input
          type="text"
          placeholder="Source site"
          value={filterSourceDomain}
          onChange={(e) => setFilterSourceDomain(e.target.value)}
          className="w-40 h-8 px-3 rounded-lg bg-surface border border-border text-sm text-text-primary placeholder-text-tertiary outline-none focus:border-accent transition-colors"
        />
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="w-32 h-8 px-2 rounded-lg bg-surface border border-border text-sm text-text-primary outline-none focus:border-accent transition-colors"
        >
          <option value="">All types</option>
          <option value="script">Script</option>
          <option value="image">Image</option>
          <option value="stylesheet">Stylesheet</option>
          <option value="font">Font</option>
          <option value="media">Media</option>
          <option value="fetch">Fetch</option>
          <option value="xmlhttprequest">XHR</option>
          <option value="sub_frame">Frame</option>
          <option value="ping">Ping</option>
          <option value="beacon">Beacon</option>
          <option value="other">Other</option>
        </select>
        <select
          value={filterBlocked}
          onChange={(e) => setFilterBlocked(e.target.value)}
          className="w-28 h-8 px-2 rounded-lg bg-surface border border-border text-sm text-text-primary outline-none focus:border-accent transition-colors"
        >
          <option value="all">All</option>
          <option value="blocked">Blocked</option>
          <option value="allowed">Allowed</option>
        </select>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Table */}
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto"
        >
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-surface z-10">
              <tr className="border-b border-border">
                <th className="text-left px-4 py-2 text-2xs font-medium text-text-tertiary uppercase tracking-wider w-20">Time</th>
                <th className="text-left px-4 py-2 text-2xs font-medium text-text-tertiary uppercase tracking-wider w-24">Status</th>
                <th className="text-left px-4 py-2 text-2xs font-medium text-text-tertiary uppercase tracking-wider w-24">Type</th>
                <th className="text-left px-4 py-2 text-2xs font-medium text-text-tertiary uppercase tracking-wider">Domain</th>
                <th className="text-left px-4 py-2 text-2xs font-medium text-text-tertiary uppercase tracking-wider w-40">Source</th>
                <th className="text-left px-4 py-2 text-2xs font-medium text-text-tertiary uppercase tracking-wider w-36">Rule</th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.map((entry) => (
                <tr
                  key={entry.id}
                  onClick={() => setSelected(selected?.id === entry.id ? null : entry)}
                  className={`border-b border-border cursor-pointer transition-colors duration-75 hover:bg-surface-hover ${
                    selected?.id === entry.id ? "bg-accent-muted" : ""
                  }`}
                >
                  <td className="px-4 py-2 text-xs text-text-tertiary font-mono tabular-nums">
                    {formatTime(entry.timestamp)}
                  </td>
                  <td className="px-4 py-2">
                    {entry.blocked ? (
                      <Badge variant="danger">Blocked</Badge>
                    ) : (
                      <Badge variant="default">Allowed</Badge>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <span className={`inline-flex px-1.5 py-0.5 rounded text-2xs font-medium ${RESOURCE_COLORS[entry.type] ?? "bg-surface-active text-text-secondary"}`}>
                      {entry.type}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-1.5">
                      <Text size="sm" weight="medium" className="font-mono">{entry.domain}</Text>
                      {isThirdParty(entry) && (
                        <span className="text-2xs text-text-tertiary">3p</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 text-xs text-text-tertiary truncate max-w-[200px]">
                    {entry.sourceDomain}
                  </td>
                  <td className="px-4 py-2 text-xs text-text-tertiary font-mono">
                    {entry.ruleId ?? "—"}
                  </td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-text-tertiary">
                    <Text size="sm" color="tertiary">
                      {totalCount === 0 ? "No requests recorded yet. Browse the web to populate the log." : "Filter matches nothing."}
                    </Text>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Detail drawer */}
        {selected && (
          <div className="w-96 border-l border-border bg-surface-alt overflow-y-auto flex-shrink-0">
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <Text weight="semibold" size="lg">Request Details</Text>
                <button
                  onClick={() => setSelected(null)}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-text-tertiary hover:text-text-primary hover:bg-surface-hover transition-colors"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <div className="space-y-3">
                <DetailField label="Decision" value={selected.blocked ? "Blocked" : "Allowed"} />
                <DetailField label="URL" value={selected.url} mono />
                <DetailField label="Domain" value={selected.domain} />
                <DetailField label="Source Site" value={selected.sourceDomain} />
                <DetailField label="Resource Type" value={selected.type} />
                <DetailField label="Category" value={selected.category} />
                <DetailField label="Third-party" value={isThirdParty(selected) ? "Yes" : "No"} />
                <DetailField label="Rule ID" value={selected.ruleId ?? "—"} mono />
                <DetailField label="Filter List" value={selected.ruleListId ?? "—"} />
                <DetailField label="Timestamp" value={new Date(selected.timestamp).toLocaleString()} />
                {selected.duration !== null && (
                  <DetailField label="Duration" value={`${selected.duration}ms`} />
                )}
              </div>

              <Divider className="my-4" />

              <div className="flex gap-2">
                <Text size="xs" color="tertiary" weight="medium">Decision explanation:</Text>
              </div>
              <div className="mt-1 p-3 rounded-lg bg-surface border border-border">
                <Text size="xs" color="secondary">
                  {selected.blocked
                    ? selected.ruleId
                      ? `Matched rule "${selected.ruleId}" from filter list "${selected.ruleListId ?? "unknown"}"`
                      : `Classified as "${selected.category}" by domain analysis`
                    : "Request was allowed (no matching rule or protection paused/off)"}
                </Text>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailField({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <Text size="2xs" color="tertiary" weight="medium" className="uppercase tracking-wider">{label}</Text>
      <Text size="sm" className={`mt-0.5 break-all ${mono ? "font-mono" : ""}`}>{value}</Text>
    </div>
  );
}
