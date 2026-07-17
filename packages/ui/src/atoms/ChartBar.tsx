import type { HTMLAttributes } from "react";

export interface ChartBarProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  maxValue: number;
  label?: string;
  color?: string;
  showValue?: boolean;
  height?: number;
}

export function ChartBar({
  value,
  maxValue,
  label,
  color = "var(--color-accent)",
  showValue = false,
  height = 120,
  className = "",
  ...props
}: ChartBarProps) {
  const percentage = maxValue > 0 ? (value / maxValue) * 100 : 0;

  return (
    <div
      className={`flex flex-col items-center gap-1.5 flex-1 min-w-0 ${className}`}
      {...props}
    >
      {showValue && (
        <span className="text-xs text-text-tertiary tabular-nums">
          {value}
        </span>
      )}
      <div
        className="w-full rounded-full bg-surface-active relative overflow-hidden"
        style={{ height: `${height}px` }}
      >
        <div
          className="absolute bottom-0 left-0 w-full rounded-full transition-all duration-500 ease-out"
          style={{
            height: `${percentage}%`,
            backgroundColor: color,
          }}
        />
      </div>
      {label && (
        <span className="text-2xs text-text-tertiary truncate w-full text-center">
          {label}
        </span>
      )}
    </div>
  );
}
