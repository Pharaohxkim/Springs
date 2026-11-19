import { useState } from 'react';
import { Field } from '@/foundation/design/primitives/Field';
import { Input } from '@/foundation/design/primitives/Input';
import { Button } from '@/foundation/design/primitives/Button';
import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { RuledRule } from '@/foundation/design/primitives/Separator';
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

  const handleChangePassword = async () => {
    if (newPassword.length < 8) {
      toast.error('Password too short', 'Use at least 8 characters.');
      return;
    }
    if (newPassword !== confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (error) {
      toast.error('Could not update password', error.message);
      return;
    }
    toast.success('Password updated');
    setNewPassword('');
    setConfirm('');
  };

  return (
    <div>
      <SectionHeader
        title="Security"
        description="Manage your password and active sessions."
      />

      <div className="grid gap-5">
        <Field label="Email">
          <Input value={email} readOnly disabled />
        </Field>
        <Field label="New password" hint="At least 8 characters.">
          <Input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
          />
        </Field>
        <Field label="Confirm new password">
          <Input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
          />
        </Field>
      </div>

      <div className="mt-6">
        <Button
          variant="primary"
          onClick={() => void handleChangePassword()}
          disabled={busy || newPassword.length === 0 || confirm.length === 0}
          loading={busy}
        >
          Update password
        </Button>
      </div>

      <RuledRule className="my-8" />

      <SectionHeader
        title="Active sessions"
        description="Sign out other devices if you notice unusual activity."
      />
      <p className="text-small text-ink-muted">
        Manage devices on the{' '}
        <a href="/settings/devices" className="text-brass hover:underline">Devices</a>{' '}
        page.
      </p>
    </div>
  );
}