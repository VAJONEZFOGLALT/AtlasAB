import { useEffect, useState, useMemo } from "react";
import {
  Card,
  Text,
  StatCard,
  PrivacyScore,
  Timeline,
  ProgressBar,
  Divider,
  AnimatedCounter,
  Button,
  Badge,
} from "@atlas/ui";
import type { TimelineItem } from "@atlas/ui";
import { useAppStore } from "../../../state";
import { createStateRelay } from "../../../lib/stateRelay";
import type { PipelineReportPayload } from "../../../lib/stateRelay";
import { buildStory } from "@atlas/engine";
import type { StoryStats } from "@atlas/engine";

const relay = createStateRelay();

const CATEGORY_ICONS: Record<string, (cn?: string) => JSX.Element> = {
  ad: (cn = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cn}>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
    </svg>
  ),
  tracker: (cn = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cn}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  ),
  social: (cn = "w-4 h-4") => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cn}>
      <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  ),
};

function formatTimeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function OverviewPage() {
  const stats = useAppStore((s) => s.stats);
  const activity = useAppStore((s) => s.activity);
  const updateFromRelay = useAppStore((s) => s.updateFromRelay);
  const [pipeline, setPipeline] = useState<PipelineReportPayload | null>(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const unsub = relay.subscribe({
      onUpdate: (state) => {
        updateFromRelay(state);
      },
    });

    relay.fetchPipelineReport().then(setPipeline).catch(() => {});

    return () => {
      unsub();
    };
  }, [updateFromRelay]);

  const handleUpdate = async () => {
    setUpdating(true);
    try {
      const report = await relay.fetchPipelineReport();
      setPipeline(report);
    } catch {
      // fetch failed — background may not be ready
    }
    setUpdating(false);
  };

  const timelineItems: TimelineItem[] = activity.slice(0, 10).map((entry) => ({
    id: entry.id,
    icon: (CATEGORY_ICONS[entry.category]?.("w-4 h-4") ?? (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
        <circle cx="12" cy="12" r="10" />
      </svg>
    )),
    title: entry.domain,
    description: `${entry.category} request blocked`,
    time: formatTimeAgo(entry.timestamp),
    type: "blocked" as const,
  }));

  const topDomains = Object.entries(stats.requestsByDomain)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5);

  const maxDomainCount = topDomains.length > 0 ? topDomains[0]![1] : 1;

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl">
      <div className="flex items-center justify-between">
        <div>
          <Text as="h2" size="2xl" weight="bold">Dashboard</Text>
          <Text size="sm" color="tertiary" className="mt-1">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </Text>
        </div>
        <Button
          variant="secondary"
          size="sm"
          loading={updating}
          onClick={handleUpdate}
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <polyline points="23 4 23 10 17 10" />
              <path d="M20.49 15a9 9 0 11-2.12-9.36L23 10" />
            </svg>
          }
        >
          Update Filters
        </Button>
      </div>

      {/* Privacy Story Card */}
      <StoryCard stats={stats} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Blocked"
          value={<AnimatedCounter value={stats.totalBlocked} />}
          subtitle="All time"
          accent
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          }
        />
        <StatCard
          title="Today"
          value={<AnimatedCounter value={stats.todayBlocked} />}
          subtitle="Requests blocked today"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          }
        />
        <StatCard
          title="Active Filters"
          value={pipeline?.lists.filter((l) => l.enabled).length ?? 0}
          subtitle={`${pipeline?.totalNetworkRules ?? 0} network rules`}
          trend={pipeline?.lists.length ? { value: pipeline.lists.length, direction: "up" } : undefined}
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
          }
        />
        <StatCard
          title="Cosmetic Rules"
          value={pipeline?.totalCosmeticRules ?? 0}
          subtitle="Visual element rules"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
            </svg>
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card padding="lg" className="flex flex-col items-center justify-center lg:col-span-1">
          <PrivacyScore score={stats.totalBlocked > 0 ? Math.min(99, 65 + Math.floor(stats.totalBlocked / 500)) : 0} size="lg" />
          <Divider className="my-4 w-full" />
          <div className="w-full space-y-3">
            <div>
              <div className="flex justify-between mb-1">
                <Text size="xs" color="secondary">Network blocking</Text>
                <Text size="xs" color="success" weight="medium">Active</Text>
              </div>
              <ProgressBar value={100} color="success" size="sm" />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <Text size="xs" color="secondary">Cosmetic filtering</Text>
                <Text size="xs" color="accent" weight="medium">
                  {pipeline?.totalCosmeticRules ?? 0} rules
                </Text>
              </div>
              <ProgressBar
                value={pipeline?.totalCosmeticRules ? Math.min(pipeline.totalCosmeticRules / 1000 * 100, 100) : 0}
                color="accent"
                size="sm"
              />
            </div>
          </div>
        </Card>

        <Card padding="lg" className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <Text weight="semibold">Recent Activity</Text>
            <Text size="xs" color="tertiary">{activity.length} events</Text>
          </div>
          {timelineItems.length > 0 ? (
            <Timeline items={timelineItems} />
          ) : (
            <div className="flex items-center justify-center h-24 text-text-tertiary">
              <Text size="sm" color="tertiary">No activity yet — browsing will populate this feed</Text>
            </div>
          )}
        </Card>
      </div>

      <Card padding="lg">
        <div className="flex items-center justify-between mb-4">
          <Text weight="semibold">Active Filter Lists</Text>
          {pipeline?.lastUpdateTime && (
            <Text size="xs" color="tertiary">
              Updated {formatTimeAgo(pipeline.lastUpdateTime)}
            </Text>
          )}
        </div>
        {pipeline?.lists && pipeline.lists.length > 0 ? (
          <div className="space-y-2">
            {pipeline.lists.map((list) => (
              <div key={list.id} className="flex items-center gap-3 py-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <Text size="sm" weight="medium">{list.name}</Text>
                    {list.error ? (
                      <Badge variant="danger">Error</Badge>
                    ) : list.lastUpdated ? (
                      <Badge variant="success">Active</Badge>
                    ) : (
                      <Badge variant="default">Pending</Badge>
                    )}
                  </div>
                  <div className="flex gap-3 mt-0.5">
                    <Text size="2xs" color="tertiary">
                      {list.networkRules.toLocaleString()} network rules
                    </Text>
                    <Text size="2xs" color="tertiary">
                      {list.cosmeticRules.toLocaleString()} cosmetic rules
                    </Text>
                    {list.lastUpdated && (
                      <Text size="2xs" color="tertiary">
                        Updated {formatTimeAgo(list.lastUpdated)}
                      </Text>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-center h-16 text-text-tertiary">
            <Text size="sm" color="tertiary">No filter lists installed</Text>
          </div>
        )}
      </Card>

      {topDomains.length > 0 && (
        <Card padding="lg">
          <Text weight="semibold" className="mb-4">Top Blocked Domains</Text>
          <div className="space-y-1">
            {topDomains.map(([domain, count], i) => (
              <div key={domain} className="flex items-center gap-3 py-2">
                <Text size="xs" color="tertiary" className="w-6 tabular-nums">{i + 1}</Text>
                <div className="flex-1 flex items-center gap-3">
                  <Text size="sm" className="min-w-[180px]">{domain}</Text>
                  <div className="flex-1 h-2 rounded-full bg-surface-active overflow-hidden">
                    <div
                      className="h-full rounded-full bg-danger transition-all duration-500"
                      style={{ width: `${(count / maxDomainCount) * 100}%` }}
                    />
                  </div>
                </div>
                <Text size="sm" color="secondary" weight="medium" className="tabular-nums w-16 text-right">
                  {count}
                </Text>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function StoryCard({ stats }: { stats: { totalBlocked: number; todayBlocked: number } }) {
  const activity = useAppStore((s) => s.activity);
  const story = useMemo(() => {
    const storyStats: StoryStats = {
      sitesVisited: Object.keys(useAppStore.getState().stats.requestsByDomain).length || Math.max(1, activity.length),
      totalBlocked: stats.totalBlocked,
      uniqueTrackers: stats.totalBlocked > 0 ? Math.max(1, Math.round(stats.totalBlocked / 10)) : 0,
      topTracker: null,
      topTrackerSites: 0,
      sessions: 1,
    };
    return buildStory(storyStats, "daily", stats.totalBlocked * 50000, stats.totalBlocked * 50);
  }, [stats.totalBlocked, activity.length]);

  const openingSentences = story.paragraphs
    .filter((p) => p.type === "opening" || p.type === "summary")
    .flatMap((p) => p.sentences);

  if (openingSentences.length === 0) return null;

  return (
    <Card padding="lg" className="relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-accent/5 rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-accent-muted flex items-center justify-center flex-shrink-0">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5 text-accent">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <Text weight="semibold" size="lg">Privacy Story</Text>
          <div className="mt-2 space-y-1">
            {openingSentences.map((s, i) => (
              <Text key={i} size="sm" color="secondary" className="leading-relaxed">
                {s}
              </Text>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <Text size="xs" color="tertiary" className="tabular-nums">
              {story.stats.totalBlocked} blocked
            </Text>
            <Text size="xs" color="tertiary">&middot;</Text>
            <Text size="xs" color="tertiary" className="tabular-nums">
              {story.stats.sitesVisited} sites
            </Text>
            <Text size="xs" color="tertiary">&middot;</Text>
            <Text size="xs" color="tertiary" className="tabular-nums">
              {story.stats.uniqueTrackers} trackers
            </Text>
          </div>
        </div>
      </div>
    </Card>
  );
}
