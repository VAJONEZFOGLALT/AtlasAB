import { useEffect, useState } from "react";
import {
  Card,
  Text,
  Divider,
  Badge,
} from "@atlas/ui";
import { useAppStore } from "../../../state";
import { createStateRelay } from "../../../lib/stateRelay";
import type { PipelineReportPayload } from "../../../lib/stateRelay";

const relay = createStateRelay();

export function BlockingPage() {
  const [pipeline, setPipeline] = useState<PipelineReportPayload | null>(null);
  const stats = useAppStore((s) => s.stats);

  useEffect(() => {
    relay.fetchPipelineReport().then(setPipeline).catch(() => {});
  }, []);

  const enabledLists = pipeline?.lists.filter((l) => l.enabled) ?? [];
  const totalBlockedByCategory = (cat: string) => {
    if (cat === "ads") return stats.requestsByType["image"] ?? 0;
    if (cat === "tracking") return stats.requestsByType["script"] ?? 0;
    if (cat === "social") return stats.requestsByType["xmlhttprequest"] ?? 0;
    return 0;
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      <Card padding="lg">
        <Text weight="semibold" size="lg" className="mb-4">Installed Filter Lists</Text>
        <div className="flex items-center justify-between mb-3">
          <Text size="sm" color="tertiary">{enabledLists.length} lists active</Text>
          <Text size="sm" color="tertiary">
            {pipeline?.totalNetworkRules.toLocaleString()} network rules
          </Text>
        </div>
        <Divider className="mb-4" />
        <div className="space-y-3">
          {pipeline?.lists.map((list) => (
            <div key={list.id} className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Text size="sm" weight="medium">{list.name}</Text>
                  {list.error ? (
                    <Badge variant="danger">Error</Badge>
                  ) : list.lastUpdated ? (
                    <Badge variant="success">{list.networkRules.toLocaleString()} rules</Badge>
                  ) : (
                    <Badge variant="default">Pending</Badge>
                  )}
                </div>
                <Text size="xs" color="tertiary" className="mt-0.5">
                  {list.cosmeticRules.toLocaleString()} cosmetic rules
                  {list.lastUpdated && ` · updated ${new Date(list.lastUpdated).toLocaleDateString()}`}
                </Text>
              </div>
            </div>
          ))}
          {(!pipeline?.lists || pipeline.lists.length === 0) && (
            <div className="text-center py-6">
              <Text size="sm" color="tertiary">No filter lists installed yet</Text>
            </div>
          )}
        </div>
      </Card>

      <Card padding="lg">
        <Text weight="semibold" size="lg" className="mb-4">Protection Categories</Text>
        <div className="space-y-1">
          {[
            { id: "ads", name: "Ad Blocking", desc: "Block advertisements and sponsored content", badge: "danger" as const },
            { id: "tracking", name: "Tracker Protection", desc: "Block tracking scripts and analytics", badge: "warning" as const },
            { id: "social", name: "Social Widgets", desc: "Block social media embed scripts", badge: "accent" as const },
            { id: "annoyances", name: "Annoyances", desc: "Block cookie notices and popups", badge: "default" as const },
            { id: "fingerprinting", name: "Fingerprinting Protection", desc: "Block browser fingerprinting", badge: "accent" as const },
          ].map((cat) => {
            const blocked = totalBlockedByCategory(cat.id);
            return (
              <div key={cat.id}>
                <div className="flex items-center justify-between py-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Text weight="medium">{cat.name}</Text>
                      <Badge variant={cat.badge}>{cat.id}</Badge>
                    </div>
                    <Text size="sm" color="tertiary" className="mt-0.5">{cat.desc}</Text>
                  </div>
                  <div className="flex items-center gap-4 ml-4">
                    {blocked > 0 && (
                      <Text size="xs" color="tertiary" className="tabular-nums">
                        {blocked} blocked
                      </Text>
                    )}
                  </div>
                </div>
                <Divider />
              </div>
            );
          })}
        </div>
      </Card>

      <Card padding="lg">
        <div className="flex items-center justify-between mb-4">
          <div>
            <Text weight="semibold" size="lg">Parser Statistics</Text>
            <Text size="sm" color="tertiary">Filter list parsing performance</Text>
          </div>
        </div>
        <Divider className="mb-4" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Network Rules", value: pipeline?.totalNetworkRules.toLocaleString() ?? "0" },
            { label: "Cosmetic Rules", value: pipeline?.totalCosmeticRules.toLocaleString() ?? "0" },
            { label: "Active Lists", value: enabledLists.length.toString() },
            { label: "Errors", value: pipeline?.errors.length.toString() ?? "0", danger: (pipeline?.errors.length ?? 0) > 0 },
          ].map((stat) => (
            <div key={stat.label} className={`p-3 rounded-lg ${stat.danger ? "bg-danger-muted" : "bg-surface-alt"}`}>
              <Text size="2xs" color="tertiary" weight="medium" className="uppercase tracking-wider">{stat.label}</Text>
              <Text size="xl" weight="bold" color={stat.danger ? "danger" : "primary"} className="mt-1 tabular-nums">
                {stat.value}
              </Text>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
