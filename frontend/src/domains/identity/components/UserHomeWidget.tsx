import { Link } from 'react-router-dom';
import { Button, Skeleton } from '@/foundation/design';
import { Can } from '@/foundation/permissions';
import { useInvitations } from '../hooks';

export function UserHomeWidget() {
  const invitations = useInvitations('pending');

  return (
    <section className="rounded-md border border-line bg-paper-raised p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-micro uppercase tracking-[0.08em] text-ink-muted font-medium">
            Needs your attention
          </div>
          <h2 className="mt-1 text-h3 font-display text-ink">Identity &amp; access</h2>
        </div>
        <Can permission="identity.user.create">
          <Link
            to="/identity/users/invite"
            className="inline-flex min-h-10 items-center rounded-md bg-petrol px-3 text-small font-medium text-ink-inverse hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            Invite user
          </Link>
        </Can>
      </div>

      {invitations.isLoading ? (
        <div className="mt-4 flex items-center gap-3">
          <Skeleton className="h-8 w-12" />
          <Skeleton className="h-4 w-48" />
        </div>
      ) : invitations.error ? (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-state-danger/30 p-3"
        >
          <div>
            <p className="text-small text-state-danger">Pending invitations could not be loaded.</p>
            <p className="mt-1 text-caption text-ink-muted">{invitations.error.message}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void invitations.refetch();
            }}
          >
            Retry
          </Button>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {(invitations.data?.length ?? 0) > 0 ? (
            <>
              <div className="flex items-baseline gap-2">
                <span className="text-h2 font-display tabular-nums text-ink">
                  {invitations.data?.length ?? 0}
                </span>
                <span className="text-small text-ink-muted">
                  pending invitation{invitations.data?.length === 1 ? '' : 's'}
                </span>
              </div>
              <Link
                to="/identity/users/invite"
                className="text-small font-medium text-petrol hover:underline"
              >
                Review invitations
              </Link>
            </>
          ) : (
            <p className="text-small text-ink-muted">
              You&apos;re all caught up. No pending invitations.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
