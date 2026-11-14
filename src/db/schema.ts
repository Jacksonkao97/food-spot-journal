import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';

/**
 * Database schema: the single source of truth for tables and columns.
 * After changing it, run `npm run db:generate` and commit the new migration.
 * See docs/PLAN.md §5 and ADR 0002.
 */

export const SYNC_STATUSES = ['pending', 'synced'] as const;
export type SyncStatus = (typeof SYNC_STATUSES)[number];

/** Columns every table shares, so rows are ready for Phase 2 sync. */
const syncColumns = {
  /** UUID, generated on the device so ids never collide across devices. */
  id: text('id').primaryKey(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date()),
  /** Soft delete: set instead of removing the row, so the deletion can sync. */
  deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
  syncStatus: text('sync_status', { enum: SYNC_STATUSES }).notNull().default('pending'),
};

/** CHECK constraint keeping `sync_status` to the known values. */
const syncStatusCheck = (tableName: string, column: AnySQLiteColumn) =>
  check(`${tableName}_sync_status_check`, sql`${column} in ('pending', 'synced')`);

/** A named place. Visit count and average rating are derived from its entries, never stored. */
export const spots = sqliteTable(
  'spots',
  {
    ...syncColumns,
    name: text('name').notNull(),
    /** Optional, prefilled by reverse geocoding. */
    address: text('address'),
    lat: real('lat').notNull(),
    lng: real('lng').notNull(),
  },
  (t) => [
    // Lets the nearby-spot query narrow by a lat/lng bounding box before measuring distance.
    index('spots_lat_lng_idx').on(t.lat, t.lng),
    syncStatusCheck('spots', t.syncStatus),
  ],
);

/** One meal at a spot. */
export const entries = sqliteTable(
  'entries',
  {
    ...syncColumns,
    spotId: text('spot_id')
      .notNull()
      .references(() => spots.id, { onDelete: 'cascade' }),
    dishName: text('dish_name').notNull(),
    /** Whole stars, 1 to 5. */
    rating: integer('rating').notNull(),
    notes: text('notes'),
    visitedAt: integer('visited_at', { mode: 'timestamp_ms' }).notNull(),
    /** Where the photo was taken; may differ slightly from the spot's location. */
    lat: real('lat').notNull(),
    lng: real('lng').notNull(),
  },
  (t) => [
    index('entries_spot_id_idx').on(t.spotId),
    index('entries_visited_at_idx').on(t.visitedAt),
    check('entries_rating_check', sql`${t.rating} between 1 and 5`),
    syncStatusCheck('entries', t.syncStatus),
  ],
);

/** Photos of an entry. v1 shows one per entry; the table allows more later without a migration. */
export const entryPhotos = sqliteTable(
  'entry_photos',
  {
    ...syncColumns,
    entryId: text('entry_id')
      .notNull()
      .references(() => entries.id, { onDelete: 'cascade' }),
    /** Relative to the app's document directory, which can move between installs on iOS. */
    localPath: text('local_path').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    /** Firebase Storage URL, null until Phase 2. */
    remoteUrl: text('remote_url'),
  },
  (t) => [
    index('entry_photos_entry_id_idx').on(t.entryId),
    syncStatusCheck('entry_photos', t.syncStatus),
  ],
);

export type SpotRow = typeof spots.$inferSelect;
export type NewSpotRow = typeof spots.$inferInsert;
export type EntryRow = typeof entries.$inferSelect;
export type NewEntryRow = typeof entries.$inferInsert;
export type EntryPhotoRow = typeof entryPhotos.$inferSelect;
export type NewEntryPhotoRow = typeof entryPhotos.$inferInsert;
