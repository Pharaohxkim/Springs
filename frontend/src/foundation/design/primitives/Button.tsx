import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../cn';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 rounded-md font-medium',
    'press select-none',
    'transition-colors duration-fast ease-standard',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
    'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
    'whitespace-nowrap',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-petrol text-ink-inverse hover:bg-petrol-hover active:bg-petrol-press shadow-elev1',
        secondary: 'bg-paper-raised text-ink border border-line hover:bg-paper-sunk hover:border-line-strong',
        ghost: 'text-ink hover:bg-paper-sunk',
        destructive: 'bg-state-danger text-ink-inverse hover:brightness-95 active:brightness-90',
        'destructive-ghost': 'text-state-danger hover:bg-state-danger/5',
      },
      size: {
        sm: 'touch-target text-small px-3 h-8',
        md: 'touch-target text-small px-4 h-10',
        lg: 'text-body px-6 h-12',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading, disabled, children, ...rest }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <span className="inline-block h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden />
      ) : null}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';