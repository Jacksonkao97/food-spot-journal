import type { SpotSummary } from '@/features/spots/spot.schema';
import { formatVisitCount } from '@/features/spots/spotFormat';
import { distanceM, formatDistance, type Coordinates } from '@/lib/geo';

export type SheetSpot = SpotSummary & { distanceM: number | null };

/**
 * The spots the add drawer offers: nearest first when the phone's location
 * is known, otherwise the most recently visited first.
 */
export function sheetSpots(spots: readonly SpotSummary[], here: Coordinates | null): SheetSpot[] {
  const withDistance = spots.map((spot) => ({
    ...spot,
    distanceM: here ? distanceM(here, spot) : null,
  }));
  return withDistance.sort((a, b) => {
    if (a.distanceM !== null && b.distanceM !== null) return a.distanceM - b.distanceM;
    return (b.lastVisitedAt?.getTime() ?? 0) - (a.lastVisitedAt?.getTime() ?? 0);
  });
}

/** "120 m · 3 visits", or just the visits when the phone's location isn't known. */
export function sheetSpotMeta(spot: SheetSpot): string {
  const visits = formatVisitCount(spot.visitCount);
  return spot.distanceM === null ? visits : `${formatDistance(spot.distanceM)} · ${visits}`;
}
