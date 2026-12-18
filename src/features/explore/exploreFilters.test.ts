import type { SpotSummary } from '@/features/spots/spot.schema';

import { searchSpots, spotBadge } from './exploreFilters';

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

describe('spotBadge', () => {
  it('calls a spot averaging 4.5 or more Top Rated, ahead of other badges', () => {
    expect(spotBadge(spot({ averageRating: 4.5, visitCount: 5 }), NOW)?.label).toBe('Top Rated');
  });

  it('calls a spot with 3 or more visits a Regular', () => {
    expect(spotBadge(spot({ averageRating: 4.4, visitCount: 3 }), NOW)?.label).toBe('Regular');
  });

  it('calls a spot logged in the last 7 days New', () => {
    const createdAt = new Date(NOW.getTime() - 6 * DAY);
    expect(spotBadge(spot({ createdAt, averageRating: null }), NOW)?.label).toBe('New');
  });

  it('gives no badge to an older, less-visited spot', () => {
    expect(spotBadge(spot({ createdAt: new Date(NOW.getTime() - 7 * DAY) }), NOW)).toBeNull();
  });
});
