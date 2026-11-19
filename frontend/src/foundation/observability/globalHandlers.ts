import { captureError } from './errors';

let installed = false;

/**
 * Attaches window.onerror and window.onunhandledrejection handlers.
 * Guarded so double-init doesn't duplicate reports. Captures are scrubbed
 * by captureError's beforeSend (for Sentry) and by its own explicit
 * scrubbing (for local client_errors).
 */
export function installGlobalHandlers(): void {
  if (installed) return;
  installed = true;

  window.addEventListener('error', (event) => {
    // Ignore benign resource-load errors that have no `error` attached.
    if (!event.error && !event.message) return;
    captureError(event.error ?? new Error(event.message), {
      source: 'window.error',
      extra: {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const err =
      event.reason instanceof Error ? event.reason : new Error(String(event.reason ?? 'Unknown'));
    captureError(err, { source: 'unhandledrejection' });
  });
}