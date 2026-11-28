import { distanceM, type Coordinates, type WithDistance } from '@/lib/geo';

import type { SpotSummary } from './spot.schema';

/** A spot the details form offers, with its distance from the meal when the meal has a location. */
export type SpotChoice = SpotSummary & { distanceM: number | null };

/**
 * The spots to offer for a meal: the logged spots nearby, nearest first, and
 * the spot the user is adding a visit to. That one goes first when it isn't
 * nearby (an old gallery photo, or a pin dropped elsewhere), so it can always be picked.
 */
export function spotChoices(
  nearby: readonly WithDistance<SpotSummary>[],
  target: SpotSummary | null,
  location: Coordinates | null,
): SpotChoice[] {
  if (!target || nearby.some((spot) => spot.id === target.id)) return [...nearby];
  return [{ ...target, distanceM: location ? distanceM(location, target) : null }, ...nearby];
}
