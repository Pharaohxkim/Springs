import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ConfirmDialog, ErrorState, Skeleton, useToast } from '@/foundation/design';
import { ActionButton, Can } from '@/foundation/permissions';
import { useSetStudentAccount, useStudentAccountCandidates } from '../hooks';

interface StudentAccountSectionProps {
  studentId: string;
  studentEmail: string | null;
  profileId: string | null;
  accountFullName: string | null;
  accountEmail: string | null;
}

export function StudentAccountSection({
  studentId,
  studentEmail,
  profileId,
  accountFullName,
  accountEmail,
}: StudentAccountSectionProps) {
  const toast = useToast();
  const candidates = useStudentAccountCandidates(studentId, !profileId && !!studentEmail);
  const setAccount = useSetStudentAccount();
  const [confirmUnlink, setConfirmUnlink] = useState(false);

  const updateLink = (nextProfileId: string | null) => {
    setAccount.mutate(
      { studentId, profileId: nextProfileId },
      {
        onSuccess: () => {
          setConfirmUnlink(false);
          toast.success(nextProfileId ? 'Student account linked' : 'Student account unlinked');
        },
        onError: (error) => {
          toast.error(
            'Could not update student account',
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
        <h2 className="text-h4 font-display text-ink mb-2">Student account</h2>
        <p className="text-caption text-ink-muted mb-4">
          Link the student’s accepted Identity account to enable self-service access to their
          records and timetable.
        </p>

        {profileId ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-paper p-3">
            <div className="min-w-0">
              <div className="text-small font-medium text-ink">
                {accountFullName ?? 'Linked Identity account'}
              </div>
              <div className="text-caption text-ink-muted">
                {accountEmail ?? 'Account email unavailable'}
              </div>
            </div>
            <ActionButton
              permission="people.student.account_link"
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
        ) : !studentEmail ? (
          <p className="text-small text-ink-muted">
            Add an email address to this student record before linking an account.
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
              permission="people.student.account_link"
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
              No active Identity account with the Student role matches {studentEmail}.
            </p>
            <p className="mt-1 text-caption text-ink-muted">
              Invite an account using this email and assign the Student role. After the user
              accepts, return here to link it.
            </p>
            <Can permission="identity.user.create">
              <Link
                to="/identity/users/invite"
                className="mt-2 inline-block text-small text-petrol hover:underline"
              >
                Invite student account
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
        title="Unlink student account?"
        description="This account will no longer have student self-service access to this record or timetable."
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
