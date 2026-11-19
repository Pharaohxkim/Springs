/**
 * Typed analytics event catalog. Add new events here; the DB accepts any
 * name (older client / newer server safe) but the client-side type prevents
 * typos and PII props.
 */

export interface AnalyticsEventDef {
  domain: string;
  description: string;
  props?: Record<string, 'string' | 'number' | 'boolean'>;
}

export const ANALYTICS_EVENTS = {
  'app.boot': { domain: 'app', description: 'App completed boot' },
  'app.login': { domain: 'identity', description: 'User signed in' },
  'app.logout': { domain: 'identity', description: 'User signed out' },
  'app.session_revoked': { domain: 'identity', description: 'Session was revoked' },
  'app.perf': {
    domain: 'app',
    description: 'Web Vital measurement',
    props: { metric: 'string', value: 'number', rating: 'string', route: 'string' },
  },
  'page.view': {
    domain: 'app',
    description: 'Route view',
    props: { route: 'string' },
  },
  'export.downloaded': {
    domain: 'app',
    description: 'Document exported',
    props: { format: 'string', scope: 'string' },
  },
  'import.committed': {
    domain: 'app',
    description: 'Import batch committed',
    props: { kind: 'string', committed: 'number', failed: 'number' },
  },
  'notification.opened': {
    domain: 'app',
    description: 'Notification sheet opened',
    props: { unread: 'number' },
  },
  'command.palette.used': {
    domain: 'app',
    description: 'Command palette action executed',
    props: { command_id: 'string' },
  },
} as const satisfies Record<string, AnalyticsEventDef>;

export type AnalyticsEvent = keyof typeof ANALYTICS_EVENTS;

/**
 * Sanitize a URL path so it doesn't leak PII into analytics.
 * UUIDs → :uuid; numeric IDs → :num; leaves only path structure.
 */
export function sanitizePath(path: string): string {
  return path
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:uuid')
    .replace(/\/\d+/g, '/:num');
}