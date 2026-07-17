import { ChartBar } from "../atoms/ChartBar";

export interface BarChartDataPoint {
  label: string;
  value: number;
  color?: string;
}

export interface BarChartProps {
  data: BarChartDataPoint[];
  height?: number;
  showValues?: boolean;
}

export function BarChart({
  data,
  height = 120,
  showValues = false,
}: BarChartProps) {
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="flex items-end gap-1.5 w-full">
      {data.map((point, i) => (
        <ChartBar
          key={i}
          value={point.value}
          maxValue={maxValue}
          label={point.label}
          color={point.color}
          showValue={showValues}
          height={height}
        />
      ))}
    </div>
  );
}
