import { Skeleton } from '../primitives/Skeleton';

export function LoadingState({ rows = 5, showHeader = true }: { rows?: number; showHeader?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      {showHeader && <Skeleton height={32} className="w-2/3" />}
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton width={40} height={40} className="rounded-pill shrink-0" />
          <div className="flex-1 flex flex-col gap-1.5">
            <Skeleton height={12} width={`${60 + ((i * 13) % 30)}%`} />
            <Skeleton height={10} width={`${30 + ((i * 17) % 40)}%`} />
          </div>
        </div>
      ))}
    </div>
  );
}