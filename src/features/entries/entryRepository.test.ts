import { createRepositories } from '@/data/repositories';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import { entries, entryPhotos, spots } from '@/db/schema';
import { NotFoundError } from '@/lib/errors';

import type { NewEntry } from './entry.schema';

const location = { lat: 25.033964, lng: 121.564468 };
const photo = { localPath: 'photos/a.jpg', width: 1600, height: 1200 };

let repos: TestRepositories;

beforeEach(() => {
  repos = createTestRepositories();
});

afterEach(() => {
  repos.close();
});

function newEntry(spotId: string, overrides: Partial<NewEntry> = {}): NewEntry {
  return {
    spot: { type: 'existing', spotId },
    dishName: 'Tonkotsu ramen',
    rating: 4,
    visitedAt: new Date('2026-11-14T12:00:00Z'),
    ...location,
    photo,
    ...overrides,
  };
}

describe('entryRepository.create', () => {
  it('saves the entry with its photo and returns it with spot details', () => {
    const spot = repos.spots.create({ name: 'Ramen Spot', ...location });

    const entry = repos.entries.create(newEntry(spot.id, { notes: '  Rich broth  ' }));

    expect(entry).toMatchObject({
      spotId: spot.id,
      dishName: 'Tonkotsu ramen',
      rating: 4,
      notes: 'Rich broth',
      spot: { id: spot.id, name: 'Ramen Spot' },
      photo: { entryId: entry.id, localPath: 'photos/a.jpg', sortOrder: 0, remoteUrl: null },
    });
  });

  it('creates a new spot in the same transaction', () => {
    const entry = repos.entries.create({
      ...newEntry('unused'),
      spot: { type: 'new', spot: { name: 'Fresh Spot', address: '2 Side St', ...location } },
    });

    expect(entry.spot.name).toBe('Fresh Spot');
    expect(repos.spots.getById(entry.spotId)).toMatchObject({
      address: '2 Side St',
      visitCount: 1,
      averageRating: 4,
    });
  });

  it('writes nothing when the target spot does not exist', () => {
    expect(() => repos.entries.create(newEntry(crypto.randomUUID()))).toThrow(NotFoundError);
    expect(repos.db.select().from(entries).all()).toEqual([]);
    expect(repos.db.select().from(entryPhotos).all()).toEqual([]);
  });

  it('rolls back the new spot and entry when a later insert fails', () => {
    const existing = repos.spots.create({ name: 'Existing', ...location });
    repos.entries.create(newEntry(existing.id));
    const takenPhotoId = repos.db.select().from(entryPhotos).get()!.id;

    // Same database, but the photo gets an id that's already used, so the last insert fails.
    const scriptedIds = [crypto.randomUUID(), crypto.randomUUID(), takenPhotoId];
    const failing = createRepositories({
      db: repos.db,
      newId: () => scriptedIds.shift()!,
      now: () => new Date(),
    });

    expect(() =>
      failing.entries.create({
        ...newEntry('unused'),
        spot: { type: 'new', spot: { name: 'Ghost Spot', ...location } },
      }),
    ).toThrow(/UNIQUE constraint failed/);
    expect(
      repos.db
        .select()
        .from(spots)
        .all()
        .map((s) => s.name),
    ).toEqual(['Existing']);
    expect(repos.db.select().from(entries).all()).toHaveLength(1);
  });

  it.each([
    ['a dish name that is too long', { dishName: 'x'.repeat(101) }, /Keep the dish name shorter/],
    ['a rating of 0', { rating: 0 }, /Pick a rating/],
    ['a half-star rating', { rating: 3.5 }, /whole number/],
  ])('rejects %s', (_label, overrides, message) => {
    const spot = repos.spots.create({ name: 'Ramen Spot', ...location });

    expect(() => repos.entries.create(newEntry(spot.id, overrides))).toThrow(message);
  });
});

