import { bestStreak } from '@/features/passport/passportStats';

type Visit = { visitedAt: Date };
type CountedSpot = { id: string; name: string; visitCount: number };

export type ProfileStats = {
  meals: number;
  spots: number;
  /** Longest run of consecutive days with a meal. */
  bestStreak: number;
  /** When the first meal was logged, or null with none. */
  since: Date | null;
  /** The most visited spots, most first, at most four. */
  topSpots: CountedSpot[];
};

export function profileStats(
  spots: readonly CountedSpot[],
  entries: readonly Visit[],
): ProfileStats {
  const first = entries.reduce<Date | null>(
    (oldest, entry) => (!oldest || entry.visitedAt < oldest ? entry.visitedAt : oldest),
    null,
  );
  const topSpots = [...spots]
    .filter((spot) => spot.visitCount > 0)
    .sort((a, b) => b.visitCount - a.visitCount || a.name.localeCompare(b.name))
    .slice(0, 4);
  return {
    meals: entries.length,
    spots: spots.length,
    bestStreak: bestStreak(entries),
    since: first,
    topSpots,
  };
}

/** The decorative machine-readable line on the passport card, like a real passport's. */
export function passportCode(stats: Pick<ProfileStats, 'spots' | 'meals'>): string {
  return `P<FSJ<<FOOD<<PASSPORT<<<${stats.spots}SPOTS<<${stats.meals}MEALS<<`;
}
