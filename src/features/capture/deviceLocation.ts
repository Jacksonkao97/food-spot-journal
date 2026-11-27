import * as Location from 'expo-location';

import type { Coordinates } from '@/lib/geo';

export type DeviceLocationOptions = {
  /** How long to wait for a fresh fix before falling back to the last known one. */
  timeoutMs?: number;
};

/** A last known fix older or less accurate than this is too far off to tag a meal with. */
const LAST_KNOWN_MAX_AGE_MS = 5 * 60_000;
const LAST_KNOWN_REQUIRED_ACCURACY_M = 200;

/**
 * The phone's location for a photo taken right now, or `null` when location
 * permission is off or no usable fix arrives. Never throws: a missing location
 * only means the user places the pin by hand.
 *
 * Asks for a fresh fix first (balanced accuracy is street level and much faster
 * than GPS-only), then falls back to the last known fix if it is recent.
 */
export async function getDeviceLocation({
  timeoutMs = 10_000,
}: DeviceLocationOptions = {}): Promise<Coordinates | null> {
  try {
    const { granted } = await Location.getForegroundPermissionsAsync();
    if (!granted) return null;
  } catch {
    return null;
  }

  try {
    const current = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      timeoutMs,
    );
    if (current) return toCoordinates(current);
  } catch {
    // Location services off or no fix: try the last known position.
  }

  try {
    const lastKnown = await Location.getLastKnownPositionAsync({
      maxAge: LAST_KNOWN_MAX_AGE_MS,
      requiredAccuracy: LAST_KNOWN_REQUIRED_ACCURACY_M,
    });
    return lastKnown ? toCoordinates(lastKnown) : null;
  } catch {
    return null;
  }
}

function toCoordinates({ coords }: Location.LocationObject): Coordinates {
  return { lat: coords.latitude, lng: coords.longitude };
}

/** Resolves to `null` if `promise` takes longer than `ms`. */
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
