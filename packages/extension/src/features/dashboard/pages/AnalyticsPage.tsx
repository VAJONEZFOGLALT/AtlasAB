import { useEffect, useState } from "react";
import {
  Card,
  Text,
  StatCard,
  BarChart,
  DonutChart,
  CompanyBadge,
  Divider,
  AnimatedCounter,
} from "@atlas/ui";
import type { BarChartDataPoint, DonutSegment } from "@atlas/ui";
import { useAppStore } from "../../../state";
import { createStateRelay } from "../../../lib/stateRelay";
import type { PipelineReportPayload } from "../../../lib/stateRelay";

const relay = createStateRelay();

export function AnalyticsPage() {
  const stats = useAppStore((s) => s.stats);
  const [pipeline, setPipeline] = useState<PipelineReportPayload | null>(null);

  useEffect(() => {
    relay.fetchPipelineReport().then(setPipeline).catch(() => {});
  }, []);

  const totalBlocked = stats.totalBlocked;
  const todayBlocked = stats.todayBlocked;
  const totalRequestsByType = Object.values(stats.requestsByType).reduce((a, b) => a + b, 0);

  const hourlyDataLive: BarChartDataPoint[] = Array.from({ length: 12 }, (_, i) => ({
    label: `${i * 2 || 12}${i < 6 ? "a" : "p"}`,
    value: 0,
    color: "var(--color-accent)",
  }));

  const requestTypeSegmentsLive: DonutSegment[] = [
    { value: Math.max(1, stats.requestsByType["image"] ?? 0), color: "#ef4444", label: "Ads" },
    { value: Math.max(1, stats.requestsByType["script"] ?? 0), color: "#f59e0b", label: "Trackers" },
    { value: Math.max(1, stats.requestsByType["xmlhttprequest"] ?? 0), color: "#6366f1", label: "Social" },
    { value: Math.max(1, stats.requestsByType["stylesheet"] ?? 0), color: "#22c55e", label: "Analytics" },
    { value: Math.max(1, stats.requestsByType["other"] ?? 0), color: "#71717a", label: "Other" },
  ];

  const domainEntries = Object.entries(stats.requestsByDomain)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 8)
    .map(([name, count]) => ({
      name,
      count,
      category: "tracking" as const,
    }));

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl">
      <div>
        <Text as="h2" size="2xl" weight="bold">Analytics</Text>
        <Text size="sm" color="tertiary" className="mt-1">
          Detailed breakdown of blocked content
        </Text>
      </div>

      {totalBlocked === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 rounded-2xl bg-surface-alt flex items-center justify-center text-text-tertiary mb-4">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-7 h-7">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <Text weight="semibold" size="lg" className="mb-1">No data yet</Text>
          <Text size="sm" color="tertiary" className="max-w-xs">
            Blocked requests and analytics will appear here once you start browsing
          </Text>
        </div>
      ) : (
        <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Blocked"
          value={<AnimatedCounter value={totalBlocked} />}
          subtitle="Across all websites"
          accent
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          }
        />
        <StatCard
          title="Today"
          value={<AnimatedCounter value={todayBlocked} />}
          subtitle="Requests blocked today"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 002 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z" />
            </svg>
          }
        />
        <StatCard
          title="Active Filters"
          value={pipeline?.lists.filter((l) => l.enabled).length ?? 0}
          subtitle={`${pipeline?.totalNetworkRules ?? 0} network rules`}
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          }
        />
        <StatCard
          title="Privacy Score"
          value={totalBlocked > 0 ? Math.min(99, 65 + Math.floor(totalBlocked / 500)) : "N/A"}
          subtitle="Based on blocked content"
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card padding="lg">
          <div className="flex items-center justify-between mb-4">
            <Text weight="semibold">Today&apos;s Requests</Text>
            <Text size="xs" color="tertiary">By hour</Text>
          </div>
          <div className="h-40 flex items-end">
            <BarChart data={hourlyDataLive} height={140} />
          </div>
          <Divider className="my-4" />
          <div className="flex justify-between text-xs text-text-tertiary">
            <span>Total: {totalRequestsByType.toLocaleString()} requests</span>
            <span>Today: {todayBlocked.toLocaleString()}</span>
          </div>
        </Card>

        <Card padding="lg">
          <Text weight="semibold" className="mb-4">Request Type Breakdown</Text>
          <DonutChart
            segments={requestTypeSegmentsLive}
            size={180}
            centerContent={
              <div className="text-center">
                <Text size="2xl" weight="bold" color="primary">
                  <AnimatedCounter value={totalBlocked} />
                </Text>
                <Text size="2xs" color="tertiary">Total</Text>
              </div>
            }
          />
        </Card>
      </div>

      <Card padding="lg">
        <Text weight="semibold" className="mb-4">Top Blocked Companies</Text>
        {domainEntries.length > 0 ? (
          <div className="divide-y divide-border">
            {domainEntries.map((company) => (
              <CompanyBadge
                key={company.name}
                name={company.name}
                count={company.count}
                category={company.category}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-6">
            <Text size="sm" color="tertiary">No data yet — blocked domains will appear here</Text>
          </div>
        )}
      </Card>
    </div>
      )}
    </div>
  );
}