describe('entryRepository reads', () => {
  it('lists the timeline newest visit first, across spots', () => {
    const a = repos.spots.create({ name: 'A', ...location });
    const b = repos.spots.create({ name: 'B', ...location });
    repos.entries.create(newEntry(a.id, { dishName: 'Oldest', visitedAt: new Date('2026-11-01') }));
    repos.entries.create(newEntry(b.id, { dishName: 'Newest', visitedAt: new Date('2026-11-10') }));
    repos.entries.create(newEntry(a.id, { dishName: 'Middle', visitedAt: new Date('2026-11-05') }));

    expect(repos.entries.listTimeline().map((e) => e.dishName)).toEqual([
      'Newest',
      'Middle',
      'Oldest',
    ]);
    expect(repos.entries.listTimeline({ limit: 2 })).toHaveLength(2);
  });

  it('breaks visit-time ties by creation time, newest first', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    repos.entries.create(newEntry(spot.id, { dishName: 'First saved' }));
    repos.tick();
    repos.entries.create(newEntry(spot.id, { dishName: 'Second saved' }));

    expect(repos.entries.listTimeline().map((e) => e.dishName)).toEqual([
      'Second saved',
      'First saved',
    ]);
  });

  it('lists only the given spot’s entries', () => {
    const a = repos.spots.create({ name: 'A', ...location });
    const b = repos.spots.create({ name: 'B', ...location });
    repos.entries.create(newEntry(a.id, { dishName: 'At A' }));
    repos.entries.create(newEntry(b.id, { dishName: 'At B' }));

    expect(repos.entries.listBySpot(a.id).map((e) => e.dishName)).toEqual(['At A']);
  });

  it('excludes deleted entries and entries of deleted spots', () => {
    const kept = repos.spots.create({ name: 'Kept', ...location });
    const gone = repos.spots.create({ name: 'Gone', ...location });
    const deletedEntry = repos.entries.create(newEntry(kept.id, { dishName: 'Deleted' }));
    repos.entries.create(newEntry(kept.id, { dishName: 'Visible' }));
    repos.entries.create(newEntry(gone.id, { dishName: 'Spot deleted' }));

    repos.entries.softDelete(deletedEntry.id);
    repos.spots.softDelete(gone.id);

    expect(repos.entries.listTimeline().map((e) => e.dishName)).toEqual(['Visible']);
    expect(repos.entries.getById(deletedEntry.id)).toBeNull();
  });

  it('returns an empty timeline for an empty journal', () => {
    expect(repos.entries.listTimeline()).toEqual([]);
  });
});

describe('entryRepository.latestPhotoBySpot', () => {
  it('returns the photo from the most recent visit to the spot', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    const other = repos.spots.create({ name: 'B', ...location });
    repos.entries.create(
      newEntry(spot.id, {
        visitedAt: new Date('2026-11-10'),
        photo: { ...photo, localPath: 'photos/latest.jpg' },
      }),
    );
    repos.entries.create(
      newEntry(spot.id, {
        visitedAt: new Date('2026-11-01'),
        photo: { ...photo, localPath: 'photos/older.jpg' },
      }),
    );
    repos.entries.create(
      newEntry(other.id, {
        visitedAt: new Date('2026-11-20'),
        photo: { ...photo, localPath: 'photos/other-spot.jpg' },
      }),
    );

    expect(repos.entries.latestPhotoBySpot(spot.id)).toMatchObject({
      localPath: 'photos/latest.jpg',
      width: 1600,
      height: 1200,
    });
  });

  it('skips deleted entries', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    repos.entries.create(
      newEntry(spot.id, {
        visitedAt: new Date('2026-11-01'),
        photo: { ...photo, localPath: 'photos/kept.jpg' },
      }),
    );
    const latest = repos.entries.create(
      newEntry(spot.id, {
        visitedAt: new Date('2026-11-10'),
        photo: { ...photo, localPath: 'photos/deleted.jpg' },
      }),
    );

    repos.entries.softDelete(latest.id);

    expect(repos.entries.latestPhotoBySpot(spot.id)?.localPath).toBe('photos/kept.jpg');
  });

  it('returns null for a spot without photos', () => {
    const spot = repos.spots.create({ name: 'A', ...location });

    expect(repos.entries.latestPhotoBySpot(spot.id)).toBeNull();
  });
});

