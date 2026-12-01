import type { Ref } from 'react';
import { MagnifyingGlassIcon } from '@phosphor-icons/react';
import { cn, Input } from '@/foundation/design';

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  placeholder?: string;
  'aria-label'?: string;
  className?: string;
}

export function SearchInput({
  value,
  onChange,
  inputRef,
  placeholder,
  className,
  'aria-label': ariaLabel,
}: SearchInputProps) {
  return (
    <div className={cn('relative', className ?? 'flex-1 min-w-[200px] max-w-sm')}>
      <MagnifyingGlassIcon
        size={16}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
        aria-hidden
      />
      <Input
        ref={inputRef}
        aria-label={ariaLabel ?? placeholder ?? 'Search'}
        placeholder={placeholder ?? 'Search…'}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        className="!pl-10"
      />
    </div>
  );
}