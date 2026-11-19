import type { SyncAdapter, OutboxItem, PushResult, PullTickResult } from '../types';

/**
 * A server stub for unit tests. Records every push and returns whatever the
 * test scripted. No network, no Supabase, no real server.
 */
export class StubSyncServer {
  public pushed: OutboxItem[] = [];
  public pullCalls = 0;
  public nextPushResult: PushResult = { ok: true };
  public nextPullTick: PullTickResult[] = [];

  createAdapter(domain: string): SyncAdapter {
    return {
      domain,
      version: 1,
      queryKeyPrefixes: [[domain]],
      async pullTick() {
        this.pullCalls++;
        return this.nextPullTick;
      },
      async push(item) {
        this.pushed.push(item);
        return this.nextPushResult;
      },
    };
  }

  reset(): void {
    this.pushed = [];
    this.pullCalls = 0;
    this.nextPushResult = { ok: true };
    this.nextPullTick = [];
  }
}