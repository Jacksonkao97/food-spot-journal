import type { SpotSummary } from '@/features/spots/spot.schema';

/** Spots whose name or address contains `query`, ignoring case, accents and apostrophes. */
export function searchSpots<T extends SpotSummary>(spots: readonly T[], query: string): T[] {
  const needle = searchable(query);
  if (!needle) return [...spots];
  return spots.filter((spot) =>
    [spot.name, spot.address ?? ''].some((field) => searchable(field).includes(needle)),
  );
}

/** `text` as it is compared in searches: "Nando’s" and "nandos" are the same. */
export function searchable(text: string): string {
  // Splitting off accents is slow on Android, and place search does this for thousands of names.
  const plain = /^[ -~]*$/.test(text) ? text : text.normalize('NFD');
  return plain
    .replace(/[\p{Diacritic}'’‘`]/gu, '')
    .toLowerCase()
    .trim();
}

export type MapFilter = 'all' | 'regulars' | 'topRated' | 'notBackLately';

export const MAP_FILTERS: readonly { value: MapFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'regulars', label: 'Regulars' },
  { value: 'topRated', label: 'Top rated' },
  { value: 'notBackLately', label: 'Not back lately' },
];

const REGULAR_MIN_VISITS = 3;
const TOP_RATED_MIN = 4.5;
const NOT_BACK_LATELY_DAYS = 30;

/**
 * The Map tab's filter chips: regulars (3+ visits), top rated (average 4.5+) and spots you
 * haven't been back to for 30 days or more.
 */
export function filterSpots(spots: SpotSummary[], filter: MapFilter, now: Date): SpotSummary[] {
  switch (filter) {
    case 'all':
      return spots;
    case 'regulars':
      return spots.filter((spot) => spot.visitCount >= REGULAR_MIN_VISITS);
    case 'topRated':
      return spots.filter((spot) => (spot.averageRating ?? 0) >= TOP_RATED_MIN);
    case 'notBackLately': {
      const cutoff = now.getTime() - NOT_BACK_LATELY_DAYS * 24 * 60 * 60 * 1000;
      return spots.filter((spot) => (spot.lastVisitedAt?.getTime() ?? 0) <= cutoff);
    }
  }
}
