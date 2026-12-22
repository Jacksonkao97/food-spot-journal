import { queryOptions, useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/data/queryKeys';
import type { Coordinates } from '@/lib/geo';

import { getDeviceLocation } from '../deviceLocation';

/** The shared lookup behind `useCurrentLocation`, so it can also be started ahead of time. */
export const currentLocationQuery = queryOptions({
  queryKey: queryKeys.deviceLocation,
  queryFn: () => getDeviceLocation({ timeoutMs: 5_000 }),
  staleTime: 60_000,
});

/**
 * Where the phone is now, for "nearest first" and distances, or `null` without location
 * permission. Never asks for the permission. One lookup is shared for a minute.
 */
export function useCurrentLocation(enabled = true): Coordinates | null {
  const { data } = useQuery({ ...currentLocationQuery, enabled });
  return data ?? null;
}
