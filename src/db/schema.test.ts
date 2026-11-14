import fs from 'node:fs';
import path from 'node:path';

import { eq } from 'drizzle-orm';

import journal from './migrations/meta/_journal.json';
import bundledMigrations from './migrations/migrations';
import { entries, entryPhotos, spots } from './schema';
import {
  buildEntry,
  buildEntryPhoto,
  buildSpot,
  createTestDb,
  MIGRATIONS_FOLDER,
  type TestDb,
} from './testing';

let testDb: TestDb;

beforeEach(() => {
  testDb = createTestDb();
});

afterEach(() => {
  testDb.close();
});

describe('migrations', () => {
  it('create the three tables', () => {
    const tables = testDb.sqlite
      .prepare(
        "select name from sqlite_master where type = 'table' and name not like '\\_\\_%' escape '\\' and name not like 'sqlite_%' order by name",
      )
      .pluck()
      .all();

    expect(tables).toEqual(['entries', 'entry_photos', 'spots']);
  });

  it('are all bundled into the app', () => {
    // The app applies migrations.js; tests apply the folder. They must be the same SQL.
    const bundled: Record<string, string> = bundledMigrations.migrations;
    expect(Object.keys(bundled)).toHaveLength(journal.entries.length);
    journal.entries.forEach((entry, i) => {
      const key = `m${String(i).padStart(4, '0')}`;
      const onDisk = fs.readFileSync(path.join(MIGRATIONS_FOLDER, `${entry.tag}.sql`), 'utf8');
      expect(bundled[key]).toBe(onDisk);
    });
  });
});

describe('schema', () => {
  it('round-trips a spot, entry and photo with defaults filled in', () => {
    const { db } = testDb;
    const spot = buildSpot();
    const entry = buildEntry(spot.id, { notes: 'Rich broth' });
    const photo = buildEntryPhoto(entry.id);

    db.insert(spots).values(spot).run();
    db.insert(entries).values(entry).run();
    db.insert(entryPhotos).values(photo).run();

    const savedEntry = db.select().from(entries).where(eq(entries.id, entry.id)).get();
    expect(savedEntry).toMatchObject({
      spotId: spot.id,
      dishName: 'Tonkotsu ramen',
      rating: 4,
      notes: 'Rich broth',
      visitedAt: entry.visitedAt,
      syncStatus: 'pending',
      deletedAt: null,
    });
    expect(savedEntry?.createdAt).toBeInstanceOf(Date);
    expect(savedEntry?.updatedAt).toBeInstanceOf(Date);

    const savedPhoto = db.select().from(entryPhotos).where(eq(entryPhotos.id, photo.id)).get();
    expect(savedPhoto).toMatchObject({ sortOrder: 0, remoteUrl: null, syncStatus: 'pending' });
  });

  it('bumps updatedAt on update', () => {
    const { db } = testDb;
    const spot = buildSpot({ updatedAt: new Date('2026-01-01T00:00:00Z') });
    db.insert(spots).values(spot).run();

    db.update(spots).set({ name: 'Better Ramen' }).where(eq(spots.id, spot.id)).run();

    const saved = db.select().from(spots).where(eq(spots.id, spot.id)).get();
    expect(saved?.updatedAt.getTime()).toBeGreaterThan(new Date('2026-01-01T00:00:00Z').getTime());
  });

  it('rejects an entry for a spot that does not exist', () => {
    expect(() => testDb.db.insert(entries).values(buildEntry('missing-spot')).run()).toThrow(
      /FOREIGN KEY/,
    );
  });

  it.each([0, 6])('rejects a rating of %d', (rating) => {
    const spot = buildSpot();
    testDb.db.insert(spots).values(spot).run();

    expect(() => testDb.db.insert(entries).values(buildEntry(spot.id, { rating })).run()).toThrow(
      /CHECK constraint failed: entries_rating_check/,
    );
  });

  it('rejects an unknown sync status', () => {
    expect(() =>
      testDb.sqlite
        .prepare(
          "insert into spots (id, created_at, updated_at, sync_status, name, lat, lng) values ('x', 0, 0, 'bogus', 'A', 0, 0)",
        )
        .run(),
    ).toThrow(/CHECK constraint failed: spots_sync_status_check/);
  });

  it('removes entries and photos when a spot is hard-deleted', () => {
    // Normal deletes are soft (deletedAt); hard deletes are for a later purge job.
    const { db } = testDb;
    const spot = buildSpot();
    const entry = buildEntry(spot.id);
    db.insert(spots).values(spot).run();
    db.insert(entries).values(entry).run();
    db.insert(entryPhotos).values(buildEntryPhoto(entry.id)).run();

    db.delete(spots).where(eq(spots.id, spot.id)).run();

    expect(db.select().from(entries).all()).toHaveLength(0);
    expect(db.select().from(entryPhotos).all()).toHaveLength(0);
  });
});
