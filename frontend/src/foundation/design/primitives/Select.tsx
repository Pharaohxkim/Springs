import * as RadixSelect from '@radix-ui/react-select';
import { Check, CaretDown } from '@phosphor-icons/react';
import { forwardRef, useRef, useState, type AriaAttributes } from 'react';
import { cn } from '../cn';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  value: string;
  onValueChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: AriaAttributes['aria-invalid'];
  'aria-required'?: boolean;
  className?: string;
  'aria-label'?: string;
}

export function Select({
  value,
  onValueChange,
  options,
  placeholder,
  disabled,
  required,
  id,
  'aria-describedby': ariaDescribedBy,
  'aria-invalid': ariaInvalid,
  'aria-required': ariaRequired,
  className,
  'aria-label': ariaLabel,
}: SelectProps) {
  const emptyOption = options.find((option) => option.value === '');
  const displayedOptions = options.filter((option) => option.value !== '');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [portalContainer, setPortalContainer] = useState<HTMLElement>();

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    setPortalContainer(
      nextOpen ? triggerRef.current?.closest('dialog') ?? undefined : undefined,
    );
  };

  return (
    <RadixSelect.Root
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      required={required}
      open={open}
      onOpenChange={handleOpenChange}
    >
      <RadixSelect.Trigger
        ref={triggerRef}
        id={id}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        aria-required={ariaRequired}
        className={cn(
          'w-full bg-paper-sunk text-ink text-body rounded-md border border-line',
          'touch-target px-3 h-10 flex items-center justify-between gap-2',
          'hover:border-line-strong',
          'focus:border-petrol focus:outline-none',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          'data-[placeholder]:text-ink-faint',
          className,
        )}
      >
        <RadixSelect.Value placeholder={placeholder ?? emptyOption?.label ?? 'Select…'} />
        <RadixSelect.Icon>
          <CaretDown size={14} weight="bold" className="text-ink-muted" />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>

      <RadixSelect.Portal container={portalContainer}>
        <RadixSelect.Content
          position="popper"
          sideOffset={4}
          className="z-50 bg-paper-raised border border-line rounded-md shadow-elev2 min-w-[var(--radix-select-trigger-width)] overflow-hidden"
        >
          <RadixSelect.Viewport className="p-1">
            {displayedOptions.map((opt) => (
              <SelectItem
                key={opt.value}
                value={opt.value}
                {...(opt.disabled ? { disabled: true } : {})}
              >
                {opt.label}
              </SelectItem>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}

const SelectItem = forwardRef<
  HTMLDivElement,
  { value: string; disabled?: boolean; children: React.ReactNode }
>(({ value, disabled, children }, ref) => (
  <RadixSelect.Item
    ref={ref}
    value={value}
    disabled={disabled}
    className={cn(
      'flex items-center justify-between gap-2 px-3 py-2 rounded-sm text-small text-ink',
      'cursor-pointer outline-none select-none',
      'data-[highlighted]:bg-paper-sunk',
      'data-[disabled]:opacity-50 data-[disabled]:cursor-not-allowed',
    )}
  >
    <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
    <RadixSelect.ItemIndicator>
      <Check size={14} weight="bold" className="text-brass" />
    </RadixSelect.ItemIndicator>
  </RadixSelect.Item>
));
SelectItem.displayName = 'SelectItem';