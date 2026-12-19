import { passportCode, profileStats } from './profileStats';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe('profileStats', () => {
  const spots = [
    { id: 'a', name: 'Menya Hokuto', visitCount: 3 },
    { id: 'b', name: 'Forno Rosso', visitCount: 2 },
    { id: 'c', name: 'Fika Roasters', visitCount: 2 },
    { id: 'd', name: 'Sugar Loaf', visitCount: 1 },
    { id: 'e', name: 'Slice Club', visitCount: 1 },
  ];
  const entries = [at(2026, 12, 17), at(2026, 11, 2), at(2026, 12, 18)].map((visitedAt) => ({
    visitedAt,
  }));

  it('totals meals and spots, finds the first meal and the best streak', () => {
    const stats = profileStats(spots, entries);

    expect(stats).toMatchObject({ meals: 3, spots: 5, bestStreak: 2, since: at(2026, 11, 2) });
  });

  it('lists the four most visited spots, ties by name', () => {
    expect(profileStats(spots, entries).topSpots.map((spot) => spot.name)).toEqual([
      'Menya Hokuto',
      'Fika Roasters',
      'Forno Rosso',
      'Slice Club',
    ]);
  });

  it('has no start date without meals', () => {
    expect(profileStats([], []).since).toBeNull();
  });
});

describe('passportCode', () => {
  it('spells out the totals', () => {
    expect(passportCode({ spots: 23, meals: 41 })).toBe(
      'P<FSJ<<FOOD<<PASSPORT<<<23SPOTS<<41MEALS<<',
    );
  });
});
