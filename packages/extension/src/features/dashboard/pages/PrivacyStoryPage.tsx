import { useEffect, useState } from "react";
import { Card, Text, Divider, AnimatedCounter } from "@atlas/ui";
import { useAppStore } from "../../../state";
import { createStateRelay } from "../../../lib/stateRelay";
import { buildStory } from "@atlas/engine";
import type { Story, StoryParagraph, StoryStats } from "@atlas/engine";

const relay = createStateRelay();

const PERIOD_LABELS: Record<string, string> = {
  session: "This Session",
  daily: "Today",
  weekly: "This Week",
  monthly: "This Month",
};

const PERIOD_ICONS: Record<string, string> = {
  session: "🕐",
  daily: "📅",
  weekly: "📊",
  monthly: "📈",
};

function ParagraphBlock({ paragraph, index }: { paragraph: StoryParagraph; index: number }) {
  const isSummary = paragraph.type === "summary" || paragraph.type === "opening";
  return (
    <div
      className={`p-4 rounded-xl border transition-all duration-500 ${
        paragraph.type === "opening"
          ? "border-accent/20 bg-accent-muted/30"
          : paragraph.type === "summary"
            ? "border-accent/30 bg-accent-muted/20"
            : paragraph.type === "highlight"
              ? "border-success/20 bg-success-muted/20"
              : paragraph.type === "closing"
                ? "border-success/30 bg-success-muted/30"
                : "border-border bg-surface-alt/50"
      }`}
      style={{
        animation: `fadeIn 0.3s ease-out ${index * 0.15}s both`,
      }}
    >
      {paragraph.sentences.map((sentence, i) => (
        <Text
          key={i}
          size={isSummary ? "base" : "sm"}
          weight={i === 0 && isSummary ? "semibold" : "normal"}
          color={isSummary ? "primary" : "secondary"}
          className={`leading-relaxed ${i > 0 ? "mt-2" : ""}`}
        >
          {sentence}
        </Text>
      ))}
    </div>
  );
}

function computeDefaultStory(stats: { totalBlocked: number; todayBlocked: number }): Story {
  const storyStats: StoryStats = {
    sitesVisited: Object.keys(useAppStore.getState().stats.requestsByDomain).length || 1,
    totalBlocked: stats.totalBlocked,
    uniqueTrackers: stats.totalBlocked > 0 ? Math.max(1, Math.round(stats.totalBlocked / 10)) : 0,
    topTracker: stats.totalBlocked > 0
      ? { domain: "various trackers", count: stats.totalBlocked }
      : null,
    topTrackerSites: stats.totalBlocked > 0 ? Math.max(1, Math.round(stats.totalBlocked / 20)) : 0,
    sessions: 1,
  };
  return buildStory(storyStats, "daily", stats.totalBlocked * 50000, stats.totalBlocked * 50);
}

export function PrivacyStoryPage() {
  const stats = useAppStore((s) => s.stats);
  const updateFromRelay = useAppStore((s) => s.updateFromRelay);
  const [story, setStory] = useState<Story | null>(null);
  const [selectedPeriod, setSelectedPeriod] = useState<string>("daily");

  useEffect(() => {
    const unsub = relay.subscribe({
      onUpdate: (state) => {
        updateFromRelay(state);
      },
    });
    return () => unsub();
  }, [updateFromRelay]);

  useEffect(() => {
    const defaultStory = computeDefaultStory(stats);
    setStory(defaultStory);
  }, [stats, selectedPeriod]);

  const periodOptions = ["session", "daily", "weekly", "monthly"];

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      <div>
        <Text as="h2" size="2xl" weight="bold">Privacy Story</Text>
        <Text size="sm" color="tertiary" className="mt-1">
          Your personal privacy narrative
        </Text>
      </div>

      <Card padding="lg">
        <div className="flex items-center gap-2 mb-6">
          {periodOptions.map((period) => (
            <button
              key={period}
              onClick={() => setSelectedPeriod(period)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
                selectedPeriod === period
                  ? "bg-accent text-white shadow-lg shadow-accent/20"
                  : "bg-surface-alt text-text-secondary hover:bg-surface-hover border border-border"
              }`}
            >
              {PERIOD_ICONS[period]} {PERIOD_LABELS[period]}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <div className="p-3 rounded-lg bg-surface-alt text-center">
            <Text size="2xs" color="tertiary" weight="medium" className="uppercase tracking-wider">Sites</Text>
            <Text size="2xl" weight="bold" color="accent" className="mt-1 tabular-nums">
              <AnimatedCounter value={story?.stats.sitesVisited ?? 0} />
            </Text>
          </div>
          <div className="p-3 rounded-lg bg-surface-alt text-center">
            <Text size="2xs" color="tertiary" weight="medium" className="uppercase tracking-wider">Blocked</Text>
            <Text size="2xl" weight="bold" color="danger" className="mt-1 tabular-nums">
              <AnimatedCounter value={story?.stats.totalBlocked ?? 0} />
            </Text>
          </div>
          <div className="p-3 rounded-lg bg-surface-alt text-center">
            <Text size="2xs" color="tertiary" weight="medium" className="uppercase tracking-wider">Trackers</Text>
            <Text size="2xl" weight="bold" color="accent" className="mt-1 tabular-nums">
              <AnimatedCounter value={story?.stats.uniqueTrackers ?? 0} />
            </Text>
          </div>
          <div className="p-3 rounded-lg bg-surface-alt text-center">
            <Text size="2xs" color="tertiary" weight="medium" className="uppercase tracking-wider">Sessions</Text>
            <Text size="2xl" weight="bold" color="success" className="mt-1 tabular-nums">
              <AnimatedCounter value={story?.stats.sessions ?? 0} />
            </Text>
          </div>
        </div>

        <Divider className="mb-6" />

        <div className="space-y-3">
          {story?.paragraphs.map((paragraph, i) => (
            <ParagraphBlock key={i} paragraph={paragraph} index={i} />
          ))}
        </div>
      </Card>
    </div>
  );
}
