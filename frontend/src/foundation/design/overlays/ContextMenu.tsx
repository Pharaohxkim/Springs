import * as RadixMenu from '@radix-ui/react-dropdown-menu';
import type { ReactNode } from 'react';
import { cn } from '../cn';

export interface ContextMenuItem {
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
  separatorBefore?: boolean;
}

export interface ContextMenuProps {
  trigger: ReactNode;
  items: ContextMenuItem[];
  align?: 'start' | 'end';
}

export function ContextMenu({ trigger, items, align = 'end' }: ContextMenuProps) {
  return (
    <RadixMenu.Root>
      <RadixMenu.Trigger asChild>{trigger}</RadixMenu.Trigger>
      <RadixMenu.Portal>
        <RadixMenu.Content
          align={align}
          sideOffset={6}
          className="z-50 min-w-[180px] bg-paper-raised border border-line rounded-md shadow-elev2 p-1 data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-95 duration-fast"
        >
          {items.map((item, i) => (
            <div key={`${item.label}-${i}`}>
              {item.separatorBefore && <RadixMenu.Separator className="h-px bg-line my-1" />}
              <RadixMenu.Item
                disabled={item.disabled}
                onSelect={item.onSelect}
                className={cn(
                  'flex items-center gap-2 px-3 py-2 rounded-sm text-small cursor-pointer outline-none select-none',
                  'data-[highlighted]:bg-paper-sunk',
                  'data-[disabled]:opacity-50 data-[disabled]:cursor-not-allowed',
                  item.destructive ? 'text-state-danger' : 'text-ink',
                )}
              >
                {item.icon}
                {item.label}
              </RadixMenu.Item>
            </div>
          ))}
        </RadixMenu.Content>
      </RadixMenu.Portal>
    </RadixMenu.Root>
  );
}