import { cloneElement, forwardRef, useId, type AriaAttributes, type LabelHTMLAttributes, type ReactElement } from 'react';
import { cn } from '../cn';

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
  id?: string;
  children: ReactElement<FieldControlProps>;
  className?: string;
}

interface FieldControlProps {
  id?: string;
  required?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: AriaAttributes['aria-invalid'];
  'aria-required'?: boolean;
}

export function Field({ label, hint, error, required, id, children, className }: FieldProps) {
  const generatedId = useId();
  const controlId = children.props.id ?? id ?? `field-${generatedId}`;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  const describedBy = [children.props['aria-describedby'], errorId ?? hintId].filter(Boolean).join(' ');
  const control = cloneElement(children, {
    id: controlId,
    ...(required || children.props.required ? { required: true } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
    ...(error ? { 'aria-invalid': true } : {}),
    ...(required || children.props['aria-required'] ? { 'aria-required': true } : {}),
  });

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-baseline justify-between">
        <Label htmlFor={controlId}>
          {label}
          {required && <span className="text-state-danger ml-1">*</span>}
        </Label>
      </div>
      <div>{control}</div>
      {error ? (
        <p id={errorId} className="text-caption text-state-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-caption text-ink-muted">{hint}</p>
      ) : null}
    </div>
  );
}