import * as Sentry from '@sentry/react';
import { supabase } from '@/lib/supabase';

const SENTRY_DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;
const SENTRY_ENV = (import.meta.env.VITE_SENTRY_ENVIRONMENT as string | undefined) ?? 'development';

let sentryInitialized = false;
let currentUserId: string | null = null;
let currentTraceId = Math.random().toString(36).slice(2);

// ----- PII scrubber ----------------------------------------------------------

const SENSITIVE_KEY_PATTERN =
  /(password|passcode|secret|token|authorization|cookie|api[_-]?key|pin|ssn|credit[_-]?card)/i;
const SENSITIVE_FIELD_PATTERN =
  /(password|passcode|secret|token|pin|ssn|credit[_-]?card|first_name|last_name|other_names|full_name|student_name|guardian_name)/i;
const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._\-+/=]+/g;
const PHONE_PATTERN = /\b(?:\+?\d{1,3}[\s\-]?)?\(?\d{3}\)?[\s\-]?\d{3}[\s\-]?\d{3,4}\b/g;

function scrubString(value: string): string {
  return value
    .replace(BEARER_PATTERN, 'Bearer [redacted]')
    .replace(EMAIL_PATTERN, '[email]')
    .replace(PHONE_PATTERN, (m) => (m.replace(/\D/g, '').length >= 9 ? '[phone]' : m));
}

function scrubValue(value: unknown, key?: string): unknown {
  if (value == null) return value;
  if (typeof value === 'string') {
    return key && SENSITIVE_FIELD_PATTERN.test(key) ? '[redacted]' : scrubString(value);
  }
  if (Array.isArray(value)) return value.map((v) => scrubValue(v));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[redacted]';
      } else {
        out[k] = scrubValue(v, k);
      }
    }
    return out;
  }
  return value;
}

function beforeSend(event: Sentry.ErrorEvent): Sentry.ErrorEvent | null {
  // Never send emails as user identifiers
  if (event.user) {
    event.user = { id: event.user.id ?? undefined, segment: event.user.segment ?? undefined };
  }
  if (event.message) event.message = scrubString(event.message);
  if (event.exception?.values) {
    for (const ex of event.exception.values) {
      if (ex.value) ex.value = scrubString(ex.value);
    }
  }
  if (event.request) {
    event.request.headers = event.request.headers
      ? (scrubValue(event.request.headers) as Record<string, string>)
      : undefined;
    event.request.data = scrubValue(event.request.data);
    delete event.request.cookies;
  }
  if (event.extra) event.extra = scrubValue(event.extra) as Record<string, unknown>;
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs.map((b) => ({
      ...b,
      message: b.message ? scrubString(b.message) : b.message,
      data: scrubValue(b.data) as Record<string, unknown> | undefined,
    }));
  }
  return event;
}

// ----- Init ------------------------------------------------------------------

export function initErrorTracking(): void {
  if (SENTRY_DSN && !sentryInitialized) {
    Sentry.init({
      dsn: SENTRY_DSN,
      environment: SENTRY_ENV,
      tracesSampleRate: Number(import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE ?? '0.1'),
      beforeSend,
      initialScope: {
        tags: { app: 'springs-connect', trace_id: currentTraceId },
      },
      ignoreErrors: [
        // Common noise that isn't actionable
        'ResizeObserver loop',
        'Non-Error promise rejection captured',
        'cancelled',
        'Network request failed',
      ],
    });
    sentryInitialized = true;
  }
}

export function setCurrentUser(userId: string | null): void {
  currentUserId = userId;
  if (sentryInitialized) {
    if (userId) {
      Sentry.setUser({ id: userId });
    } else {
      Sentry.setUser(null);
    }
  }
}

// ----- Capture ---------------------------------------------------------------

export interface CapturedError {
  /** Local reference ID — shown to the user, stored in client_errors. */
  id: string;
  /** Sentry event ID, if Sentry captured it. */
  sentry_event_id?: string;
}

interface CaptureContext {
  route?: string;
  source?: string;
  extra?: Record<string, unknown>;
}

function currentRoute(): string {
  try {
    return window.location.pathname;
  } catch {
    return 'unknown';
  }
}

/**
 * Captures an error: writes it to `client_errors` and, if Sentry is
 * configured, sends a scrubbed copy to Sentry. Returns a stable reference
 * ID the UI can display and the user can quote to support.
 */
export function captureError(
  error: unknown,
  context: CaptureContext = {},
): CapturedError {
  const id = crypto.randomUUID();
  const err = error instanceof Error ? error : new Error(String(error));
  const route = context.route ?? currentRoute();

  let sentryEventId: string | undefined;
  if (sentryInitialized) {
    sentryEventId = Sentry.captureException(err, {
      tags: { reference_id: id, source: context.source },
      extra: scrubValue(context.extra ?? {}) as Record<string, unknown>,
    });
  }

  // Fire-and-forget: write to local table so the row exists when the user
  // submits a "report problem" description.
  void supabase
    .rpc('log_client_error', {
      p_id: id,
      p_message: err.message.slice(0, 2000),
      p_stack: err.stack?.slice(0, 20000) ?? null,
      p_route: route,
      p_user_agent: navigator.userAgent,
      p_context: scrubValue({
        ...context.extra,
        source: context.source,
        user_id: currentUserId,
        trace_id: currentTraceId,
      }) as Record<string, unknown>,
      p_sentry_event_id: sentryEventId ?? null,
    })
    .then(
      () => undefined,
      (e: unknown) => {
        // If even the local write fails, at least try to log
        // (this may recurse; the buffered logger is designed to not throw)
        // eslint-disable-next-line no-console
        if (import.meta.env.DEV) console.warn('log_client_error failed', e);
      },
    );

  return { id, sentry_event_id: sentryEventId };
}

export async function describeError(id: string, description: string): Promise<void> {
  const { error } = await supabase.rpc('describe_client_error', {
    p_id: id,
    p_description: description,
  });
  if (error) throw error;
}