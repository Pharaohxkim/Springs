import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '../cn';

const baseInputClasses = cn(
  'w-full bg-paper-sunk text-ink text-body rounded-md border border-line',
  'placeholder:text-ink-faint',
  'transition-colors duration-fast ease-standard',
  'hover:border-line-strong',
  'focus:border-petrol focus:outline-none',
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
  'disabled:opacity-50 disabled:cursor-not-allowed',
  'aria-[invalid=true]:border-state-danger',
);

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...rest }, ref) => (
    <input ref={ref} className={cn(baseInputClasses, 'touch-target px-3 py-2.5 h-10', className)} {...rest} />
  ),
);
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...rest }, ref) => (
    <textarea
      ref={ref}
      className={cn(baseInputClasses, 'px-3 py-2.5 min-h-[80px] resize-y', className)}
      {...rest}
    />
  ),
);
Textarea.displayName = 'Textarea';