import { Text } from "../atoms/Text";

export interface DonutSegment {
  value: number;
  color: string;
  label: string;
}

export interface DonutChartProps {
  segments: DonutSegment[];
  size?: number;
  centerContent?: React.ReactNode;
}

export function DonutChart({
  segments,
  size = 160,
  centerContent,
}: DonutChartProps) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const paths = segments.map((segment) => {
    const fraction = segment.value / total;
    const length = fraction * circumference;
    const dashOffset = -offset;
    offset += length;
    return {
      ...segment,
      dashArray: `${length} ${circumference - length}`,
      dashOffset,
    };
  });

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          className="transform -rotate-90"
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
        >
          {paths.map((segment, i) => (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={segment.color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={segment.dashArray}
              strokeDashoffset={segment.dashOffset}
              className="transition-all duration-700 ease-out"
            />
          ))}
        </svg>
        {centerContent && (
          <div className="absolute inset-0 flex items-center justify-center">
            {centerContent}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-3 justify-center">
        {segments.map((segment, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <div
              className="w-2.5 h-2.5 rounded-sm"
              style={{ backgroundColor: segment.color }}
            />
            <Text size="xs" color="secondary">
              {segment.label}
            </Text>
          </div>
        ))}
      </div>
    </div>
  );
}
