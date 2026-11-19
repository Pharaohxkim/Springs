import { supabase } from '@/lib/supabase';
import { captureError } from './errors';

type Level = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: Exclude<Level, 'debug'>;
  namespace: string;
  message: string;
  context: Record<string, unknown>;
  trace_id: string | null;
  route: string | null;
}

const TRACE_ID = Math.random().toString(36).slice(2);
const FLUSH_INTERVAL_MS = 5000;
const BATCH_SIZE = 20;

const buffer: LogEntry[] = [];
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
  if (sending || buffer.length === 0) return;
  sending = true;
  const batch = buffer.splice(0, buffer.length);
  try {
    const { error } = await supabase.rpc('log_app_events', { p_events: batch });
    if (error) {
      // Silent failure — logs are best-effort
      if (import.meta.env.DEV) console.warn('log flush failed', error);
    }
  } catch {
    // Silent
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

function enqueue(entry: LogEntry): void {
  buffer.push(entry);
  if (buffer.length >= BATCH_SIZE) {
    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    void flush();
  } else {
    scheduleFlush();
  }
}

export interface Logger {
  debug: (message: string, context?: Record<string, unknown>) => void;
  info: (message: string, context?: Record<string, unknown>) => void;
  warn: (message: string, context?: Record<string, unknown>) => void;
  error: (message: string, error?: unknown, context?: Record<string, unknown>) => void;
}

export function createLogger(namespace: string): Logger {
  const log = (level: Level, message: string, context?: Record<string, unknown>) => {
    if (level === 'debug') {
      if (import.meta.env.DEV) {
        // eslint-disable-next-line no-console
        console.debug(`[${namespace}] ${message}`, context ?? {});
      }
      return;
    }
    if (import.meta.env.DEV) {
      const fn = level === 'warn' ? console.warn : level === 'error' ? console.error : console.info;
      // eslint-disable-next-line no-console
      fn(`[${namespace}] ${message}`, context ?? {});
    }
    enqueue({
      level,
      namespace,
      message,
      context: context ?? {},
      trace_id: TRACE_ID,
      route: currentRoute(),
    });
  };

  return {
    debug: (m, c) => log('debug', m, c),
    info: (m, c) => log('info', m, c),
    warn: (m, c) => log('warn', m, c),
    error: (m, err, c) => {
      log('error', m, { ...c, error_message: err instanceof Error ? err.message : String(err) });
      // Also capture in error tracking for correlation
      captureError(err ?? new Error(m), { source: `${namespace}.log`, extra: c });
    },
  };
}

// Flush on visibility change so tab-close doesn't lose the last batch.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
}