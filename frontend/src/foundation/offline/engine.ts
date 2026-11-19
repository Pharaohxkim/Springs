import { getOfflineStore } from './factory';
import { getPendingForDomain, markItem } from './outbox';
import type { OutboxItem, SyncAdapter } from './types';

const PULL_INTERVAL_MS = 60_000;
const MAX_NETWORK_ATTEMPTS = 10;
const AUTH_BACKOFF_MS = 60_000;

type Listener = (event: EngineEvent) => void;

export type EngineEvent =
  | { type: 'push:start'; domain: string; item: OutboxItem }
  | { type: 'push:success'; domain: string; item: OutboxItem }
  | { type: 'push:retry'; domain: string; item: OutboxItem; retry_class: string; message: string }
  | { type: 'push:blocked'; domain: string; item: OutboxItem; retry_class: string; message: string }
  | { type: 'push:dead'; domain: string; item: OutboxItem; message: string }
  | { type: 'pull:changed'; domain: string; entities: string[] }
  | { type: 'queue:changed'; domain: string };

export class SyncEngine {
  private adapters = new Map<string, SyncAdapter>();
  private listeners = new Set<Listener>();
  private pullTimer: ReturnType<typeof setInterval> | null = null;
  private pushInFlight = new Set<string>();
  private running = false;

  register(adapter: SyncAdapter): void {
    this.adapters.set(adapter.domain, adapter);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): void {
    if (this.running) return;
    this.running = true;

    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
    document.addEventListener('visibilitychange', this.onVisibility);

    void this.pullAll();
    void this.pushAll();

    this.pullTimer = setInterval(() => {
      if (navigator.onLine && document.visibilityState === 'visible') {
        void this.pullAll();
        void this.pushAll();
      }
    }, PULL_INTERVAL_MS);
  }

  stop(): void {
    this.running = false;
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
    document.removeEventListener('visibilitychange', this.onVisibility);
    if (this.pullTimer) clearInterval(this.pullTimer);
  }

  async pullAll(): Promise<void> {
    for (const adapter of this.adapters.values()) {
      try {
        const ticks = await adapter.pullTick();
        const changedEntities: string[] = [];

        const store = await getOfflineStore();
        for (const tick of ticks) {
          const row = (await store.query<{ last_pull_tick: string | null }>(
            'select last_pull_tick from sync_state where domain = ?',
            [adapter.domain],
          ))[0];

          const lastSeen = row?.last_pull_tick ?? null;
          if (tick.latest_updated_at && tick.latest_updated_at !== lastSeen) {
            changedEntities.push(tick.entity);
          }
        }

        if (changedEntities.length > 0) {
          await store.execute(
            `insert into sync_state (domain, last_pull_tick, last_pull_at)
             values (?, ?, ?)
             on conflict (domain) do update set
               last_pull_tick = excluded.last_pull_tick,
               last_pull_at = excluded.last_pull_at`,
            [
              adapter.domain,
              ticks.reduce<string | null>((max, t) => (t.latest_updated_at && (!max || t.latest_updated_at > max) ? t.latest_updated_at : max), null),
              new Date().toISOString(),
            ],
          );

          this.emit({ type: 'pull:changed', domain: adapter.domain, entities: changedEntities });
        }
      } catch (err) {
        // Pull failure is non-fatal; the next tick will retry.
        console.warn(`pull failed for ${adapter.domain}`, err);
      }
    }
  }

  async pushAll(): Promise<void> {
    for (const adapter of this.adapters.values()) {
      await this.drain(adapter);
    }
  }

  async drainDomain(domain: string): Promise<void> {
    const adapter = this.adapters.get(domain);
    if (adapter) await this.drain(adapter);
  }

  async drain(adapter: SyncAdapter): Promise<void> {
    if (this.pushInFlight.has(adapter.domain)) return;
    this.pushInFlight.add(adapter.domain);

    try {
      while (navigator.onLine) {
        const items = await getPendingForDomain(adapter.domain);
        if (items.length === 0) break;

        for (const item of items) {
          // Critical items are never auto-replayed until confirmed.
          if (item.sensitivity === 'critical' && item.confirmed_at === null) {
            await markItem(item.id, { status: 'blocked', last_error: 'Awaiting user confirmation' });
            this.emit({ type: 'push:blocked', domain: adapter.domain, item, retry_class: 'auth', message: 'Needs confirmation' });
            continue;
          }

          this.emit({ type: 'push:start', domain: adapter.domain, item });

          let result;
          try {
            result = await adapter.push(item);
          } catch (err) {
            result = { ok: false as const, retry_class: 'network' as const, message: err instanceof Error ? err.message : 'Network error' };
          }

          if (result.ok) {
            await markItem(item.id, { status: 'confirmed', last_error: null });
            this.emit({ type: 'push:success', domain: adapter.domain, item });
          } else {
            await this.handleFailure(adapter, item, result);
          }
        }
      }
    } finally {
      this.pushInFlight.delete(adapter.domain);
      this.emit({ type: 'queue:changed', domain: adapter.domain });
    }
  }

  private async handleFailure(
    adapter: SyncAdapter,
    item: OutboxItem,
    result: { retry_class: string; message: string },
  ): Promise<void> {
    const attempts = item.attempts + 1;

    if (result.retry_class === 'validation' || result.retry_class === 'conflict') {
      await markItem(item.id, { status: 'dead', last_error: result.message, attempts });
      this.emit({ type: 'push:dead', domain: adapter.domain, item, message: result.message });
      return;
    }

    if (result.retry_class === 'auth') {
      await markItem(item.id, {
        status: 'blocked',
        last_error: result.message,
        attempts,
        next_attempt_at: new Date(Date.now() + AUTH_BACKOFF_MS).toISOString(),
      });
      this.emit({ type: 'push:blocked', domain: adapter.domain, item, retry_class: 'auth', message: result.message });
      return;
    }

    if (attempts >= MAX_NETWORK_ATTEMPTS) {
      await markItem(item.id, { status: 'dead', last_error: result.message, attempts });
      this.emit({ type: 'push:dead', domain: adapter.domain, item, message: result.message });
      return;
    }

    const backoffMs = Math.min(60_000, 1000 * Math.pow(2, attempts));
    await markItem(item.id, {
      status: 'pending',
      last_error: result.message,
      attempts,
      next_attempt_at: new Date(Date.now() + backoffMs).toISOString(),
    });
    this.emit({ type: 'push:retry', domain: adapter.domain, item, retry_class: result.retry_class, message: result.message });
  }

  private onOnline = () => {
    void this.pullAll();
    void this.pushAll();
  };

  private onOffline = () => {
    // No-op: pulls/pushes check navigator.onLine inside their loops.
  };

  private onVisibility = () => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
      void this.pullAll();
      void this.pushAll();
    }
  };

  private emit(event: EngineEvent): void {
    for (const listener of this.listeners) listener(event);
  }
}

// Singleton — domains register with it at boot.
export const syncEngine = new SyncEngine();