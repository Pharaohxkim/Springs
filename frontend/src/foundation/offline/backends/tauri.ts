import Database from '@tauri-apps/plugin-sql';
import { MIGRATIONS, LATEST_SCHEMA_VERSION } from '../schema';
import type { OfflineStore } from '../types';

export async function createTauriStore(): Promise<OfflineStore> {
  const db = await Database.load('sqlite:springs.db');

  await db.execute('PRAGMA journal_mode=WAL;');
  await db.execute('PRAGMA foreign_keys=ON;');

  const versionRows = await db.select<Array<{ user_version: number }>>('PRAGMA user_version');
  const currentVersion = versionRows[0]?.user_version ?? 0;

  for (let v = currentVersion + 1; v <= LATEST_SCHEMA_VERSION; v++) {
    const statements = MIGRATIONS[v];
    if (!statements) continue;
    for (const sql of statements) {
      await db.execute(sql);
    }
    await db.execute(`PRAGMA user_version = ${v}`);
  }

  const store: OfflineStore = {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      return db.select<T[]>(sql, params);
    },
    async execute(sql: string, params: unknown[] = []): Promise<void> {
      await db.execute(sql, params);
    },
    async transaction<T>(fn: (tx: OfflineStore) => Promise<T>): Promise<T> {
      await db.execute('BEGIN');
      try {
        const result = await fn(store);
        await db.execute('COMMIT');
        return result;
      } catch (err) {
        await db.execute('ROLLBACK');
        throw err;
      }
    },
    async close() {
      // Tauri DB instances are shared; do not close.
    },
  };
  return store;
}