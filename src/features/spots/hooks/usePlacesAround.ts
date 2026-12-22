import { skipToken, useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { queryKeys } from '@/data/queryKeys';
import type { Coordinates } from '@/lib/geo';

import { tilesAround, type FoodPlace } from '../foodTile';
import { fetchFoodTile } from '../overturePlaces';
import { lookupPlaces } from '../placeLookup';
import { SUGGEST_RADIUS_M } from '../spotSuggestions';

export type PlacesAround = {
  places: readonly FoodPlace[];
  /** Some of them come from OpenStreetMap, which has to be credited where they are shown. */
  fromOpenStreetMap: boolean;
  /** Nothing to show yet, but it may come. */
  finding: boolean;
};

/**
 * Food places around `location`, from the map tiles that cover it. A tile is loaded once, so
 * moving the pin a little asks for nothing new. When a tile fails, a second, smaller source
 * steps in; when that fails too there are simply no places.
 */
export function usePlacesAround(location: Coordinates | null): PlacesAround {
  const tiles = useQueries({
    queries: (location ? tilesAround(location, SUGGEST_RADIUS_M) : []).map((tile) => ({
      queryKey: queryKeys.places.inTile(tile),
      queryFn: () => fetchFoodTile(tile),
    })),
    combine: combineTiles,
  });
  const backup = useQuery({
    queryKey: location ? queryKeys.places.around(location) : [...queryKeys.places.all, 'none'],
    queryFn:
      location && tiles.failed
        ? ({ signal }) => lookupPlaces(location, SUGGEST_RADIUS_M, signal)
        : skipToken,
  });

  const extra = tiles.failed ? backup.data : undefined;
  const places = useMemo(
    () => (extra ? [...tiles.places, ...extra] : tiles.places),
    [tiles.places, extra],
  );
  return {
    places,
    fromOpenStreetMap: Boolean(extra?.length),
    finding: places.length === 0 && (tiles.loading || backup.isLoading),
  };
}

function combineTiles(results: { data?: FoodPlace[]; isError: boolean; isLoading: boolean }[]): {
  places: FoodPlace[];
  failed: boolean;
  loading: boolean;
} {
  return {
    places: results.flatMap(({ data }) => data ?? []),
    failed: results.some(({ isError }) => isError),
    loading: results.some(({ isLoading }) => isLoading),
  };
}
