import { Avatar, ErrorState, Field, Input } from '@/foundation/design';
import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { useBoot } from '@/foundation/boot';
import { useMyScope } from '@/foundation/session/useMyScope';

export function ProfileSection() {
  const { state } = useBoot();
  const email = state.kind === 'home' || state.kind === 'locked' ? state.session.email : '';
  const userId = state.kind === 'home' || state.kind === 'locked' ? state.session.userId : '';
  const { scope, error, refetch } = useMyScope();
  const displayName =
    [scope?.display_name?.trim(), email.split('@')[0]?.trim()].find((name) => Boolean(name)) ??
    'Your account';

  return (
    <div>
      <SectionHeader
        title="Profile"
        description="Your account identity and the roles currently connected to it."
      />

      <div className="rounded-md border border-line bg-paper p-4 sm:p-5">
        <div className="flex items-center gap-4">
          <Avatar name={displayName} seed={userId} size={64} />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-h3 font-display text-ink">{displayName}</h3>
            <p className="mt-1 truncate text-small text-ink-muted">{email}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-pill border border-state-ok/30 bg-state-ok/10 px-2.5 py-1 text-caption font-medium text-state-ok">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-state-ok" />
              Signed in
            </span>
          </div>
        </div>

        {scope?.role_labels.length ? (
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-micro font-medium uppercase tracking-[0.08em] text-ink-muted">
              Your roles
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {scope.role_labels.map((role) => (
                <span
                  key={role}
                  className="rounded-pill border border-line bg-paper-raised px-3 py-1 text-caption text-ink"
                >
                  {role}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4">
          <ErrorState
            title="Role details could not be loaded"
            message={error.message || 'Check your connection and try again.'}
            onRetry={() => {
              void refetch();
            }}
          />
        </div>
      ) : null}

      <section className="mt-6 rounded-md border border-line bg-paper p-4 sm:p-5">
        <SectionHeader
          title="Account details"
          description="Contact an administrator if you need to change your sign-in email."
        />
        <Field label="Email address">
          <Input value={email} readOnly disabled />
        </Field>
      </section>
    </div>
  );
}
