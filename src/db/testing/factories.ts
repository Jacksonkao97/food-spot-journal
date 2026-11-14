import { randomUUID } from 'node:crypto';

import type { NewEntryPhotoRow, NewEntryRow, NewSpotRow } from '../schema';

/** Valid rows with sensible defaults; pass overrides for what a test cares about. */
export function buildSpot(overrides: Partial<NewSpotRow> = {}): NewSpotRow {
  return {
    id: randomUUID(),
    name: 'Ramen Spot',
    lat: 25.033,
    lng: 121.5654,
    ...overrides,
  };
}

export function buildEntry(spotId: string, overrides: Partial<NewEntryRow> = {}): NewEntryRow {
  return {
    id: randomUUID(),
    spotId,
    dishName: 'Tonkotsu ramen',
    rating: 4,
    visitedAt: new Date('2026-11-14T12:00:00Z'),
    lat: 25.033,
    lng: 121.5654,
    ...overrides,
  };
}

export function buildEntryPhoto(
  entryId: string,
  overrides: Partial<NewEntryPhotoRow> = {},
): NewEntryPhotoRow {
  return {
    id: randomUUID(),
    entryId,
    localPath: `photos/${randomUUID()}.jpg`,
    width: 1600,
    height: 1200,
    ...overrides,
  };
}
