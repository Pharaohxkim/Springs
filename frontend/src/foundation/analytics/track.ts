import { supabase } from '@/lib/supabase';
import { ANALYTICS_EVENTS, type AnalyticsEvent } from './catalog';

type Props = Record<string, string | number | boolean>;

interface QueuedEvent {
  event_name: string;
  props: Props;
  route: string | null;
  session_id: string | null;
}

const FLUSH_INTERVAL_MS = 5000;
const BATCH_SIZE = 20;
const SESSION_ID = Math.random().toString(36).slice(2, 12);

const queue: QueuedEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let sending = false;

function currentRoute(): string | null {
  try {
    return window.location.pathname;
  } catch {
    return null;
  }
}

async function flush(): Promise<void> {
  if (sending || queue.length === 0) return;
  sending = true;
  const batch = queue.splice(0, queue.length);
  try {
    const { error } = await supabase.rpc('log_analytics_events', { p_events: batch });
    if (error && import.meta.env.DEV) console.warn('analytics flush failed', error);
  } catch {
    // best-effort
  } finally {
    sending = false;
  }
}

function scheduleFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flush();
  }, FLUSH_INTERVAL_MS);
}

export function track(event: AnalyticsEvent, props: Props = {}): void {
  if (import.meta.env.DEV && !(event in ANALYTICS_EVENTS)) {
    console.warn(`[track] Unknown event: ${event}`);
  }
  queue.push({
    event_name: event,
    props,
    route: currentRoute(),
    session_id: SESSION_ID,
  });
  if (queue.length >= BATCH_SIZE) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    void flush();
  } else {
    scheduleFlush();
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
}