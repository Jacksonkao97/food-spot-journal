import { skipToken, useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/data/queryKeys';
import type { Coordinates } from '@/lib/geo';

import { lookupAddress } from '../addressLookup';

/**
 * A suggested address for a spot at `location`, looked up once per location.
 * `null` while unknown, loading, or when the lookup found nothing.
 */
export function useSuggestedAddress(location: Coordinates | null): string | null {
  const query = useQuery({
    queryKey: location ? queryKeys.addresses.at(location) : [...queryKeys.addresses.all, 'none'],
    queryFn: location ? () => lookupAddress(location) : skipToken,
    // An address doesn't change while the app is open, and each lookup is a network call.
    staleTime: Infinity,
    retry: false,
  });
  return query.data ?? null;
}
