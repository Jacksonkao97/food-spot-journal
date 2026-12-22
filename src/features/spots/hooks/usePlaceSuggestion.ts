import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { queryKeys } from '@/data/queryKeys';
import type { Coordinates } from '@/lib/geo';

import { lookupPlaceName } from '../placeLookup';
import { addressQuery } from './useSuggestedAddress';

export type PlaceSuggestion = {
  /** The nearest food place's name, or `null` while unknown. */
  name: string | null;
  address: string | null;
  findingName: boolean;
  findingAddress: boolean;
  /** Gives up on the lookups under way. Pass `enabled: false` to keep them off. */
  cancel: () => void;
};

/**
 * Looks up the name and address of the food place at `location`, once per location.
 * Turned off, it keeps what it already found. A failed lookup just finds nothing.
 */
export function usePlaceSuggestion(
  location: Coordinates | null,
  { enabled, findName = true }: { enabled: boolean; findName?: boolean },
): PlaceSuggestion {
  const queryClient = useQueryClient();
  const name = useQuery({
    queryKey: location ? queryKeys.placeNames.at(location) : [...queryKeys.placeNames.all, 'none'],
    queryFn: location ? ({ signal }) => lookupPlaceName(location, signal) : skipToken,
    staleTime: Infinity,
    retry: false,
    enabled: enabled && findName,
  });
  const address = useQuery({ ...addressQuery(location), enabled });

  const cancel = useCallback(() => {
    void queryClient.cancelQueries({ queryKey: queryKeys.placeNames.all });
    void queryClient.cancelQueries({ queryKey: queryKeys.addresses.all });
  }, [queryClient]);

  return {
    name: name.data ?? null,
    address: address.data ?? null,
    findingName: name.isFetching,
    findingAddress: address.isFetching,
    cancel,
  };
}
