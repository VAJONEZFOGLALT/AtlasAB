import { Skeleton } from "../atoms/Skeleton";
import { Card } from "../atoms/Card";

export interface SkeletonCardProps {
  lines?: number;
}

export function SkeletonCard({ lines = 3 }: SkeletonCardProps) {
  return (
    <Card padding="md">
      <div className="space-y-3">
        <Skeleton width="60%" height={16} />
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton
            key={i}
            width={`${70 + Math.random() * 30}%`}
            height={12}
          />
        ))}
      </div>
    </Card>
  );
}
