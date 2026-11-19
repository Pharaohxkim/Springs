import { useEffect, useState } from 'react';
import { Switch } from '@/foundation/design/primitives/Toggle';
import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { useToast } from '@/foundation/design/overlays/Toast';
import { supabase } from '@/lib/supabase';
import { useBoot } from '@/foundation/boot';

interface Prefs {
  notification_email: boolean;
  notification_sms: boolean;
  notification_push: boolean;
}

export function NotificationsSection() {
  const { state } = useBoot();
  const userId = state.kind === 'home' || state.kind === 'locked' ? state.session.userId : '';
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const toast = useToast();

  useEffect(() => {
    void (async () => {
      await supabase.rpc('ensure_user_preferences');
      const { data } = await supabase
        .from('user_preferences')
        .select('notification_email, notification_sms, notification_push')
        .eq('user_id', userId)
        .maybeSingle();
      setPrefs(
        data ?? {
          notification_email: true,
          notification_sms: false,
          notification_push: true,
        },
      );
    })();
  }, [userId]);

  const update = async (next: Prefs) => {
    setPrefs(next);
    const { error } = await supabase
      .from('user_preferences')
      .upsert({ user_id: userId, ...next }, { onConflict: 'user_id' });
    if (error) toast.error('Could not save preference', error.message);
  };

  if (!prefs) return <p className="text-small text-ink-muted">Loading…</p>;

  return (
    <div>
      <SectionHeader
        title="Notifications"
        description="Choose how you want to be notified."
      />

      <div className="flex flex-col gap-4">
        <Switch
          checked={prefs.notification_email}
          onCheckedChange={(v) => void update({ ...prefs, notification_email: v })}
          label="Email"
        />
        <Switch
          checked={prefs.notification_sms}
          onCheckedChange={(v) => void update({ ...prefs, notification_sms: v })}
          label="SMS"
        />
        <Switch
          checked={prefs.notification_push}
          onCheckedChange={(v) => void update({ ...prefs, notification_push: v })}
          label="Push notifications"
        />
      </div>
    </div>
  );
}