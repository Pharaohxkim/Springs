import { expect } from 'vitest';
import { getOfflineStore } from '../factory';
import { enqueue } from '../outbox';
import { syncEngine } from '../engine';
import type { SyncAdapter, PushResult } from '../types';

interface StubBehavior {
  failNext?: PushResult;
  delayMs?: number;
}

export async function runConformance(adapter: SyncAdapter, behavior: StubBehavior = {}) {
  const store = await getOfflineStore();

  // 1. Enqueue a routine item.
  const id = await enqueue({
    domain: adapter.domain,
    action: 'conformance_create',
    payload: { title: 'Conformance test' },
    sensitivity: 'routine',
  });

  const queued = await store.query<{ id: string; status: string }>(
    'select id, status from outbox where id = ?',
    [id],
  );
  expect(queued[0]?.status).toBe('pending');

  // 2. Drain with a simulated failure.
  const originalPush = adapter.push;
  adapter.push = async () => behavior.failNext ?? { ok: true };

  if (behavior.delayMs) await new Promise((r) => setTimeout(r, behavior.delayMs));

  await syncEngine.drain(adapter);

  const after = await store.query<{ status: string }>(
    'select status from outbox where id = ?',
    [id],
  );

  if (behavior.failNext?.ok === false) {
    const expectedStatus =
      behavior.failNext.retry_class === 'validation' || behavior.failNext.retry_class === 'conflict'
        ? 'dead'
        : behavior.failNext.retry_class === 'auth'
        ? 'blocked'
        : 'pending';
    expect(after[0]?.status).toBe(expectedStatus);
  } else {
    expect(after[0]?.status).toBe('confirmed');
  }

  // Cleanup
  await store.execute('delete from outbox where id = ?', [id]);
  adapter.push = originalPush;
}