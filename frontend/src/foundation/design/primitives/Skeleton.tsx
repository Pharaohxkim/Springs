import { cn } from '../cn';

export function Skeleton({ className, width, height }: { className?: string; width?: string | number; height?: string | number }) {
  return (
    <div
      className={cn('rounded-sm bg-line/60 animate-pulse', className)}
      style={{ width, height }}
      aria-hidden
    />
  );
}