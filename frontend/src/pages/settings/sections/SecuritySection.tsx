import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRightIcon, KeyIcon, MonitorIcon } from '@phosphor-icons/react';
import { Button, Field, Input } from '@/foundation/design';
import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { useToast } from '@/foundation/design/overlays/Toast';
import { supabase } from '@/lib/supabase';
import { useBoot } from '@/foundation/boot';

export function SecuritySection() {
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const { state } = useBoot();
  const email = state.kind === 'home' || state.kind === 'locked' ? state.session.email : '';
  const passwordTooShort = newPassword.length > 0 && newPassword.length < 8;
  const passwordsDoNotMatch = confirm.length > 0 && newPassword !== confirm;

  const handleChangePassword = async () => {
    if (newPassword.length < 8 || newPassword !== confirm || busy) return;

    setBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        toast.error('Could not update password', error.message);
        return;
      }

      toast.success('Password updated');
      setNewPassword('');
      setConfirm('');
    } catch (error: unknown) {
      toast.error(
        'Could not update password',
        error instanceof Error ? error.message : 'Check your connection and try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title="Security"
        description="Protect your account and review where you are signed in."
      />

      <div className="flex flex-col gap-5">
        <section className="rounded-md border border-line bg-paper p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-petrol/10 text-petrol">
              <KeyIcon size={20} weight="bold" />
            </span>
            <div className="min-w-0">
              <h3 className="text-h4 font-display text-ink">Change password</h3>
              <p className="mt-1 text-small text-ink-muted">
                Use at least 8 characters and choose a password you do not use elsewhere.
              </p>
            </div>
          </div>

          <form
            className="mt-5"
            onSubmit={(event) => {
              event.preventDefault();
              void handleChangePassword();
            }}
          >
            <div className="grid gap-5 md:grid-cols-2">
              <Field label="Sign-in email">
                <Input value={email} readOnly disabled />
              </Field>
              <div className="hidden md:block" aria-hidden />
              <Field
                label="New password"
                hint="At least 8 characters."
                {...(passwordTooShort ? { error: 'Use at least 8 characters.' } : {})}
              >
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(event) => {
                    setNewPassword(event.target.value);
                  }}
                  autoComplete="new-password"
                  minLength={8}
                />
              </Field>
              <Field
                label="Confirm new password"
                {...(passwordsDoNotMatch ? { error: 'Passwords do not match.' } : {})}
              >
                <Input
                  type="password"
                  value={confirm}
                  onChange={(event) => {
                    setConfirm(event.target.value);
                  }}
                  autoComplete="new-password"
                  minLength={8}
                />
              </Field>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="text-caption text-ink-muted">
                You will remain signed in on this device.
              </p>
              <Button
                type="submit"
                variant="primary"
                disabled={
                  busy || newPassword.length < 8 || confirm.length === 0 || newPassword !== confirm
                }
                loading={busy}
              >
                Update password
              </Button>
            </div>
          </form>
        </section>

        <section className="flex flex-col gap-4 rounded-md border border-line bg-paper p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-brass-soft text-ink">
              <MonitorIcon size={20} weight="bold" />
            </span>
            <div>
              <h3 className="text-h4 font-display text-ink">Active sessions</h3>
              <p className="mt-1 max-w-xl text-small text-ink-muted">
                Review your registered devices and sign out sessions you do not recognize.
              </p>
            </div>
          </div>
          <Link
            to="/settings/devices"
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-pill border border-line bg-paper-raised px-4 text-small font-medium text-ink transition-colors duration-fast hover:bg-paper-sunk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]"
          >
            Manage devices
            <ArrowRightIcon size={16} weight="bold" />
          </Link>
        </section>
      </div>
    </div>
  );
}
