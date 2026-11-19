import { forwardRef, type LabelHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../cn';
import { Input } from './Input';

export const Label = forwardRef<HTMLLabelElement, LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, children, ...rest }, ref) => (
    <label
      ref={ref}
      className={cn('text-caption uppercase tracking-[0.08em] text-ink-muted', className)}
      {...rest}
    >
      {children}
    </label>
  ),
);
Label.displayName = 'Label';

interface FieldProps {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}

export function Field({ label, hint, error, required, children, className }: FieldProps) {
  const id = `field-${label.replace(/\s+/g, '-').toLowerCase()}`;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-baseline justify-between">
        <Label htmlFor={id}>
          {label}
          {required && <span className="text-state-danger ml-1">*</span>}
        </Label>
      </div>
      <div>{children}</div>
      {error ? (
        <p className="text-caption text-state-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-caption text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}