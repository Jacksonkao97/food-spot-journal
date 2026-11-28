import { reverseGeocodeAsync } from 'expo-location';

import { formatAddress } from '@/lib/address';
import type { Coordinates } from '@/lib/geo';

/**
 * The street address at `location`, to prefill a new spot's address, or `null`
 * when there is none. Never throws: the address is optional, and lookups fail
 * offline, without location permission on Android, or when the platform has no geocoder.
 */
export async function lookupAddress(location: Coordinates): Promise<string | null> {
  try {
    const [first] = await reverseGeocodeAsync({
      latitude: location.lat,
      longitude: location.lng,
    });
    return first ? formatAddress(first) : null;
  } catch {
    return null;
  }
}
