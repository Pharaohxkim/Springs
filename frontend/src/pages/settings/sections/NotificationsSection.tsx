import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorState, Skeleton, Switch } from '@/foundation/design';
import { SectionHeader } from '@/foundation/design/navigation/SectionHeader';
import { useToast } from '@/foundation/design/overlays/Toast';
import { supabase } from '@/lib/supabase';
import { useBoot } from '@/foundation/boot';

interface Prefs {
  notification_email: boolean;
  notification_sms: boolean;
  notification_push: boolean;
}

const DEFAULT_PREFS: Prefs = {
  notification_email: true,
  notification_sms: false,
  notification_push: true,
};

const NOTIFICATION_OPTIONS: {
  key: keyof Prefs;
  label: string;
  description: string;
}[] = [
  {
    key: 'notification_email',
    label: 'Email',
    description: 'Receive account and school updates in your inbox.',
  },
  {
    key: 'notification_sms',
    label: 'SMS',
    description: 'Receive time-sensitive updates by text message.',
  },
  {
    key: 'notification_push',
    label: 'Push notifications',
    description: 'Receive updates on devices where Springs Connect is installed.',
  },
];

export function NotificationsSection() {
  const { state } = useBoot();
  const userId = state.kind === 'home' || state.kind === 'locked' ? state.session.userId : '';
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const loadSequence = useRef(0);

  const loadPreferences = useCallback(async () => {
    const requestId = ++loadSequence.current;
    const isCurrentRequest = () => loadSequence.current === requestId;

    if (!userId) {
      setLoadError('Sign in to view your notification preferences.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setLoadError(null);
    setPrefs(null);
    try {
      const { error: ensureError } = await supabase.rpc('ensure_user_preferences');
      if (ensureError) throw ensureError;

      const { data, error } = await supabase
        .from('user_preferences')
        .select('notification_email, notification_sms, notification_push')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw error;

      if (isCurrentRequest()) setPrefs(data ?? DEFAULT_PREFS);
    } catch (error: unknown) {
      if (isCurrentRequest()) {
        setLoadError(
          error instanceof Error ? error.message : 'Notification preferences could not be loaded.',
        );
      }
    } finally {
      if (isCurrentRequest()) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadPreferences();
    return () => {
      loadSequence.current += 1;
    };
  }, [loadPreferences]);

  const updatePreference = async (key: keyof Prefs, value: boolean) => {
    if (!prefs || !userId || saving) return;

    const previous = prefs;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    setSaving(true);
    try {
      const { error } = await supabase
        .from('user_preferences')
        .upsert({ user_id: userId, ...next }, { onConflict: 'user_id' });
      if (error) throw error;
    } catch (error: unknown) {
      setPrefs(previous);
      toast.error(
        'Could not save preference',
        error instanceof Error ? error.message : 'Check your connection and try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div>
        <SectionHeader
          title="Notifications"
          description="Choose how and where you want to receive updates."
        />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-md" />
          <Skeleton className="h-20 w-full rounded-md" />
          <Skeleton className="h-20 w-full rounded-md" />
        </div>
      </div>
    );
  }

  if (loadError || !prefs) {
    return (
      <div>
        <SectionHeader
          title="Notifications"
          description="Choose how and where you want to receive updates."
        />
        <ErrorState
          title="Notification preferences unavailable"
          message={loadError ?? 'Your preferences could not be loaded.'}
          onRetry={() => {
            void loadPreferences();
          }}
        />
      </div>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Notifications"
        description="Choose how and where you want to receive updates."
        actions={
          <span className="text-caption text-ink-muted" role="status" aria-live="polite">
            {saving ? 'Saving…' : 'Changes save automatically'}
          </span>
        }
      />

      <div className="flex flex-col gap-3">
        {NOTIFICATION_OPTIONS.map(({ key, label, description }) => (
          <div
            key={key}
            className="flex items-center justify-between gap-4 rounded-md border border-line bg-paper p-4 transition-colors duration-fast hover:bg-paper-raised sm:px-5"
          >
            <div className="min-w-0">
              <h3 className="text-small font-medium text-ink">{label}</h3>
              <p className="mt-1 text-caption text-ink-muted">{description}</p>
            </div>
            <Switch
              checked={prefs[key]}
              onCheckedChange={(value) => {
                void updatePreference(key, value);
              }}
              disabled={saving}
              aria-label={`${label} notifications`}
            />
          </div>
        ))}
      </div>

      <div className="mt-5 flex items-start gap-3 rounded-md border border-state-info/20 bg-state-info/5 p-4">
        <p className="text-caption text-ink-muted">
          You can update these delivery choices at any time. Changes are saved to your account
          automatically.
        </p>
      </div>
    </div>
  );
}
