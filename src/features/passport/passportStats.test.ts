import { bestStreak, passportStats, visitLabel, visitNumbers } from './passportStats';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

const entries = [
  { id: 'e3', spotId: 'ramen', rating: 5, visitedAt: at(2026, 12, 17) },
  { id: 'e1', spotId: 'ramen', rating: 4, visitedAt: at(2026, 10, 9) },
  { id: 'e2', spotId: 'ramen', rating: 3, visitedAt: at(2026, 11, 21) },
  { id: 'e4', spotId: 'pizza', rating: 4, visitedAt: at(2026, 12, 18) },
];

describe('passportStats', () => {
  it('counts spots, new spots this month, meals, regulars and the average rating', () => {
    const spots = [
      { createdAt: at(2026, 10, 9), visitCount: 3 },
      { createdAt: at(2026, 12, 18), visitCount: 1 },
    ];

    expect(passportStats(spots, entries, at(2026, 12, 19))).toEqual({
      spots: 2,
      newThisMonth: 1,
      meals: 4,
      regulars: 1,
      averageRating: 4,
    });
  });

  it('has no average without meals', () => {
    expect(passportStats([], [], at(2026, 12, 19)).averageRating).toBeNull();
  });
});

describe('visitNumbers', () => {
  it('numbers each meal by its visit to that spot, oldest first', () => {
    const numbers = visitNumbers(entries);

    expect(Object.fromEntries(numbers)).toEqual({ e1: 1, e2: 2, e3: 3, e4: 1 });
  });

  it.each([
    [1, 'New spot'],
    [3, 'Visit ×3'],
  ])('labels visit %d as %p', (n, label) => {
    expect(visitLabel(n)).toBe(label);
  });
});

describe('bestStreak', () => {
  it('finds the longest run of consecutive days, across months', () => {
    const visits = [
      at(2026, 11, 30),
      at(2026, 12, 1),
      at(2026, 12, 1, 19),
      at(2026, 12, 2),
      at(2026, 12, 9),
    ];

    expect(bestStreak(visits.map((visitedAt) => ({ visitedAt })))).toBe(3);
  });

  it('is 0 without meals', () => {
    expect(bestStreak([])).toBe(0);
  });
});
