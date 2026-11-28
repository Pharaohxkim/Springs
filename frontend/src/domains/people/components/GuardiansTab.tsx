import { useState } from 'react';
import { PlusIcon } from '@phosphor-icons/react';
import { Skeleton, EmptyState, ErrorState, useToast } from '@/foundation/design';
import { ActionButton, useCan } from '@/foundation/permissions';
import { useStudentGuardians, useSetGuardianLinkFlags, useUnlinkGuardian } from '../hooks';
import { GuardianLinkCard } from './GuardianLinkCard';
import { LinkGuardianDrawer } from './LinkGuardianDrawer';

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

  return (
    <div className="flex flex-col gap-4">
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
                  if (!window.confirm(`Unlink ${link.guardian_full_name} from this student?`))
                    return;
                  unlink.mutate(
                    { studentId, guardianId: link.guardian_id },
                    {
                      onSuccess: () => {
                        toast.success('Guardian unlinked', link.guardian_full_name);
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
            </li>
          ))}
        </ul>
      )}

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
    </div>
  );
}
