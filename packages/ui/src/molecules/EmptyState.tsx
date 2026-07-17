import type { ReactNode } from "react";
import { Text } from "../atoms/Text";

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
      <div className="w-12 h-12 rounded-xl bg-surface-alt flex items-center justify-center text-text-tertiary mb-4">
        {icon}
      </div>
      <Text weight="semibold" size="lg" className="mb-1">
        {title}
      </Text>
      {description && (
        <Text size="sm" color="tertiary" className="max-w-xs">
          {description}
        </Text>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
