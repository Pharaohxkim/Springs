import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { MIGRATIONS, LATEST_SCHEMA_VERSION } from '../schema';
import type { OfflineStore } from '../types';

export async function createWasmStore(): Promise<OfflineStore> {
  const sqlite3 = await sqlite3InitModule();
  const poolUtil = await sqlite3.installOpfsSAHPoolVfs({ name: 'springs' });
  const db = new poolUtil.OpfsSAHPoolDb('/springs.db');

  db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');

  const versionRow = db.selectObject('PRAGMA user_version') as { user_version?: number } | undefined;
  const currentVersion = versionRow?.user_version ?? 0;

  for (let v = currentVersion + 1; v <= LATEST_SCHEMA_VERSION; v++) {
    const statements = MIGRATIONS[v];
    if (!statements) continue;
    for (const sql of statements) {
      db.exec(sql);
    }
    db.exec(`PRAGMA user_version = ${v}`);
  }

  return {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const stmt = db.prepare(sql);
      try {
        stmt.bind(params);
        const rows: T[] = [];
        while (stmt.step()) {
          rows.push(stmt.get({}) as T);
        }
        return rows;
      } finally {
        stmt.finalize();
      }
    },
    async execute(sql: string, params: unknown[] = []): Promise<void> {
      const stmt = db.prepare(sql);
      try {
        stmt.bind(params);
        stmt.step();
      } finally {
        stmt.finalize();
      }
    },
    async transaction<T>(fn: (tx: OfflineStore) => Promise<T>): Promise<T> {
      db.exec('BEGIN');
      try {
        const result = await fn(store);
        db.exec('COMMIT');
        return result;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
    async close() {
      db.close();
    },
  };
}