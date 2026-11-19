import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite';
import { MIGRATIONS, LATEST_SCHEMA_VERSION } from '../schema';
import type { OfflineStore } from '../types';

export async function createCapacitorStore(): Promise<OfflineStore> {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const db: SQLiteDBConnection = await sqlite.createConnection(
    'springs',
    false,
    'no-encryption',
    LATEST_SCHEMA_VERSION,
    false,
  );
  await db.open();

  await db.execute('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');

  const currentVersion = await readUserVersion(db);
  for (let v = currentVersion + 1; v <= LATEST_SCHEMA_VERSION; v++) {
    const statements = MIGRATIONS[v];
    if (!statements) continue;
    for (const sql of statements) {
      await db.execute(sql);
    }
    await db.execute(`PRAGMA user_version = ${v}`);
  }

  return {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const result = await db.query(sql, params as unknown[]);
      return (result.values ?? []) as T[];
    },
    async execute(sql: string, params: unknown[] = []): Promise<void> {
      await db.run(sql, params as unknown[]);
    },
    async transaction<T>(fn: (tx: OfflineStore) => Promise<T>): Promise<T> {
      await db.beginTransaction();
      try {
        const result = await fn(store);
        await db.commitTransaction();
        return result;
      } catch (err) {
        await db.rollbackTransaction();
        throw err;
      }
    },
    async close() {
      await db.close();
    },
  };
}

async function readUserVersion(db: SQLiteDBConnection): Promise<number> {
  const result = await db.query('PRAGMA user_version');
  const row = (result.values ?? [])[0] as { user_version?: number } | undefined;
  return row?.user_version ?? 0;
}

// Avoid circular ref inside transaction
import type { OfflineStore as Store } from '../types';
declare const store: Store;