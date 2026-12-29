import {
  queryOptions,
  skipToken,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';

import { queryKeys } from '@/data/queryKeys';
import type { Coordinates } from '@/lib/geo';

import { lookupPlaces, searchPlaces } from '../placeLookup';
import { tilesAround, type OpenPlace, type TileId } from '../placeTile';
import { loadPlaceTile } from '../placeTileCache';
import { AT_PIN_M, hasSureMatch, NEARBY_M, SEARCH_M } from '../spotSuggestions';

/** While typing, tiles this far around the pin are loaded too; the pin's own reaches up to 2.4 km. */
const TYPING_REACH_M = 500;

/** How long the tile may take before the smaller source is asked as well. */
const SLOW_MS = 4_000;

/** How long the user has to stop typing before a name is searched online. */
const PAUSE_MS = 700;
const MIN_QUERY_LENGTH = 3;

export type PlacesAround = {
  places: readonly OpenPlace[];
  /** Some of them come from OpenStreetMap, which has to be credited where they are shown. */
  fromOpenStreetMap: boolean;
  /** Something that may be shown is still on its way. */
  finding: boolean;
  /** Set when nothing could be loaded: tries again. */
  retry: (() => void) | null;
};

const tileQuery = (tile: TileId) =>
  queryOptions({
    queryKey: queryKeys.places.inTile(tile),
    queryFn: () => loadPlaceTile(tile),
    // Connections drop easily inside a building.
    retry: 1,
  });

/** Starts loading the places around `location`, so that they are there once they are needed. */
export function usePreparePlaces(location: Coordinates | null): void {
  useQueries({
    queries: (location ? tilesAround(location, AT_PIN_M) : []).map(tileQuery),
    // Only the loading matters here; without this, every step of it would render the caller.
    combine: nothing,
  });
}
const nothing = () => null;

/**
 * Places around `location`, from the map tiles that cover it, and by name when none of those
 * surely fits the `query` the user typed. A tile is loaded once, so moving the pin a little asks for nothing
 * new. When a tile is slow or fails, a second, smaller source steps in.
 */
export function usePlacesAround(location: Coordinates | null, query = ''): PlacesAround {
  const typed = query.trim();
  const tiles = useQueries({
    queries: (location ? tilesAround(location, typed ? TYPING_REACH_M : AT_PIN_M) : []).map(
      tileQuery,
    ),
    combine: combineTiles,
  });

  const client = useQueryClient();
  const slow = useAfter(tiles.loading, SLOW_MS);
  const useBackup = tiles.places.length === 0 && (tiles.failed || slow || !tiles.loading);
  const backup = useQuery({
    queryKey: location ? queryKeys.places.around(location) : [...queryKeys.places.all, 'none'],
    queryFn:
      location && useBackup ? ({ signal }) => lookupPlaces(location, NEARBY_M, signal) : skipToken,
  });

  const settled = usePaused(typed, PAUSE_MS);
  const missing = useMemo(
    () =>
      settled.length >= MIN_QUERY_LENGTH && !tiles.loading && !hasSureMatch(tiles.places, settled),
    [settled, tiles.loading, tiles.places],
  );
  const byName = useQuery({
    queryKey:
      location && missing
        ? queryKeys.places.named(settled, location)
        : [...queryKeys.places.all, 'none'],
    queryFn:
      location && missing
        ? ({ signal }) => searchPlaces(settled, location, SEARCH_M, signal)
        : skipToken,
  });

  const extra = tiles.places.length === 0 ? backup.data : undefined;
  const named = byName.data;
  const places = useMemo(
    () => (extra || named ? [...tiles.places, ...(extra ?? []), ...(named ?? [])] : tiles.places),
    [tiles.places, extra, named],
  );
  const finding =
    tiles.loading ||
    backup.isLoading ||
    byName.isLoading ||
    // About to be searched, once the user stops typing.
    (typed !== '' && typed !== settled);
  return {
    places,
    fromOpenStreetMap: Boolean(extra?.length || named?.length),
    finding,
    retry:
      tiles.failed && places.length === 0 && !finding
        ? () =>
            void client.resetQueries({
              queryKey: queryKeys.places.all,
              predicate: ({ state }) => state.status === 'error',
            })
        : null,
  };
}

type TileResult = { data?: OpenPlace[]; failureCount: number; isLoading: boolean };

function combineTiles(results: TileResult[]): {
  places: OpenPlace[];
  /** Also while a failed tile is tried once more. */
  failed: boolean;
  loading: boolean;
} {
  return {
    places: results.flatMap(({ data }) => data ?? []),
    failed: results.some(({ failureCount }) => failureCount > 0),
    loading: results.some(({ isLoading }) => isLoading),
  };
}

/** `value` once it has stayed the same for `ms`. */
function usePaused(value: string, ms: number): string {
  const [paused, setPaused] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setPaused(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return paused;
}

/** Whether `active` has been true for `ms`. */
function useAfter(active: boolean, ms: number): boolean {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setPassed(true), ms);
    return () => {
      clearTimeout(timer);
      setPassed(false);
    };
  }, [active, ms]);
  return passed;
}
