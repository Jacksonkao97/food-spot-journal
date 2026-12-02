import {
  and,
  avg,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  max,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import type { Deletion, RepositoryContext } from '@/data/types';
import { entries, entryPhotos, spots, type SpotRow } from '@/db/schema';
import { NotFoundError } from '@/lib/errors';
import {
  boundingBox,
  findNearbySpots,
  NEARBY_RADIUS_M,
  type Coordinates,
  type WithDistance,
} from '@/lib/geo';

import {
  newSpotSchema,
  spotUpdateSchema,
  type NewSpot,
  type Spot,
  type SpotSummary,
  type SpotUpdate,
} from './spot.schema';

export function toSpot(row: SpotRow): Spot {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    lat: row.lat,
    lng: row.lng,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function createSpotRepository({ db, newId, now }: RepositoryContext) {
  /** Spots with visit count, average rating and last visit, from non-deleted entries only. */
  function selectSummaries(where?: SQL) {
    return db
      .select({
        id: spots.id,
        name: spots.name,
        address: spots.address,
        lat: spots.lat,
        lng: spots.lng,
        createdAt: spots.createdAt,
        updatedAt: spots.updatedAt,
        visitCount: count(entries.id),
        averageRating: avg(entries.rating),
        lastVisitedAt: max(entries.visitedAt),
      })
      .from(spots)
      .leftJoin(entries, and(eq(entries.spotId, spots.id), isNull(entries.deletedAt)))
      .where(and(isNull(spots.deletedAt), where))
      .groupBy(spots.id)
      .orderBy(desc(max(entries.visitedAt)), spots.name)
      .all()
      .map((row): SpotSummary => ({
        ...row,
        averageRating: row.averageRating === null ? null : Number(row.averageRating),
      }));
  }

  return {
    /** Every spot, most recently visited first. */
    list(): SpotSummary[] {
      return selectSummaries();
    },

    getById(id: string): SpotSummary | null {
      return selectSummaries(eq(spots.id, id))[0] ?? null;
    },

    /** Spots within `radiusM` of `location`, nearest first. */
    findNearby(
      location: Coordinates,
      radiusM: number = NEARBY_RADIUS_M,
    ): WithDistance<SpotSummary>[] {
      // Cheap indexed prefilter on spots_lat_lng_idx, then exact distances in JS.
      const box = boundingBox(location, radiusM);
      const lngInBox =
        box.minLng <= box.maxLng
          ? and(gte(spots.lng, box.minLng), lte(spots.lng, box.maxLng))
          : or(gte(spots.lng, box.minLng), lte(spots.lng, box.maxLng));
      const candidates = selectSummaries(
        and(gte(spots.lat, box.minLat), lte(spots.lat, box.maxLat), lngInBox),
      );
      return findNearbySpots(location, candidates, radiusM);
    },

    create(input: NewSpot): Spot {
      const values = newSpotSchema.parse(input);
      const timestamp = now();
      const row = db
        .insert(spots)
        .values({ ...values, id: newId(), createdAt: timestamp, updatedAt: timestamp })
        .returning()
        .get();
      return toSpot(row);
    },

    update(id: string, patch: SpotUpdate): Spot {
      const values = spotUpdateSchema.parse(patch);
      const row = db
        .update(spots)
        .set({ ...values, updatedAt: now(), syncStatus: 'pending' })
        .where(and(eq(spots.id, id), isNull(spots.deletedAt)))
        .returning()
        .get();
      if (!row) throw new NotFoundError('Spot', id);
      return toSpot(row);
    },

    /**
     * Soft-deletes the spot and everything under it, so the whole deletion can
     * sync. Returns the deletion's timestamp, which `restore` needs.
     */
    softDelete(id: string): Deletion {
      const timestamp = now();
      const deleted = {
        deletedAt: timestamp,
        updatedAt: timestamp,
        syncStatus: 'pending' as const,
      };

      db.transaction((tx) => {
        const spot = tx
          .update(spots)
          .set(deleted)
          .where(and(eq(spots.id, id), isNull(spots.deletedAt)))
          .returning({ id: spots.id })
          .get();
        if (!spot) throw new NotFoundError('Spot', id);

        const spotEntryIds = tx
          .select({ id: entries.id })
          .from(entries)
          .where(eq(entries.spotId, id));
        tx.update(entryPhotos)
          .set(deleted)
          .where(and(inArray(entryPhotos.entryId, spotEntryIds), isNull(entryPhotos.deletedAt)))
          .run();
        tx.update(entries)
          .set(deleted)
          .where(and(eq(entries.spotId, id), isNull(entries.deletedAt)))
          .run();
      });

      return { deletedAt: timestamp };
    },

    /**
     * Undoes `softDelete`: brings back the spot and the entries and photos that
     * deletion removed. Visits deleted on their own before stay deleted. Throws
     * `NotFoundError` when that deletion isn't there to undo.
     */
    restore(id: string, { deletedAt }: Deletion): Spot {
      const restored = { deletedAt: null, updatedAt: now(), syncStatus: 'pending' as const };

      return db.transaction((tx) => {
        const spot = tx
          .update(spots)
          .set(restored)
          .where(and(eq(spots.id, id), eq(spots.deletedAt, deletedAt)))
          .returning()
          .get();
        if (!spot) throw new NotFoundError('Spot', id);

        const spotEntryIds = tx
          .select({ id: entries.id })
          .from(entries)
          .where(eq(entries.spotId, id));
        tx.update(entryPhotos)
          .set(restored)
          .where(
            and(inArray(entryPhotos.entryId, spotEntryIds), eq(entryPhotos.deletedAt, deletedAt)),
          )
          .run();
        tx.update(entries)
          .set(restored)
          .where(and(eq(entries.spotId, id), eq(entries.deletedAt, deletedAt)))
          .run();

        return toSpot(spot);
      });
    },
  };
}

export type SpotRepository = ReturnType<typeof createSpotRepository>;

// Exported for the entry repository, which checks a target spot exists.
export function activeSpotExists(db: RepositoryContext['db'], id: string): boolean {
  return (
    db
      .select({ one: sql<number>`1` })
      .from(spots)
      .where(and(eq(spots.id, id), isNull(spots.deletedAt)))
      .get() !== undefined
  );
}
