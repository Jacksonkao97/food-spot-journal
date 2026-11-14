import path from 'node:path';

import BetterSqlite3 from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';

import * as schema from '../schema';

export const MIGRATIONS_FOLDER = path.resolve(__dirname, '../migrations');

/**
 * A fresh in-memory database with the app's real schema and migrations,
 * running on better-sqlite3 in Node. Use one per test for isolation:
 *
 * ```ts
 * let testDb: TestDb;
 * beforeEach(() => { testDb = createTestDb(); });
 * afterEach(() => testDb.close());
 * ```
 */
export function createTestDb() {
  const sqlite = new BetterSqlite3(':memory:');
  // Same as the app's connection (src/db/client.ts).
  sqlite.pragma('foreign_keys = ON');

  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });

  return { db, sqlite, close: () => sqlite.close() };
}

export type TestDb = ReturnType<typeof createTestDb>;
