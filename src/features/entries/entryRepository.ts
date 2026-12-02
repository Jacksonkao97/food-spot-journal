import { and, desc, eq, inArray, isNull, type SQL } from 'drizzle-orm';

import type { Deletion, RepositoryContext } from '@/data/types';
import { activeSpotExists } from '@/features/spots/spotRepository';
import { entries, entryPhotos, spots, type EntryPhotoRow, type EntryRow } from '@/db/schema';
import { NotFoundError } from '@/lib/errors';

import {
  entryUpdateSchema,
  newEntrySchema,
  type Entry,
  type EntryPhoto,
  type EntryUpdate,
  type EntryWithDetails,
  type NewEntry,
} from './entry.schema';

function toEntry(row: EntryRow): Entry {
  return {
    id: row.id,
    spotId: row.spotId,
    dishName: row.dishName,
    rating: row.rating,
    notes: row.notes,
    visitedAt: row.visitedAt,
    lat: row.lat,
    lng: row.lng,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toEntryPhoto(row: EntryPhotoRow): EntryPhoto {
  return {
    id: row.id,
    entryId: row.entryId,
    localPath: row.localPath,
    width: row.width,
    height: row.height,
    sortOrder: row.sortOrder,
    remoteUrl: row.remoteUrl,
  };
}

export function createEntryRepository({ db, newId, now }: RepositoryContext) {
  /** Non-deleted entries at non-deleted spots, newest visit first, with spot name and photo. */
  function selectDetails(where?: SQL, limit?: number): EntryWithDetails[] {
    const query = db
      .select({ entry: entries, spot: { id: spots.id, name: spots.name } })
      .from(entries)
      .innerJoin(spots, eq(spots.id, entries.spotId))
      .where(and(isNull(entries.deletedAt), isNull(spots.deletedAt), where))
      .orderBy(desc(entries.visitedAt), desc(entries.createdAt));
    const rows = limit === undefined ? query.all() : query.limit(limit).all();
    if (rows.length === 0) return [];

    // One query for all photos, rather than a join that would repeat entries with several photos.
    const photos = db
      .select()
      .from(entryPhotos)
      .where(
        and(
          inArray(
            entryPhotos.entryId,
            rows.map((r) => r.entry.id),
          ),
          isNull(entryPhotos.deletedAt),
        ),
      )
      .orderBy(entryPhotos.sortOrder)
      .all();
    const firstPhotoByEntry = new Map<string, EntryPhoto>();
    for (const photo of photos) {
      if (!firstPhotoByEntry.has(photo.entryId)) {
        firstPhotoByEntry.set(photo.entryId, toEntryPhoto(photo));
      }
    }

    return rows.map(({ entry, spot }) => ({
      ...toEntry(entry),
      spot,
      photo: firstPhotoByEntry.get(entry.id) ?? null,
    }));
  }

  function getById(id: string): EntryWithDetails | null {
    return selectDetails(eq(entries.id, id))[0] ?? null;
  }

  function requireActiveSpot(spotId: string) {
    if (!activeSpotExists(db, spotId)) throw new NotFoundError('Spot', spotId);
  }

  return {
    /** The Journal timeline: every entry, newest visit first. */
    listTimeline(options: { limit?: number } = {}): EntryWithDetails[] {
      return selectDetails(undefined, options.limit);
    },

    listBySpot(spotId: string): EntryWithDetails[] {
      return selectDetails(eq(entries.spotId, spotId));
    },

    getById,

    /** The photo from the spot's most recent visit, or null if it has none. */
    latestPhotoBySpot(spotId: string): EntryPhoto | null {
      const row = db
        .select({ photo: entryPhotos })
        .from(entryPhotos)
        .innerJoin(entries, eq(entries.id, entryPhotos.entryId))
        .where(
          and(eq(entries.spotId, spotId), isNull(entries.deletedAt), isNull(entryPhotos.deletedAt)),
        )
        .orderBy(desc(entries.visitedAt), desc(entries.createdAt), entryPhotos.sortOrder)
        .limit(1)
        .get();
      return row ? toEntryPhoto(row.photo) : null;
    },

    /**
     * Saves an entry and its photo, creating the spot first when it's new.
     * All rows are written in one transaction: either everything is saved or nothing is.
     */
    create(input: NewEntry): EntryWithDetails {
      const { spot: target, photo, ...values } = newEntrySchema.parse(input);
      const timestamp = now();
      const stamps = { createdAt: timestamp, updatedAt: timestamp };
      const entryId = newId();

      db.transaction((tx) => {
        let spotId: string;
        if (target.type === 'existing') {
          requireActiveSpot(target.spotId);
          spotId = target.spotId;
        } else {
          spotId = newId();
          tx.insert(spots)
            .values({ ...target.spot, id: spotId, ...stamps })
            .run();
        }

        tx.insert(entries)
          .values({ ...values, id: entryId, spotId, ...stamps })
          .run();
        tx.insert(entryPhotos)
          .values({ ...photo, id: newId(), entryId, sortOrder: 0, ...stamps })
          .run();
      });

      // The row was just written in the transaction above, so it exists.
      return getById(entryId)!;
    },

    /**
     * Changes an entry. Moving it to a new spot creates that spot in the same
     * transaction, so a failed update leaves no stray spot behind.
     */
    update(id: string, patch: EntryUpdate): EntryWithDetails {
      const { spot: target, ...values } = entryUpdateSchema.parse(patch);
      const timestamp = now();

      db.transaction((tx) => {
        let spotId: string | undefined;
        if (target?.type === 'existing') {
          requireActiveSpot(target.spotId);
          spotId = target.spotId;
        } else if (target?.type === 'new') {
          spotId = newId();
          tx.insert(spots)
            .values({ ...target.spot, id: spotId, createdAt: timestamp, updatedAt: timestamp })
            .run();
        }

        const row = tx
          .update(entries)
          .set({
            ...values,
            ...(spotId === undefined ? {} : { spotId }),
            updatedAt: timestamp,
            syncStatus: 'pending',
          })
          .where(and(eq(entries.id, id), isNull(entries.deletedAt)))
          .returning({ id: entries.id })
          .get();
        // Throwing rolls back the new spot too.
        if (!row) throw new NotFoundError('Entry', id);
      });

      return getById(id)!;
    },

    /**
     * Soft-deletes the entry and its photos. The photo files stay, so the
     * deletion can still sync and be undone. Returns the deletion's timestamp,
     * which `restore` needs.
     * TODO(Phase 2): when synced soft-deleted rows are purged, remove their files
     * with `deletePhoto` from `@/features/photos/photoStorage`.
     */
    softDelete(id: string): Deletion {
      const timestamp = now();
      const deleted = {
        deletedAt: timestamp,
        updatedAt: timestamp,
        syncStatus: 'pending' as const,
      };

      db.transaction((tx) => {
        const entry = tx
          .update(entries)
          .set(deleted)
          .where(and(eq(entries.id, id), isNull(entries.deletedAt)))
          .returning({ id: entries.id })
          .get();
        if (!entry) throw new NotFoundError('Entry', id);

        tx.update(entryPhotos)
          .set(deleted)
          .where(and(eq(entryPhotos.entryId, id), isNull(entryPhotos.deletedAt)))
          .run();
      });

      return { deletedAt: timestamp };
    },

    /**
     * Undoes `softDelete`: brings back the entry and the photos that deletion
     * removed, and nothing deleted earlier. Throws `NotFoundError` when that
     * deletion isn't there to undo, or when the entry's spot is deleted now.
     */
    restore(id: string, { deletedAt }: Deletion): EntryWithDetails {
      const restored = { deletedAt: null, updatedAt: now(), syncStatus: 'pending' as const };

      db.transaction((tx) => {
        const entry = tx
          .select({ spotId: entries.spotId })
          .from(entries)
          .where(and(eq(entries.id, id), eq(entries.deletedAt, deletedAt)))
          .get();
        if (!entry) throw new NotFoundError('Entry', id);
        requireActiveSpot(entry.spotId);

        tx.update(entries).set(restored).where(eq(entries.id, id)).run();
        tx.update(entryPhotos)
          .set(restored)
          .where(and(eq(entryPhotos.entryId, id), eq(entryPhotos.deletedAt, deletedAt)))
          .run();
      });

      return getById(id)!;
    },
  };
}

export type EntryRepository = ReturnType<typeof createEntryRepository>;
