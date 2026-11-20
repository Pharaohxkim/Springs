import * as RadixSwitch from '@radix-ui/react-switch';
import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../cn';

// ---- Checkbox ---------------------------------------------------------------

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, id, ...rest }, ref) => {
    const inputId = id ?? (label ? `checkbox-${label.replace(/\s+/g, '-').toLowerCase()}` : undefined);
    return (
      <label htmlFor={inputId} className="inline-flex items-center gap-2 cursor-pointer select-none">
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          className={cn(
            'h-4 w-4 rounded-sm border border-line bg-paper-raised',
            'checked:bg-petrol checked:border-petrol',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            className,
          )}
          {...rest}
        />
        {label && <span className="text-body text-ink">{label}</span>}
      </label>
    );
  },
);
Checkbox.displayName = 'Checkbox';

// ---- Radio ------------------------------------------------------------------

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(
  ({ className, label, id, ...rest }, ref) => {
    const inputId = id ?? (label ? `radio-${label.replace(/\s+/g, '-').toLowerCase()}` : undefined);
    return (
      <label htmlFor={inputId} className="inline-flex items-center gap-2 cursor-pointer select-none">
        <input
          ref={ref}
          id={inputId}
          type="radio"
          className={cn(
            'h-4 w-4 rounded-full border border-line bg-paper-raised',
            'checked:bg-petrol checked:border-petrol',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            className,
          )}
          {...rest}
        />
        {label && <span className="text-body text-ink">{label}</span>}
      </label>
    );
  },
);
Radio.displayName = 'Radio';

// ---- Switch -----------------------------------------------------------------

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  id?: string;
  'aria-label'?: string;
}

export function Switch({ checked, onCheckedChange, disabled, label, id, 'aria-label': ariaLabel }: SwitchProps) {
  const inputId = id ?? (label ? `switch-${label.replace(/\s+/g, '-').toLowerCase()}` : undefined);
  return (
    <label htmlFor={inputId} className="inline-flex items-center gap-3 cursor-pointer select-none">
      <RadixSwitch.Root
        id={inputId}
        aria-label={ariaLabel}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className={cn(
          'relative h-6 w-10 rounded-pill bg-line-strong transition-colors duration-fast',
          'data-[state=checked]:bg-petrol',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
        )}
      >
        <RadixSwitch.Thumb className="block h-5 w-5 rounded-full bg-paper-raised shadow-elev1 translate-x-0.5 transition-transform duration-fast data-[state=checked]:translate-x-[18px]" />
      </RadixSwitch.Root>
      {label && <span className="text-body text-ink">{label}</span>}
    </label>
  );
}