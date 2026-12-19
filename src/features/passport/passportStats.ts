import { dayKey } from '@/lib/timeline';

type RatedVisit = { id: string; spotId: string; rating: number; visitedAt: Date };
type CountedSpot = { createdAt: Date; visitCount: number };

/** A spot counts as a regular from this many visits. */
export const REGULAR_MIN_VISITS = 3;

export type PassportStats = {
  /** Spots in the passport. */
  spots: number;
  /** Spots first logged in the current calendar month. */
  newThisMonth: number;
  /** Meals logged. */
  meals: number;
  /** Spots with `REGULAR_MIN_VISITS` or more visits. */
  regulars: number;
  /** Mean rating of every meal, or null with no meals. */
  averageRating: number | null;
};

/** The figures on the passport card, from the spot list and every meal. */
export function passportStats(
  spots: readonly CountedSpot[],
  entries: readonly RatedVisit[],
  now: Date,
): PassportStats {
  const total = entries.reduce((sum, entry) => sum + entry.rating, 0);
  return {
    spots: spots.length,
    newThisMonth: spots.filter(
      (spot) =>
        spot.createdAt.getFullYear() === now.getFullYear() &&
        spot.createdAt.getMonth() === now.getMonth(),
    ).length,
    meals: entries.length,
    regulars: spots.filter((spot) => spot.visitCount >= REGULAR_MIN_VISITS).length,
    averageRating: entries.length ? total / entries.length : null,
  };
}

/**
 * Which visit to its spot each meal was (1 for the first), counted in time order,
 * so a tile can say "New spot" or "Visit ×3".
 */
export function visitNumbers(entries: readonly RatedVisit[]): Map<string, number> {
  const sorted = [...entries].sort((a, b) => a.visitedAt.getTime() - b.visitedAt.getTime());
  const perSpot = new Map<string, number>();
  const numbers = new Map<string, number>();
  for (const entry of sorted) {
    const n = (perSpot.get(entry.spotId) ?? 0) + 1;
    perSpot.set(entry.spotId, n);
    numbers.set(entry.id, n);
  }
  return numbers;
}

/** The label a meal tile shows for its visit number: "New spot", "Visit ×2", … */
export function visitLabel(visitNumber: number): string {
  return visitNumber <= 1 ? 'New spot' : `Visit ×${visitNumber}`;
}

/** The longest run of consecutive local days with at least one meal. */
export function bestStreak(entries: readonly { visitedAt: Date }[]): number {
  const days = [...new Set(entries.map((entry) => dayKey(entry.visitedAt)))].sort();
  let best = 0;
  let run = 0;
  let previous: Date | null = null;
  for (const key of days) {
    const [y, m, d] = key.split('-').map(Number) as [number, number, number];
    const day = new Date(y, m - 1, d);
    const next =
      previous && new Date(previous.getFullYear(), previous.getMonth(), previous.getDate() + 1);
    run = next && next.getTime() === day.getTime() ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}
