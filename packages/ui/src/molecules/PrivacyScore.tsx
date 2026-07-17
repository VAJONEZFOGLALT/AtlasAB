import { Text } from "../atoms/Text";

export interface PrivacyScoreProps {
  score: number;
  size?: "sm" | "md" | "lg";
  label?: string;
}

const sizeConfig = {
  sm: { ring: "w-16 h-16", stroke: 32, fontSize: "lg" as const },
  md: { ring: "w-24 h-24", stroke: 40, fontSize: "2xl" as const },
  lg: { ring: "w-32 h-32", stroke: 48, fontSize: "3xl" as const },
};

function getScoreColor(score: number): string {
  if (score >= 80) return "#22c55e";
  if (score >= 60) return "#f59e0b";
  if (score >= 40) return "#f97316";
  return "#ef4444";
}

function getScoreLabel(score: number): string {
  if (score >= 80) return "Excellent";
  if (score >= 60) return "Good";
  if (score >= 40) return "Fair";
  return "Poor";
}

export function PrivacyScore({
  score,
  size = "md",
  label,
}: PrivacyScoreProps) {
  const config = sizeConfig[size];
  const circumference = config.stroke * 2 * Math.PI;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-2 group relative">
      <div className={`relative ${config.ring}`}>
        <svg
          className="transform -rotate-90 w-full h-full"
          viewBox={`0 0 ${config.stroke * 2 + 8} ${config.stroke * 2 + 8}`}
        >
          <circle
            cx={config.stroke + 4}
            cy={config.stroke + 4}
            r={config.stroke}
            fill="none"
            stroke="currentColor"
            strokeWidth="6"
            className="text-surface-active"
          />
          <circle
            cx={config.stroke + 4}
            cy={config.stroke + 4}
            r={config.stroke}
            fill="none"
            stroke={getScoreColor(score)}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-1000 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <Text
            as="span"
            size={config.fontSize}
            weight="bold"
            color="primary"
          >
            {score}
          </Text>
        </div>
      </div>
      <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-surface-alt border border-border flex items-center justify-center cursor-help opacity-0 group-hover:opacity-100 transition-opacity">
        <span className="text-2xs text-text-tertiary font-bold leading-none">?</span>
      </div>
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 rounded-lg bg-surface border border-border shadow-elevated text-xs text-text-secondary whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-10">
        Score based on blocked requests. More blocks = higher privacy protection.
        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-surface" />
      </div>
      <Text
        size={size === "sm" ? "xs" : "sm"}
        color="tertiary"
        weight="medium"
      >
        {label ?? getScoreLabel(score)}
      </Text>
    </div>
  );
}
