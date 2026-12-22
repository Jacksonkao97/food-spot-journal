import type { SpotSummary } from '@/features/spots/spot.schema';

import { filterSpots, searchSpots } from './spotSearch';

const NOW = new Date('2026-12-18T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function spot(overrides: Partial<SpotSummary> = {}): SpotSummary {
  return {
    id: overrides.name ?? 'spot',
    name: 'Ramen Spot',
    address: null,
    lat: 25.033,
    lng: 121.5654,
    createdAt: new Date(NOW.getTime() - 30 * DAY),
    updatedAt: NOW,
    visitCount: 1,
    averageRating: 4,
    lastVisitedAt: NOW,
    ...overrides,
  };
}

describe('searchSpots', () => {
  const spots = [
    spot({ name: 'Café Ümlaut', address: '1 Main St' }),
    spot({ name: 'Menya Hokuto', address: '12 Zhongxiao E Rd' }),
    spot({ name: 'Forno Rosso', address: null }),
  ];
  const names = (query: string) => searchSpots(spots, query).map((s) => s.name);

  it('returns every spot for a blank query', () => {
    expect(names('   ')).toEqual(['Café Ümlaut', 'Menya Hokuto', 'Forno Rosso']);
  });

  it('ignores apostrophes, straight or curly', () => {
    const chains = [spot({ name: 'Nando’s' }), spot({ name: "Ben's" })];
    expect(searchSpots(chains, 'nandos')).toHaveLength(1);
    expect(searchSpots(chains, 'Ben’s')).toHaveLength(1);
  });

  it('matches the name ignoring case, accents and surrounding spaces', () => {
    expect(names(' cafe umlaut ')).toEqual(['Café Ümlaut']);
    expect(names('HOKUTO')).toEqual(['Menya Hokuto']);
  });

  it('matches the address', () => {
    expect(names('zhongxiao')).toEqual(['Menya Hokuto']);
  });

  it('returns nothing when no spot matches', () => {
    expect(names('pizza')).toEqual([]);
  });
});

describe('filterSpots', () => {
  const spots = [
    spot({ name: 'Regular', visitCount: 3, averageRating: 4 }),
    spot({ name: 'Top', visitCount: 1, averageRating: 4.5 }),
    spot({ name: 'Old', visitCount: 1, lastVisitedAt: new Date(NOW.getTime() - 30 * DAY) }),
  ];
  const names = (filter: Parameters<typeof filterSpots>[1]) =>
    filterSpots(spots, filter, NOW).map((s) => s.name);

  it('keeps every spot for All', () => {
    expect(names('all')).toEqual(['Regular', 'Top', 'Old']);
  });

  it('keeps spots with 3 or more visits for Regulars', () => {
    expect(names('regulars')).toEqual(['Regular']);
  });

  it('keeps spots averaging 4.5 or more for Top rated', () => {
    expect(names('topRated')).toEqual(['Top']);
  });

  it('keeps spots last visited 30 or more days ago for Not back lately', () => {
    expect(names('notBackLately')).toEqual(['Old']);
  });
});
