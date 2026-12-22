import * as Location from 'expo-location';

import { getDeviceLocation } from '@/features/capture/deviceLocation';
import type { Coordinates } from '@/lib/geo';

export type LocateResult =
  | { status: 'found'; location: Coordinates }
  /** Permission is off. `canAskAgain` is false once the user chose "Don't allow" for good. */
  | { status: 'denied'; canAskAgain: boolean }
  /** Permission is on, but no fix arrived (location services off, or no signal). */
  | { status: 'unavailable' };

/** How long "Centre on me" waits for a fix. */
const LOCATE_TIMEOUT_MS = 8000;

/** The location permission, asking for it when it's off and the system still lets us ask. */
async function ensurePermission(): Promise<Location.LocationPermissionResponse> {
  const permission = await Location.getForegroundPermissionsAsync();
  if (permission.granted || !permission.canAskAgain) return permission;
  return Location.requestForegroundPermissionsAsync();
}

/**
 * Asks for location permission when the app opens, unless it's on already or blocked.
 * "Only this time" runs out when the app closes, so then it asks again; Android stops
 * showing the prompt after two refusals. Returns whether location is on. Never throws.
 */
export async function askForLocation(): Promise<boolean> {
  try {
    return (await ensurePermission()).granted;
  } catch {
    return false;
  }
}

/**
 * Finds the phone for the "Centre on me" button, asking for location
 * permission first if it's off. Never throws.
 */
export async function locateMe(): Promise<LocateResult> {
  let permission: Location.LocationPermissionResponse;
  try {
    permission = await ensurePermission();
  } catch {
    return { status: 'unavailable' };
  }
  if (!permission.granted) return { status: 'denied', canAskAgain: permission.canAskAgain };

  const location = await getDeviceLocation({ timeoutMs: LOCATE_TIMEOUT_MS });
  return location ? { status: 'found', location } : { status: 'unavailable' };
}

/** Whether location permission is already on, without asking. Never throws. */
export async function hasLocationPermission(): Promise<boolean> {
  try {
    return (await Location.getForegroundPermissionsAsync()).granted;
  } catch {
    return false;
  }
}
