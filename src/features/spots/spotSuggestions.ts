import { distanceM, findNearbySpots, type Coordinates } from '@/lib/geo';

import type { FoodPlace } from './foodTile';
import type { SpotSummary } from './spot.schema';
import { searchable } from './spotSearch';

/**
 * How far from the pin a place is suggested before the user types. GPS is often this far off
 * indoors, and can't tell which floor the user is on.
 */
export const SUGGEST_RADIUS_M = 100;

/** How far typing searches. */
const SEARCH_RADIUS_M = 1_000;

/** About four rows of chips, so the rest of the form stays close. */
const MAX_SUGGESTIONS = 6;

export type SpotSuggestion = {
  key: string;
  name: string;
  distanceM: number;
  /** The visited spot it stands for, or `null` for a place from the map. */
  spotId: string | null;
};

/**
 * What the spot name field offers. Before typing: what is right around the pin, the user's own
 * spots first, then nearest first. While typing: whatever matches further out, names with a word
 * that starts with the query first.
 */
export function suggestSpots({
  location,
  query,
  visited,
  places,
}: {
  location: Coordinates;
  query: string;
  visited: readonly SpotSummary[];
  places: readonly FoodPlace[];
}): SpotSuggestion[] {
  const needle = searchable(query);
  const radiusM = needle ? SEARCH_RADIUS_M : SUGGEST_RADIUS_M;
  const matches = ({ name }: { name: string }) => searchable(name).includes(needle);

  const spots = findNearbySpots(location, visited, radiusM).filter(matches);
  // The map lists some places twice, and chains have many branches: only the nearest is useful.
  const names = new Set<string>();
  const others = findNearbySpots(location, places, radiusM).filter((place) => {
    if (!matches(place)) return false;
    const name = searchable(place.name);
    if (names.has(name)) return false;
    // A visited spot already stands for the same place on the map.
    if (spots.some((s) => searchable(s.name) === name && distanceM(s, place) <= SUGGEST_RADIUS_M)) {
      return false;
    }
    names.add(name);
    return true;
  });

  const suggestions = [
    ...spots.map((spot) => ({ ...toSuggestion(spot), spotId: spot.id })),
    ...others.map(toSuggestion),
  ];
  if (needle) {
    const rank = ({ name }: SpotSuggestion) =>
      ` ${searchable(name)}`.includes(` ${needle}`) ? 0 : 1;
    suggestions.sort((a, b) => rank(a) - rank(b));
  }
  return suggestions.slice(0, MAX_SUGGESTIONS);
}

function toSuggestion(at: { id: string; name: string; distanceM: number }): SpotSuggestion {
  return { key: at.id, name: at.name, distanceM: at.distanceM, spotId: null };
}
