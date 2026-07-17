import type { HTMLAttributes } from "react";

export interface ProgressBarProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  max?: number;
  size?: "sm" | "md";
  color?: "accent" | "success" | "warning" | "danger";
  showLabel?: boolean;
}

const sizeStyles = {
  sm: "h-1",
  md: "h-1.5",
};

const colorStyles: Record<string, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

export function ProgressBar({
  value,
  max = 100,
  size = "md",
  color = "accent",
  showLabel = false,
  className = "",
  ...props
}: ProgressBarProps) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100);

  return (
    <div className={`flex items-center gap-2 ${className}`} {...props}>
      <div
        className={`flex-1 bg-surface-active rounded-full overflow-hidden ${sizeStyles[size]}`}
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ease-out ${colorStyles[color]}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
      {showLabel && (
        <span className="text-xs text-text-tertiary tabular-nums">
          {Math.round(percentage)}%
        </span>
      )}
    </div>
  );
}
