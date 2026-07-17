import type { ReactNode } from "react";
import { Text } from "../atoms/Text";

export interface TimelineItem {
  id: string;
  icon: ReactNode;
  title: string;
  description: string;
  time: string;
  type?: "blocked" | "allowed" | "info";
}

export interface TimelineProps {
  items: TimelineItem[];
}

const typeColors: Record<string, string> = {
  blocked: "bg-danger-muted text-danger",
  allowed: "bg-success-muted text-success",
  info: "bg-accent-muted text-accent",
};

export function Timeline({ items }: TimelineProps) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-0">
      {items.map((item, index) => (
        <div key={item.id} className="relative flex gap-4 pb-4">
          {index < items.length - 1 && (
            <div className="absolute left-[15px] top-8 bottom-0 w-px bg-border" />
          )}
          <div
            className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
              typeColors[item.type ?? "info"]
            }`}
          >
            {item.icon}
          </div>
          <div className="flex-1 min-w-0 pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <Text size="sm" weight="medium" truncate>
                {item.title}
              </Text>
              <Text size="2xs" color="tertiary" className="flex-shrink-0">
                {item.time}
              </Text>
            </div>
            <Text size="xs" color="tertiary" className="mt-0.5">
              {item.description}
            </Text>
          </div>
        </div>
      ))}
    </div>
  );
}
