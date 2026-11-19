import { getOfflineStore } from './factory';
import { getSchoolId } from '@/foundation/school';
import type { CacheEntity } from './types';

export async function writeCache(
  domain: string,
  entity: string,
  cacheId: string,
  payload: unknown,
  ttl_s: number | null = null,
): Promise<void> {
  const store = await getOfflineStore();
  const schoolId = await getSchoolId();
  await store.execute(
    `insert into cache_entities (domain, entity, cache_id, school_id, payload, fetched_at, ttl_s)
     values (?, ?, ?, ?, ?, ?, ?)
     on conflict (domain, entity, cache_id) do update set
       payload = excluded.payload,
       fetched_at = excluded.fetched_at,
       ttl_s = excluded.ttl_s`,
    [domain, entity, cacheId, schoolId, JSON.stringify(payload), new Date().toISOString(), ttl_s],
  );
}

export async function readCache<T>(
  domain: string,
  entity: string,
  cacheId: string,
): Promise<T | null> {
  const store = await getOfflineStore();
  const rows = await store.query<CacheEntity>(
    'select * from cache_entities where domain = ? and entity = ? and cache_id = ?',
    [domain, entity, cacheId],
  );
  const row = rows[0];
  if (!row) return null;
  if (row.ttl_s !== null) {
    const ageMs = Date.now() - new Date(row.fetched_at).getTime();
    if (ageMs > row.ttl_s * 1000) return null;
  }
  return JSON.parse(row.payload) as T;
}

export async function invalidateCache(domain: string, entity?: string): Promise<void> {
  const store = await getOfflineStore();
  if (entity) {
    await store.execute('delete from cache_entities where domain = ? and entity = ?', [domain, entity]);
  } else {
    await store.execute('delete from cache_entities where domain = ?', [domain]);
  }
}