describe('entryRepository.update', () => {
  it('updates fields, keeps the rest, bumps updatedAt and marks for sync', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    const entry = repos.entries.create(newEntry(spot.id, { notes: 'Keep me' }));
    repos.db.update(entries).set({ syncStatus: 'synced' }).run();
    repos.tick();

    const updated = repos.entries.update(entry.id, { rating: 5 });

    expect(updated).toMatchObject({ rating: 5, notes: 'Keep me', dishName: 'Tonkotsu ramen' });
    expect(updated.updatedAt).toEqual(new Date('2026-11-14T12:00:01Z'));
    expect(repos.db.select().from(entries).get()?.syncStatus).toBe('pending');
  });

  it('moves an entry to another spot, updating both spots’ figures', () => {
    const from = repos.spots.create({ name: 'From', ...location });
    const to = repos.spots.create({ name: 'To', ...location });
    const entry = repos.entries.create(newEntry(from.id));

    const moved = repos.entries.update(entry.id, { spot: { type: 'existing', spotId: to.id } });

    expect(moved.spot.name).toBe('To');
    expect(repos.spots.getById(from.id)?.visitCount).toBe(0);
    expect(repos.spots.getById(to.id)?.visitCount).toBe(1);
  });

  it('refuses to move an entry to a deleted spot', () => {
    const from = repos.spots.create({ name: 'From', ...location });
    const gone = repos.spots.create({ name: 'Gone', ...location });
    repos.spots.softDelete(gone.id);
    const entry = repos.entries.create(newEntry(from.id));

    expect(() =>
      repos.entries.update(entry.id, { spot: { type: 'existing', spotId: gone.id } }),
    ).toThrow(NotFoundError);
  });

  it('moves an entry to a new spot created in the same transaction', () => {
    const from = repos.spots.create({ name: 'From', ...location });
    const entry = repos.entries.create(newEntry(from.id));

    const moved = repos.entries.update(entry.id, {
      spot: { type: 'new', spot: { name: '  Next Door ', address: '', ...location } },
      dishName: 'Shoyu ramen',
    });

    expect(moved).toMatchObject({ dishName: 'Shoyu ramen', spot: { name: 'Next Door' } });
    expect(repos.spots.getById(moved.spotId)).toMatchObject({ address: null, visitCount: 1 });
    expect(repos.spots.getById(from.id)?.visitCount).toBe(0);
  });

  it('creates no spot when the entry to move is gone', () => {
    const from = repos.spots.create({ name: 'From', ...location });
    const entry = repos.entries.create(newEntry(from.id));
    repos.entries.softDelete(entry.id);

    expect(() =>
      repos.entries.update(entry.id, {
        spot: { type: 'new', spot: { name: 'Orphan', ...location } },
      }),
    ).toThrow(NotFoundError);
    expect(repos.spots.list().map((spot) => spot.name)).toEqual(['From']);
  });

  it('throws NotFoundError for a deleted entry', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    const entry = repos.entries.create(newEntry(spot.id));
    repos.entries.softDelete(entry.id);

    expect(() => repos.entries.update(entry.id, { rating: 2 })).toThrow(NotFoundError);
  });
});

describe('entryRepository.softDelete', () => {
  it('soft-deletes the entry and its photo', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    const entry = repos.entries.create(newEntry(spot.id));
    repos.tick();

    const deletion = repos.entries.softDelete(entry.id);

    const expected = { deletedAt: new Date('2026-11-14T12:00:01Z'), syncStatus: 'pending' };
    expect(deletion).toEqual({ deletedAt: expected.deletedAt });
    expect(repos.db.select().from(entries).get()).toMatchObject(expected);
    expect(repos.db.select().from(entryPhotos).get()).toMatchObject(expected);
  });

  it('throws NotFoundError the second time', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    const entry = repos.entries.create(newEntry(spot.id));
    repos.entries.softDelete(entry.id);

    expect(() => repos.entries.softDelete(entry.id)).toThrow(NotFoundError);
  });
});

describe('entryRepository.restore', () => {
  it('brings back the entry and its photo, marked for sync', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    const entry = repos.entries.create(newEntry(spot.id));
    const deletion = repos.entries.softDelete(entry.id);
    repos.tick();

    const restored = repos.entries.restore(entry.id, deletion);

    expect(restored).toMatchObject({ id: entry.id, photo: { localPath: 'photos/a.jpg' } });
    expect(restored.updatedAt).toEqual(new Date('2026-11-14T12:00:01Z'));
    expect(repos.db.select().from(entries).get()).toMatchObject({
      deletedAt: null,
      syncStatus: 'pending',
    });
    expect(repos.db.select().from(entryPhotos).get()?.deletedAt).toBeNull();
    expect(repos.spots.getById(spot.id)?.visitCount).toBe(1);
  });

  it('only undoes that deletion', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    const entry = repos.entries.create(newEntry(spot.id));
    const deletion = repos.entries.softDelete(entry.id);
    repos.tick();
    repos.entries.restore(entry.id, deletion);
    repos.entries.softDelete(entry.id);

    // The old deletion was already undone; the newer one stands.
    expect(() => repos.entries.restore(entry.id, deletion)).toThrow(NotFoundError);
    expect(repos.entries.getById(entry.id)).toBeNull();
  });

  it('refuses while the entry’s spot is deleted', () => {
    const spot = repos.spots.create({ name: 'A', ...location });
    const entry = repos.entries.create(newEntry(spot.id));
    const deletion = repos.entries.softDelete(entry.id);
    repos.tick();
    repos.spots.softDelete(spot.id);

    expect(() => repos.entries.restore(entry.id, deletion)).toThrow(NotFoundError);
    expect(repos.db.select().from(entries).get()?.deletedAt).toEqual(deletion.deletedAt);
  });
});
