import { Text } from "../atoms/Text";
import { Badge } from "../atoms/Badge";

export interface CompanyBadgeProps {
  name: string;
  count: number;
  category?: string;
  icon?: string;
}

const categoryVariantMap: Record<string, "default" | "accent" | "success" | "warning" | "danger"> = {
  ads: "danger",
  tracking: "warning",
  social: "accent",
  analytics: "default",
  other: "default",
};

function getBadgeVariant(category: string | undefined): "default" | "accent" | "success" | "warning" | "danger" {
  if (category && category in categoryVariantMap) return categoryVariantMap[category]!;
  return "default";
}

function getInitials(name: string): string {
  return name
    .split(/[\s.]+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function getColor(name: string): string {
  const colors = [
    "bg-danger-muted text-danger",
    "bg-warning-muted text-warning",
    "bg-accent-muted text-accent",
    "bg-success-muted text-success",
    "bg-surface-active text-text-secondary",
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length] ?? colors[0]!;
}

export function CompanyBadge({
  name,
  count,
  category,
}: CompanyBadgeProps) {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-hover transition-colors duration-150">
      <div
        className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 ${getColor(name)}`}
      >
        {getInitials(name)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <Text size="sm" weight="medium" truncate>
            {name}
          </Text>
              {category && (
                <Badge variant={getBadgeVariant(category)}>
                  {category}
                </Badge>
              )}
        </div>
        <Text size="xs" color="tertiary" className="mt-0.5">
          {count.toLocaleString()} requests blocked
        </Text>
      </div>
    </div>
  );
}
