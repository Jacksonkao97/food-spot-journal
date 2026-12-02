import { eq } from 'drizzle-orm';

import { createTestRepositories, type TestRepositories } from '@/data/testing';
import { entries, entryPhotos, spots } from '@/db/schema';
import { NotFoundError } from '@/lib/errors';

const ramen = { name: 'Ramen Spot', lat: 25.033964, lng: 121.564468 };

/** A point `metres` north of `origin`. */
const north = (origin: { lat: number; lng: number }, metres: number) => ({
  lat: origin.lat + metres / 111_195,
  lng: origin.lng,
});

const photo = { localPath: 'photos/a.jpg', width: 1600, height: 1200 };

let repos: TestRepositories;

beforeEach(() => {
  repos = createTestRepositories();
});

afterEach(() => {
  repos.close();
});

function addVisit(spotId: string, rating: number, visitedAt = new Date('2026-11-01T12:00:00Z')) {
  return repos.entries.create({
    spot: { type: 'existing', spotId },
    dishName: 'Tonkotsu ramen',
    rating,
    visitedAt,
    lat: ramen.lat,
    lng: ramen.lng,
    photo,
  });
}

describe('spotRepository.create', () => {
  it('trims input, generates an id and stamps both timestamps', () => {
    const spot = repos.spots.create({ ...ramen, name: '  Ramen Spot ', address: '  ' });

    expect(spot).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: 'Ramen Spot',
      address: null,
      lat: ramen.lat,
      lng: ramen.lng,
      createdAt: new Date('2026-11-14T12:00:00Z'),
      updatedAt: new Date('2026-11-14T12:00:00Z'),
    });
  });

  it('rejects an empty name and out-of-range coordinates', () => {
    expect(() => repos.spots.create({ ...ramen, name: '   ' })).toThrow(/Give the spot a name/);
    expect(() => repos.spots.create({ ...ramen, lat: 91 })).toThrow();
  });
});

describe('spotRepository.list and getById', () => {
  it('derives visit count, average rating and last visit from live entries', () => {
    const spot = repos.spots.create(ramen);
    addVisit(spot.id, 4, new Date('2026-11-01T12:00:00Z'));
    addVisit(spot.id, 5, new Date('2026-11-05T12:00:00Z'));
    const deleted = addVisit(spot.id, 1, new Date('2026-11-09T12:00:00Z'));
    repos.entries.softDelete(deleted.id);

    expect(repos.spots.getById(spot.id)).toMatchObject({
      visitCount: 2,
      averageRating: 4.5,
      lastVisitedAt: new Date('2026-11-05T12:00:00Z'),
    });
  });

  it('reports a spot with no visits as zero visits and no rating', () => {
    const spot = repos.spots.create(ramen);

    expect(repos.spots.getById(spot.id)).toMatchObject({
      visitCount: 0,
      averageRating: null,
      lastVisitedAt: null,
    });
  });

  it('lists most recently visited first, then unvisited spots by name', () => {
    const older = repos.spots.create({ ...ramen, name: 'Older' });
    const newer = repos.spots.create({ ...ramen, name: 'Newer' });
    repos.spots.create({ ...ramen, name: 'B unvisited' });
    repos.spots.create({ ...ramen, name: 'A unvisited' });
    addVisit(older.id, 3, new Date('2026-10-01T12:00:00Z'));
    addVisit(newer.id, 3, new Date('2026-11-01T12:00:00Z'));

    expect(repos.spots.list().map((s) => s.name)).toEqual([
      'Newer',
      'Older',
      'A unvisited',
      'B unvisited',
    ]);
  });

  it('hides soft-deleted spots', () => {
    const spot = repos.spots.create(ramen);
    repos.spots.softDelete(spot.id);

    expect(repos.spots.list()).toEqual([]);
    expect(repos.spots.getById(spot.id)).toBeNull();
  });
});

describe('spotRepository.findNearby', () => {
  it('returns spots within 50 m, nearest first, with distances', () => {
    const near = repos.spots.create({ ...ramen, ...north(ramen, 10), name: 'Near' });
    const edge = repos.spots.create({ ...ramen, ...north(ramen, 45), name: 'Edge' });
    repos.spots.create({ ...ramen, ...north(ramen, 60), name: 'Too far' });
    repos.spots.create({ ...ramen, lng: ramen.lng + 0.001, name: 'East, ~100 m' });

    const result = repos.spots.findNearby(ramen);

    expect(result.map((s) => s.id)).toEqual([near.id, edge.id]);
    expect(result[0]?.distanceM).toBeCloseTo(10, 0);
  });

  it('accepts a custom radius', () => {
    repos.spots.create({ ...ramen, ...north(ramen, 60) });

    expect(repos.spots.findNearby(ramen, 100)).toHaveLength(1);
  });

  it('finds spots across the antimeridian', () => {
    repos.spots.create({ name: 'Fiji', lat: -16.5, lng: -179.9998 });

    expect(repos.spots.findNearby({ lat: -16.5, lng: 179.9998 })).toHaveLength(1);
  });

  it('skips deleted spots', () => {
    const spot = repos.spots.create(ramen);
    repos.spots.softDelete(spot.id);

    expect(repos.spots.findNearby(ramen)).toEqual([]);
  });
});

