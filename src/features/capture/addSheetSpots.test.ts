import type { SpotSummary } from '@/features/spots/spot.schema';

import { defaultSheetSpot, sheetSpots } from './addSheetSpots';

const spot = (id: string, lat: number, lastVisitedAt: Date | null): SpotSummary => ({
  id,
  name: id,
  address: null,
  lat,
  lng: 121.5,
  createdAt: new Date(2026, 0, 1),
  updatedAt: new Date(2026, 0, 1),
  visitCount: 1,
  averageRating: 4,
  lastVisitedAt,
});

const far = spot('far', 25.01, new Date(2026, 11, 18));
const near = spot('near', 25.0001, new Date(2026, 10, 1));

describe('sheetSpots', () => {
  it('puts the nearest spot first when the location is known', () => {
    expect(sheetSpots([far, near], { lat: 25, lng: 121.5 }).map((s) => s.id)).toEqual([
      'near',
      'far',
    ]);
  });

  it('puts the latest visit first without a location', () => {
    expect(sheetSpots([near, far], null).map((s) => s.id)).toEqual(['far', 'near']);
  });
});

describe('defaultSheetSpot', () => {
  it('picks the nearest spot only when it is within 50 m', () => {
    expect(defaultSheetSpot(sheetSpots([far, near], { lat: 25, lng: 121.5 }))?.id).toBe('near');
    expect(defaultSheetSpot(sheetSpots([far], { lat: 25, lng: 121.5 }))).toBeNull();
    expect(defaultSheetSpot(sheetSpots([near], null))).toBeNull();
  });
});
