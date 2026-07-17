import type { ReactNode } from "react";
import { Card } from "../atoms/Card";
import { Text } from "../atoms/Text";

export interface StatCardProps {
  title: string;
  value: ReactNode;
  subtitle?: string;
  icon?: ReactNode;
  trend?: { value: number; direction: "up" | "down" | "neutral" };
  accent?: boolean;
}

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  trend,
  accent = false,
}: StatCardProps) {
  const trendColor =
    trend?.direction === "up"
      ? "text-success"
      : trend?.direction === "down"
        ? "text-danger"
        : "text-text-tertiary";

  const trendIcon =
    trend?.direction === "up"
      ? "↑"
      : trend?.direction === "down"
        ? "↓"
        : "→";

  return (
    <Card padding="md" className={accent ? "border-accent/30" : ""}>
      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <Text
            as="p"
            size="xs"
            color="tertiary"
            weight="medium"
            className="uppercase tracking-wider"
          >
            {title}
          </Text>
          <Text
            as="p"
            size="2xl"
            weight="bold"
            color={accent ? "accent" : "primary"}
            className="mt-1 tabular-nums"
          >
            {value}
          </Text>
          {subtitle && (
            <Text as="p" size="xs" color="tertiary" className="mt-0.5">
              {subtitle}
            </Text>
          )}
          {trend && (
            <div className="flex items-center gap-1 mt-1.5">
              <span className={`text-xs font-medium ${trendColor}`}>
                {trendIcon} {trend.value}%
              </span>
            </div>
          )}
        </div>
        {icon && (
          <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-accent-muted flex items-center justify-center text-accent">
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
}
