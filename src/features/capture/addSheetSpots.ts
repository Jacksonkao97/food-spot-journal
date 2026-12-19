import type { SpotSummary } from '@/features/spots/spot.schema';
import { distanceM, NEARBY_RADIUS_M, type Coordinates } from '@/lib/geo';

export type SheetSpot = SpotSummary & { distanceM: number | null };

/**
 * The spots the add drawer offers before the photo: nearest first when the phone's location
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

/** The spot the drawer highlights before anything is picked: the nearest one within 50 m. */
export function defaultSheetSpot(spots: readonly SheetSpot[]): SheetSpot | null {
  const nearest = spots[0];
  return nearest?.distanceM != null && nearest.distanceM <= NEARBY_RADIUS_M ? nearest : null;
}
