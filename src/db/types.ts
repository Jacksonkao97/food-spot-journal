import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Any synchronous SQLite database with our schema: expo-sqlite in the app,
 * better-sqlite3 in tests. Repositories take this, so the same code runs in both.
 */
export type Database = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
