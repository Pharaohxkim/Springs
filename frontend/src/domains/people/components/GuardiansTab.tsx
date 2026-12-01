import { useState } from 'react';
import { PhoneCallIcon, PlusIcon } from '@phosphor-icons/react';
import { Skeleton, EmptyState, ErrorState, ConfirmDialog, useToast } from '@/foundation/design';
import { ActionButton, useCan } from '@/foundation/permissions';
import { useStudentGuardians, useSetGuardianLinkFlags, useUnlinkGuardian } from '../hooks';
import { GuardianLinkCard } from './GuardianLinkCard';
import { LinkGuardianDrawer } from './LinkGuardianDrawer';
import type { GuardianLink } from '../types';

type GuardianLinkFlag = 'is_primary' | 'is_emergency' | 'can_pickup' | 'has_custody';

function getFlagUpdate(flag: GuardianLinkFlag, value: boolean) {
  switch (flag) {
    case 'is_primary':
      return { isPrimary: value };
    case 'is_emergency':
      return { isEmergency: value };
    case 'can_pickup':
      return { canPickup: value };
    case 'has_custody':
      return { hasCustody: value };
  }
}

export function GuardiansTab({ studentId }: { studentId: string }) {
  const toast = useToast();
  const { data, isLoading, error, refetch } = useStudentGuardians(studentId);
  const setFlags = useSetGuardianLinkFlags();
  const unlink = useUnlinkGuardian();
  const { allowed: canManageLink } = useCan('people.guardian.link');
  const { allowed: canCreate } = useCan('people.guardian.create');
  const { allowed: canUnlink } = useCan('people.guardian.unlink');
  const [linkOpen, setLinkOpen] = useState(false);
  const [unlinkTarget, setUnlinkTarget] = useState<GuardianLink | null>(null);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-32 w-full rounded-md" />
        <Skeleton className="h-32 w-full rounded-md" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Couldn't load linked guardians"
        message={error.message || 'Check your connection and try again.'}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  const links = data ?? [];
  const linkCount = String(links.length);
  const primaryGuardian = links.find((link) => link.is_primary) ?? links[0];
  const callTarget = primaryGuardian?.guardian_primary_phone.replace(/[^\d+]/g, '');

  return (
    <div className={`flex flex-col gap-4 ${primaryGuardian ? 'pb-20 lg:pb-0' : ''}`}>
      <div className="flex items-center justify-between">
        <p className="text-caption text-ink-muted">
          {links.length === 0
            ? 'No guardians linked yet.'
            : `${linkCount} guardian${links.length === 1 ? '' : 's'} linked`}
        </p>
        <ActionButton
          permission="people.guardian.link"
          deniedFallback={null}
          variant="secondary"
          size="sm"
          onClick={() => {
            setLinkOpen(true);
          }}
        >
          <PlusIcon size={14} weight="bold" />
          Link guardian
        </ActionButton>
      </div>

      {links.length === 0 ? (
        <EmptyState
          title="No guardians linked"
          description="Link a parent, guardian, or sponsor so the school can reach them."
          action={
            <ActionButton
              permission="people.guardian.link"
              deniedFallback={null}
              variant="primary"
              size="md"
              onClick={() => {
                setLinkOpen(true);
              }}
            >
              <PlusIcon size={16} weight="bold" />
              Link guardian
            </ActionButton>
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {links.map((link) => (
            <li key={link.link_id}>
              <GuardianLinkCard
                link={link}
                canManageLink={canManageLink}
                canUnlink={canUnlink}
                onToggleFlag={(flag, value) => {
                  setFlags.mutate(
                    {
                      studentId,
                      guardianId: link.guardian_id,
                      ...getFlagUpdate(flag, value),
                    },
                    {
                      onSuccess: () => {
                        toast.success('Flag updated');
                        void refetch();
                      },
                      onError: (err) => {
                        toast.error(
                          'Update failed',
                          err instanceof Error ? err.message : 'The guardian link was not updated.',
                        );
                      },
                    },
                  );
                }}
                onEdit={() => {
                  window.location.href = `/people/guardians/${link.guardian_id}`;
                }}
                disabled={setFlags.isPending || unlink.isPending}
                onUnlink={() => {
                  setUnlinkTarget(link);
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {primaryGuardian && callTarget ? (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t border-line bg-paper-raised/95 px-4 py-3 shadow-elev2 backdrop-blur-sm lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-0">
          <a
            href={`tel:${callTarget}`}
            aria-label={`Call ${primaryGuardian.is_primary ? 'primary guardian' : 'guardian'} ${primaryGuardian.guardian_full_name}`}
            className="touch-target inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-petrol px-4 text-small font-semibold text-ink-inverse shadow-elev1 transition-colors duration-fast hover:bg-petrol-hover active:bg-petrol-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            <PhoneCallIcon size={18} weight="bold" />
            <span>Call guardian</span>
            <span aria-hidden="true" className="text-ink-inverse/60">·</span>
            <span className="min-w-0 max-w-[45%] truncate font-normal text-ink-inverse/80">
              {primaryGuardian.guardian_full_name}
            </span>
          </a>
        </div>
      ) : null}

      <LinkGuardianDrawer
        open={linkOpen}
        onClose={() => {
          setLinkOpen(false);
        }}
        studentId={studentId}
        canCreate={canCreate && canManageLink}
        onLinked={() => {
          setLinkOpen(false);
          void refetch();
        }}
      />
      <ConfirmDialog
        open={unlinkTarget !== null}
        onOpenChange={(open) => {
          if (!open && !unlink.isPending) setUnlinkTarget(null);
        }}
        title="Unlink guardian?"
        {...(unlinkTarget
          ? {
              description: `${unlinkTarget.guardian_full_name} will no longer be linked to this student.`,
            }
          : {})}
        confirmLabel="Unlink guardian"
        tone="danger"
        loading={unlink.isPending}
        onConfirm={() => {
          if (!unlinkTarget) return;
          unlink.mutate(
            { studentId, guardianId: unlinkTarget.guardian_id },
            {
              onSuccess: () => {
                toast.success('Guardian unlinked', unlinkTarget.guardian_full_name);
                setUnlinkTarget(null);
                void refetch();
              },
              onError: (err) => {
                toast.error(
                  'Unlink failed',
                  err instanceof Error
                    ? err.message
                    : 'The guardian could not be unlinked.',
                );
              },
            },
          );
        }}
      />
    </div>
  );
}
