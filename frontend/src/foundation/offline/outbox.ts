import { getOfflineStore } from './factory';
import type { OutboxItem, Sensitivity, RetryClass } from './types';

export interface EnqueueInput {
  domain: string;
  action: string;
  scope?: Record<string, unknown>;
  payload: unknown;
  sensitivity: Sensitivity;
  retry_class?: RetryClass;
}

export async function enqueue(input: EnqueueInput): Promise<string> {
  const store = await getOfflineStore();
  const id = crypto.randomUUID();
  const now = new Date();
  await store.execute(
    `insert into outbox
     (id, domain, action, scope, payload, sensitivity, retry_class, created_at, next_attempt_at, status)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
    [
      id,
      input.domain,
      input.action,
      input.scope ? JSON.stringify(input.scope) : null,
      JSON.stringify(input.payload),
      input.sensitivity,
      input.retry_class ?? 'network',
      now.toISOString(),
      now.toISOString(),
    ],
  );
  return id;
}

export async function getPendingForDomain(domain: string): Promise<OutboxItem[]> {
  const store = await getOfflineStore();
  const rows = await store.query<Record<string, unknown>>(
    `select * from outbox
     where domain = ?
       and status in ('pending', 'blocked')
       and next_attempt_at <= ?
     order by created_at asc`,
    [domain, new Date().toISOString()],
  );
  return rows.map(mapRow);
}

export async function markItem(
  id: string,
  update: { status: OutboxItem['status']; last_error?: string | null; next_attempt_at?: string; attempts?: number; confirmed_at?: string },
): Promise<void> {
  const store = await getOfflineStore();
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [k, v] of Object.entries(update)) {
    fields.push(`${k} = ?`);
    values.push(v);
  }
  values.push(id);
  await store.execute(`update outbox set ${fields.join(', ')} where id = ?`, values);
}

export async function confirmCritical(id: string): Promise<void> {
  const store = await getOfflineStore();
  await store.execute(
    `update outbox
     set status = 'pending', confirmed_at = ?, next_attempt_at = ?
     where id = ? and sensitivity = 'critical' and status = 'blocked'`,
    [new Date().toISOString(), new Date().toISOString(), id],
  );
}

export async function discard(id: string): Promise<void> {
  const store = await getOfflineStore();
  await store.execute(`update outbox set status = 'dead' where id = ?`, [id]);
}

function mapRow(row: Record<string, unknown>): OutboxItem {
  return {
    id: row.id as string,
    domain: row.domain as string,
    action: row.action as string,
    scope: row.scope ? JSON.parse(row.scope as string) : null,
    payload: JSON.parse(row.payload as string),
    sensitivity: row.sensitivity as OutboxItem['sensitivity'],
    retry_class: row.retry_class as OutboxItem['retry_class'],
    created_at: row.created_at as string,
    attempts: row.attempts as number,
    last_error: row.last_error as string | null,
    next_attempt_at: row.next_attempt_at as string,
    status: row.status as OutboxItem['status'],
    confirmed_at: row.confirmed_at as string | null,
  };
}