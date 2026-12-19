import { useQuery } from '@tanstack/react-query';

import type { Coordinates } from '@/lib/geo';

import { getDeviceLocation } from '../deviceLocation';

/**
 * Where the phone is now, for "nearest first" and distances, or `null` without location
 * permission. Never asks for the permission. One lookup is shared for a minute.
 */
export function useCurrentLocation(enabled = true): Coordinates | null {
  const { data } = useQuery({
    queryKey: ['device-location'],
    queryFn: () => getDeviceLocation({ timeoutMs: 5_000 }),
    staleTime: 60_000,
    enabled,
  });
  return data ?? null;
}
