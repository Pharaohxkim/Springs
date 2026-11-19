export interface CacheEntity {
  domain: string;
  entity: string;
  cache_id: string;
  school_id: string;
  payload: unknown;
  version: number;
  fetched_at: string;
  ttl_s: number | null;
}

export type Sensitivity = 'routine' | 'elevated' | 'critical';
export type RetryClass = 'network' | 'auth' | 'validation' | 'conflict' | 'server';
export type OutboxStatus = 'pending' | 'inflight' | 'blocked' | 'confirmed' | 'dead';

export interface OutboxItem {
  id: string;
  domain: string;
  action: string;
  scope: Record<string, unknown> | null;
  payload: unknown;
  sensitivity: Sensitivity;
  retry_class: RetryClass;
  created_at: string;
  attempts: number;
  last_error: string | null;
  next_attempt_at: string;
  status: OutboxStatus;
  confirmed_at: string | null;
}

export type PushResult =
  | { ok: true }
  | { ok: false; retry_class: RetryClass; message: string; serverState?: unknown };

export interface PullTickResult {
  entity: string;
  latest_updated_at: string | null;
}

export interface SyncAdapter {
  domain: string;
  version: number;
  /** Ask the server: what is the latest timestamp per entity in this domain? */
  pullTick(): Promise<PullTickResult[]>;
  /** Push one outbox item to the server. Called by the engine. */
  push(item: OutboxItem): Promise<PushResult>;
  /** React Query key prefixes that this domain owns; invalidated on pull changes. */
  queryKeyPrefixes: string[][];
  /** Optional conflict resolver for elevated-sensitivity items. */
  resolveConflict?(item: OutboxItem, serverState: unknown): Promise<'local' | 'server'>;
}

export interface OfflineStore {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  execute(sql: string, params?: unknown[]): Promise<void>;
  transaction<T>(fn: (tx: OfflineStore) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}