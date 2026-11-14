import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

export const DATABASE_NAME = 'food-spot-journal.db';

/** The on-device SQLite database, opened once for the app's lifetime. */
const sqlite = openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });

// SQLite leaves foreign keys off unless each connection asks for them.
sqlite.execSync('PRAGMA foreign_keys = ON;');

export const db = drizzle(sqlite, { schema });

export type AppDatabase = typeof db;
