import type { SpotSummary } from '@/features/spots/spot.schema';
import type { ColorToken } from '@/theme';

/** Spots whose name or address contains `query`, ignoring case and accents. */
export function searchSpots(spots: SpotSummary[], query: string): SpotSummary[] {
  const needle = normalize(query);
  if (!needle) return spots;
  return spots.filter((spot) =>
    [spot.name, spot.address ?? ''].some((field) => normalize(field).includes(needle)),
  );
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

export type SpotBadge = { label: string; color: ColorToken };

const NEW_SPOT_DAYS = 7;
const TOP_RATED_MIN = 4.5;
const REGULAR_MIN_VISITS = 3;

/**
 * The corner badge of an Explore card, derived from the spot's own figures:
 * "Top Rated" (average 4.5+), "Regular" (3+ visits), "New" (logged this week), else none.
 */
export function spotBadge(spot: SpotSummary, now: Date): SpotBadge | null {
  if (spot.averageRating !== null && spot.averageRating >= TOP_RATED_MIN) {
    return { label: 'Top Rated', color: 'tertiary' };
  }
  if (spot.visitCount >= REGULAR_MIN_VISITS) return { label: 'Regular', color: 'secondary' };
  const ageMs = now.getTime() - spot.createdAt.getTime();
  if (ageMs >= 0 && ageMs < NEW_SPOT_DAYS * 24 * 60 * 60 * 1000) {
    return { label: 'New', color: 'text' };
  }
  return null;
}

/**
 * Cuisine filters from the design. Spots have no categories yet, so only "All Spots" filters;
 * the rest are placeholders.
 */
export const CATEGORY_PLACEHOLDERS = ['Coffee', 'Bakery', 'Noodles', 'Pizza', 'Cocktails'] as const;
