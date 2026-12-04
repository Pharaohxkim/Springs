import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog, ErrorState, Skeleton, useToast } from '@/foundation/design';
import { ActionButton, Can } from '@/foundation/permissions';
import { useGuardianAccountCandidates, useSetGuardianAccount } from '../hooks';

interface GuardianAccountSectionProps {
  guardianId: string;
  guardianEmail: string | null;
  profileId: string | null;
  accountFullName: string | null;
  accountEmail: string | null;
}

export function GuardianAccountSection({
  guardianId,
  guardianEmail,
  profileId,
  accountFullName,
  accountEmail,
}: GuardianAccountSectionProps) {
  const toast = useToast();
  const candidates = useGuardianAccountCandidates(guardianId, !profileId && !!guardianEmail);
  const setAccount = useSetGuardianAccount();
  const [confirmUnlink, setConfirmUnlink] = useState(false);

  const updateLink = (nextProfileId: string | null) => {
    setAccount.mutate(
      { guardianId, profileId: nextProfileId },
      {
        onSuccess: () => {
          setConfirmUnlink(false);
          toast.success(nextProfileId ? 'Guardian account linked' : 'Guardian account unlinked');
        },
        onError: (error) => {
          toast.error(
            'Could not update guardian account',
            error instanceof Error ? error.message : 'Try again.',
          );
        },
      },
    );
  };

  const candidate = candidates.data?.[0];

  return (
    <>
      <section className="bg-paper-raised border border-line rounded-md p-5">
        <h2 className="text-h4 font-display text-ink mb-2">Guardian account</h2>
        <p className="text-caption text-ink-muted mb-4">
          Link the guardian’s accepted Identity account to enable their role-based access to linked
          students and timetables.
        </p>

        {profileId ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-paper p-3">
            <div className="min-w-0">
              <div className="text-small font-medium text-ink">
                {accountFullName ?? 'Linked Identity account'}
              </div>
              <div className="text-caption text-ink-muted">{accountEmail ?? 'Account email unavailable'}</div>
            </div>
            <ActionButton
              permission="people.guardian.account_link"
              deniedFallback={null}
              loadingFallback={null}
              variant="secondary"
              size="sm"
              disabled={setAccount.isPending}
              onClick={() => {
                setConfirmUnlink(true);
              }}
            >
              Unlink account
            </ActionButton>
          </div>
        ) : !guardianEmail ? (
          <p className="text-small text-ink-muted">
            Add an email address to this guardian record before linking an account.
          </p>
        ) : candidates.isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : candidates.error ? (
          <ErrorState
            title="Could not find a matching account"
            message={candidates.error.message}
            onRetry={() => {
              void candidates.refetch();
            }}
          />
        ) : candidate ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-paper p-3">
            <div className="min-w-0">
              <div className="text-small font-medium text-ink">{candidate.full_name}</div>
              <div className="text-caption text-ink-muted">{candidate.email}</div>
            </div>
            <ActionButton
              permission="people.guardian.account_link"
              deniedFallback={null}
              loadingFallback={null}
              variant="primary"
              size="sm"
              loading={setAccount.isPending}
              onClick={() => {
                updateLink(candidate.profile_id);
              }}
            >
              Link account
            </ActionButton>
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-line-strong p-3">
            <p className="text-small text-ink">
              No active Identity account with the Guardian role matches {guardianEmail}.
            </p>
            <p className="mt-1 text-caption text-ink-muted">
              Invite an account using this email and assign the Guardian role. After the user
              accepts, return here to link it.
            </p>
            <Can permission="identity.user.create">
              <Link
                to="/identity/users/invite"
                className="mt-2 inline-block text-small text-petrol hover:underline"
              >
                Invite guardian account
              </Link>
            </Can>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={confirmUnlink}
        onOpenChange={(open) => {
          if (!open && !setAccount.isPending) setConfirmUnlink(false);
        }}
        title="Unlink guardian account?"
        description="This account will no longer have guardian access to this record or its linked students."
        confirmLabel="Unlink account"
        tone="danger"
        loading={setAccount.isPending}
        onConfirm={() => {
          updateLink(null);
        }}
      />
    </>
  );
}
