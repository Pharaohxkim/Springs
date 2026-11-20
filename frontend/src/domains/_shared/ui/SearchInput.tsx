import { MagnifyingGlass } from '@phosphor-icons/react';
import { Input } from '@/foundation/design';

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  'aria-label'?: string;
  className?: string;
}

export function SearchInput({ value, onChange, placeholder, className, 'aria-label': ariaLabel }: SearchInputProps) {
  return (
    <div className={className ?? 'relative flex-1 min-w-[200px] max-w-sm'}>
      <MagnifyingGlass
        size={16}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none"
        aria-hidden
      />
      <Input
        aria-label={ariaLabel ?? placeholder ?? 'Search'}
        placeholder={placeholder ?? 'Search…'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pl-9"
      />
    </div>
  );
}