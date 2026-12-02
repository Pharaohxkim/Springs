import { SUBJECT_COLORS } from '../constants';
import { cn } from '@/foundation/design';

export interface SubjectColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  disabled?: boolean;
}

export function SubjectColorPicker({ value, onChange, disabled }: SubjectColorPickerProps) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {SUBJECT_COLORS.map((c) => {
        const selected = c.toLowerCase() === value.toLowerCase();
        return (
          <button
            key={c}
            type="button"
            onClick={() => onChange(c)}
            disabled={disabled}
            aria-label={`Use color ${c}`}
            className={cn(
              'h-7 w-7 rounded-pill transition-transform duration-fast press',
              'ring-offset-2 ring-offset-paper-raised',
              selected ? 'ring-2 ring-ink' : 'ring-1 ring-line hover:ring-line-strong',
              disabled && 'opacity-50 cursor-not-allowed',
            )}
            style={{ backgroundColor: c }}
          />
        );
      })}
    </div>
  );
}