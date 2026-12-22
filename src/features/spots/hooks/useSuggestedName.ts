import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { queryKeys } from '@/data/queryKeys';
import type { Coordinates } from '@/lib/geo';

import { lookupPlaceName } from '../placeLookup';

export type NameSuggestion = {
  /** The nearest food place's name, or `null` while unknown. */
  name: string | null;
  finding: boolean;
  /** Gives up on the lookup under way. Pass `enabled: false` to keep it off. */
  cancel: () => void;
};

/**
 * Looks up the name of the food place at `location`, once per location.
 * Turned off, it keeps what it already found. A failed lookup just finds nothing.
 */
export function useSuggestedName(
  location: Coordinates | null,
  { enabled }: { enabled: boolean },
): NameSuggestion {
  const queryClient = useQueryClient();
  const { data, isFetching } = useQuery({
    queryKey: location ? queryKeys.placeNames.at(location) : [...queryKeys.placeNames.all, 'none'],
    queryFn: location ? ({ signal }) => lookupPlaceName(location, signal) : skipToken,
    staleTime: Infinity,
    retry: false,
    enabled,
  });
  const cancel = useCallback(() => {
    void queryClient.cancelQueries({ queryKey: queryKeys.placeNames.all });
  }, [queryClient]);

  return { name: data ?? null, finding: isFetching, cancel };
}
