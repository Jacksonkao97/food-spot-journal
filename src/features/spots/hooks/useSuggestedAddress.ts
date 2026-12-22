import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/data/queryKeys';
import type { Coordinates } from '@/lib/geo';

import { lookupAddress } from '../addressLookup';

/** The street address at `location`, looked up once per location. */
export function addressQuery(location: Coordinates | null) {
  return queryOptions({
    queryKey: location ? queryKeys.addresses.at(location) : [...queryKeys.addresses.all, 'none'],
    queryFn: location ? () => lookupAddress(location) : skipToken,
    // An address doesn't change while the app is open, and each lookup is a network call.
    staleTime: Infinity,
    retry: false,
  });
}

/**
 * A suggested address for a spot at `location`.
 * `null` while unknown, loading, or when the lookup found nothing.
 */
export function useSuggestedAddress(location: Coordinates | null): string | null {
  return useQuery(addressQuery(location)).data ?? null;
}
