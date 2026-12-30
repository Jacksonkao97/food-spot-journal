import { distanceM, type Coordinates } from '@/lib/geo';

import { matchName, nameKey, SURE_MATCH, type NameKey } from './nameMatch';
import type { OpenPlace } from './placeTile';
import type { SpotSummary } from './spot.schema';

/**
 * How far a pin can be off: GPS often is indoors, and it can't tell which floor the user is on.
 * Closer than this, a place may well be right at the pin.
 */
export const AT_PIN_M = 100;

/** How far places are offered before the user types, when there are few at the pin. */
export const NEARBY_M = 1_000;

/** How far typing searches. */
export const SEARCH_M = 20_000;

/** Enough to scroll through in a mall, where dozens of places are at the pin. */
const MAX_SUGGESTIONS = 24;

export type SpotSuggestion = {
  key: string;
  name: string;
  distanceM: number;
  /** The visited spot it stands for, or `null` for a place from the map. */
  spotId: string | null;
  location: Coordinates;
};

export type SpotSuggestions = {
  suggestions: SpotSuggestion[];
  /** Nothing fits what was typed, so these are just the places nearby. */
  noMatch: boolean;
};

/**
 * What the spot name field offers, best first. Before typing: the user's own spots at the pin,
 * then the nearest food places. While typing: every place whose name fits, or what is nearby
 * when none does.
 */
export function suggestSpots(input: {
  location: Coordinates;
  query: string;
  visited: readonly SpotSummary[];
  places: readonly OpenPlace[];
}): SpotSuggestions {
  const typed = nameKey(input.query);
  if (!typed.joined) return { suggestions: nearby(input), noMatch: false };
  const suggestions = search(input, typed);
  if (suggestions.length > 0) return { suggestions, noMatch: false };
  return { suggestions: nearby(input), noMatch: true };
}

/** Whether what was typed is surely the name of one of `places`. */
export function hasSureMatch(places: readonly OpenPlace[], query: string): boolean {
  const typed = nameKey(query);
  return places.some((place) => (matchName(keyOf(place), typed) ?? Infinity) <= SURE_MATCH);
}

type Sources = {
  location: Coordinates;
  visited: readonly SpotSummary[];
  places: readonly OpenPlace[];
};

function nearby({ location, visited, places }: Sources): SpotSuggestion[] {
  const spots = visited
    .map((spot) => fromSpot(spot, location))
    .filter((spot) => spot.distanceM <= AT_PIN_M);
  const others = places
    .filter((place) => place.suggested)
    .map((place) => fromPlace(place, location))
    .filter((place) => place.distanceM <= NEARBY_M);
  return [...spots.sort(nearestFirst), ...withoutRepeats(spots, others.sort(nearestFirst))].slice(
    0,
    MAX_SUGGESTIONS,
  );
}

function search({ location, visited, places }: Sources, typed: NameKey): SpotSuggestion[] {
  const rank = new Map<SpotSuggestion, number>();
  const spots = visited.flatMap((spot) => {
    const match = matchName(keyOf(spot), typed);
    if (match === null) return [];
    const suggestion = fromSpot(spot, location);
    rank.set(suggestion, match);
    return suggestion.distanceM <= SEARCH_M ? [suggestion] : [];
  });
  const others = places.flatMap((place) => {
    const match = matchName(keyOf(place), typed);
    if (match === null) return [];
    const suggestion = fromPlace(place, location);
    // Of two that fit equally well, a visited spot goes first and a place without food last.
    rank.set(suggestion, match + (place.suggested ? 0.25 : 0.5));
    return suggestion.distanceM <= SEARCH_M ? [suggestion] : [];
  });
  return [...spots, ...withoutRepeats(spots, others.sort(nearestFirst))]
    .sort((a, b) => rank.get(a)! - rank.get(b)! || nearestFirst(a, b))
    .slice(0, MAX_SUGGESTIONS);
}

/**
 * The map lists some places twice, and chains have many branches: only the nearest is useful.
 * A visited spot already stands for the same place on the map.
 */
function withoutRepeats(spots: SpotSuggestion[], places: SpotSuggestion[]): SpotSuggestion[] {
  const names = new Set<string>();
  return places.filter((place) => {
    const { joined } = keyOf(place);
    if (names.has(joined)) return false;
    if (
      spots.some(
        (spot) =>
          keyOf(spot).joined === joined && distanceM(spot.location, place.location) <= AT_PIN_M,
      )
    ) {
      return false;
    }
    names.add(joined);
    return true;
  });
}

const nearestFirst = (a: SpotSuggestion, b: SpotSuggestion) => a.distanceM - b.distanceM;

const fromPlace = (place: OpenPlace, from: Coordinates): SpotSuggestion => ({
  key: place.id,
  name: place.name,
  distanceM: distanceM(from, place),
  spotId: null,
  location: { lat: place.lat, lng: place.lng },
});

const fromSpot = (spot: SpotSummary, from: Coordinates): SpotSuggestion => ({
  key: spot.id,
  name: spot.name,
  distanceM: distanceM(from, spot),
  spotId: spot.id,
  location: { lat: spot.lat, lng: spot.lng },
});

const keys = new WeakMap<object, NameKey>();

/** A city tile has thousands of names, so each is taken apart only once. */
function keyOf(named: { name: string }): NameKey {
  let key = keys.get(named);
  if (!key) keys.set(named, (key = nameKey(named.name)));
  return key;
}
