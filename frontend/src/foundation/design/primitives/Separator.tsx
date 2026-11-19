import { cn } from '../cn';

export function Separator({ className, vertical = false }: { className?: string; vertical?: boolean }) {
  return (
    <div
      role="separator"
      className={cn(vertical ? 'w-px bg-line' : 'h-px bg-line', className)}
    />
  );
}

/** The signature ruled-line motif. Use sparingly — <10% of surfaces. */
export function RuledRule({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        'h-[2px] bg-line',
        'bg-[repeating-linear-gradient(to_right,var(--line)_0,var(--line)_4px,transparent_4px,transparent_8px)]',
        className,
      )}
    />
  );
}