describe('spotRepository.update', () => {
  it('changes only the given fields, bumps updatedAt and marks the row for sync', () => {
    const spot = repos.spots.create({ ...ramen, address: '1 Main St' });
    repos.db.update(spots).set({ syncStatus: 'synced' }).run();
    repos.tick();

    const updated = repos.spots.update(spot.id, { name: 'Better Ramen' });

    expect(updated).toMatchObject({ name: 'Better Ramen', address: '1 Main St', lat: ramen.lat });
    expect(updated.updatedAt).toEqual(new Date('2026-11-14T12:00:01Z'));
    expect(repos.db.select().from(spots).get()?.syncStatus).toBe('pending');
  });

  it('clears the address when given an empty string', () => {
    const spot = repos.spots.create({ ...ramen, address: '1 Main St' });

    expect(repos.spots.update(spot.id, { address: '' }).address).toBeNull();
  });

  it('throws NotFoundError for a missing or deleted spot', () => {
    const spot = repos.spots.create(ramen);
    repos.spots.softDelete(spot.id);

    expect(() => repos.spots.update(spot.id, { name: 'x' })).toThrow(NotFoundError);
    expect(() => repos.spots.update('nope', { name: 'x' })).toThrow(NotFoundError);
  });
});

describe('spotRepository.softDelete', () => {
  it('soft-deletes the spot, its entries and their photos together', () => {
    const spot = repos.spots.create(ramen);
    const entry = addVisit(spot.id, 4);
    repos.tick();

    repos.spots.softDelete(spot.id);

    const expected = { deletedAt: new Date('2026-11-14T12:00:01Z'), syncStatus: 'pending' };
    expect(repos.db.select().from(spots).get()).toMatchObject(expected);
    expect(repos.db.select().from(entries).where(eq(entries.id, entry.id)).get()).toMatchObject(
      expected,
    );
    expect(repos.db.select().from(entryPhotos).get()).toMatchObject(expected);
  });

  it('leaves other spots alone', () => {
    const keep = repos.spots.create({ ...ramen, name: 'Keep' });
    addVisit(keep.id, 5);
    const drop = repos.spots.create({ ...ramen, name: 'Drop' });

    repos.spots.softDelete(drop.id);

    expect(repos.spots.getById(keep.id)?.visitCount).toBe(1);
  });

  it('throws NotFoundError when the spot is already deleted', () => {
    const spot = repos.spots.create(ramen);
    repos.spots.softDelete(spot.id);

    expect(() => repos.spots.softDelete(spot.id)).toThrow(NotFoundError);
  });
});

describe('spotRepository.restore', () => {
  it('brings back the spot with the visits its deletion removed', () => {
    const spot = repos.spots.create(ramen);
    addVisit(spot.id, 4);
    addVisit(spot.id, 2);
    const deletion = repos.spots.softDelete(spot.id);
    repos.tick();

    const restored = repos.spots.restore(spot.id, deletion);

    expect(restored).toMatchObject({ id: spot.id, name: 'Ramen Spot' });
    expect(repos.spots.getById(spot.id)).toMatchObject({ visitCount: 2, averageRating: 3 });
    expect(
      repos.db
        .select()
        .from(entryPhotos)
        .all()
        .map((row) => row.deletedAt),
    ).toEqual([null, null]);
  });

  it('leaves visits deleted before the spot deleted', () => {
    const spot = repos.spots.create(ramen);
    addVisit(spot.id, 4);
    const earlier = addVisit(spot.id, 1);
    repos.entries.softDelete(earlier.id);
    repos.tick();
    const deletion = repos.spots.softDelete(spot.id);

    repos.spots.restore(spot.id, deletion);

    expect(repos.spots.getById(spot.id)).toMatchObject({ visitCount: 1, averageRating: 4 });
    expect(repos.entries.getById(earlier.id)).toBeNull();
  });

  it('throws NotFoundError when there is no such deletion to undo', () => {
    const spot = repos.spots.create(ramen);
    const deletion = repos.spots.softDelete(spot.id);
    repos.spots.restore(spot.id, deletion);

    expect(() => repos.spots.restore(spot.id, deletion)).toThrow(NotFoundError);
    expect(() => repos.spots.restore('nope', deletion)).toThrow(NotFoundError);
  });
});
