import { StarIcon, PhoneIcon } from '@phosphor-icons/react';
import { Avatar, Separator } from '@/foundation/design';
import { RELATIONSHIP_LABELS } from '../constants';
import type { GuardianLink } from '../types';
import { cn } from '@/foundation/design';

export interface GuardianLinkCardProps {
  link: GuardianLink;
  onToggleFlag: (
    flag: 'is_primary' | 'is_emergency' | 'can_pickup' | 'has_custody',
    value: boolean,
  ) => void;
  onEdit: () => void;
  onUnlink: () => void;
  canManageLink: boolean;
  canUnlink: boolean;
  disabled?: boolean;
}

function FlagChip({
  active,
  label,
  onClick,
  disabled,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  disabled: boolean | undefined;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-caption transition-colors duration-fast press',
        active
          ? 'border-petrol/40 bg-petrol/10 text-ink font-medium'
          : 'border-line text-ink-muted hover:text-ink hover:border-line-strong',
        disabled && 'opacity-60 cursor-not-allowed',
      )}
    >
      {label}
    </button>
  );
}

export function GuardianLinkCard({
  link,
  onToggleFlag,
  onEdit,
  onUnlink,
  canManageLink,
  canUnlink,
  disabled,
}: GuardianLinkCardProps) {
  const flagDisabled = Boolean(disabled) || !canManageLink;

  return (
    <div
      className={cn(
        'bg-paper-raised border rounded-md p-4',
        link.is_primary ? 'border-brass/40' : 'border-line',
      )}
    >
      <div className="flex items-start gap-3">
        <Avatar name={link.guardian_full_name} seed={link.guardian_id} size={40} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-small font-medium text-ink truncate">
              {link.guardian_full_name}
            </span>
            <span className="text-caption text-ink-muted capitalize">
              {RELATIONSHIP_LABELS[link.relationship]}
            </span>
            {link.is_primary ? (
              <span className="inline-flex items-center gap-1 text-caption text-brass-ink font-medium">
                <StarIcon size={11} weight="fill" />
                Primary
              </span>
            ) : null}
          </div>
          <div className="mt-1 flex items-center gap-3 text-caption text-ink-muted flex-wrap">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <PhoneIcon size={11} weight="bold" />
              {link.guardian_primary_phone}
            </span>
            {link.guardian_email ? <span className="truncate">{link.guardian_email}</span> : null}
          </div>
          {link.notes ? (
            <p className="mt-1.5 text-caption text-ink-muted italic">{link.notes}</p>
          ) : null}
        </div>
      </div>

      <Separator className="my-3" />

      <div className="flex flex-wrap items-center gap-1.5">
        {!link.is_primary ? (
          <button
            type="button"
            onClick={() => {
              onToggleFlag('is_primary', true);
            }}
            disabled={flagDisabled}
            className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-caption text-ink-muted hover:text-brass-ink hover:border-brass/40 transition-colors duration-fast press disabled:opacity-60"
          >
            <StarIcon size={11} weight="bold" />
            Make primary
          </button>
        ) : null}
        <FlagChip
          active={link.has_custody}
          label={link.has_custody ? 'Custody' : 'No custody'}
          onClick={() => {
            onToggleFlag('has_custody', !link.has_custody);
          }}
          disabled={flagDisabled}
        />
        <FlagChip
          active={link.can_pickup}
          label={link.can_pickup ? 'Can pick up' : 'No pickup'}
          onClick={() => {
            onToggleFlag('can_pickup', !link.can_pickup);
          }}
          disabled={flagDisabled}
        />
        <FlagChip
          active={link.is_emergency}
          label={link.is_emergency ? 'Emergency' : 'No emergency'}
          onClick={() => {
            onToggleFlag('is_emergency', !link.is_emergency);
          }}
          disabled={flagDisabled}
        />
        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            disabled={disabled}
            className="text-caption text-petrol hover:underline disabled:opacity-60"
          >
            Edit
          </button>
          {canUnlink ? (
            <button
              type="button"
              onClick={onUnlink}
              disabled={disabled}
              className="text-caption text-state-danger hover:underline disabled:opacity-60"
            >
              Unlink
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
