import * as ImagePicker from 'expo-image-picker';
import { PermissionsAndroid, Platform } from 'react-native';

import { readExifDate, readExifLocation } from '@/lib/exif';
import type { Coordinates } from '@/lib/geo';

import type { CapturedPhoto } from './captureDraftStore';

export type GalleryPhoto = {
  photo: CapturedPhoto;
  /** The EXIF date taken, or `null` when the photo has none. */
  takenAt: Date | null;
  /** The EXIF GPS position, or `null` when the photo has none (or it was stripped). */
  location: Coordinates | null;
  /**
   * False when Android refused access to photo locations (`ACCESS_MEDIA_LOCATION`),
   * so any GPS in the photo was hidden from the app.
   */
  locationAccess: boolean;
};

/**
 * Lets the user pick one photo from their library and reads where and when it
 * was taken from its EXIF data. Returns `null` if they cancel.
 *
 * Android hides GPS from photos it shares with apps unless two things hold:
 * - the app has `ACCESS_MEDIA_LOCATION`, asked for here first; and
 * - the photo doesn't come through the system Photo Picker, which strips GPS
 *   whatever the permission says. So Android uses the `legacy` picker
 *   (the system file chooser), which honours the permission.
 * iOS returns GPS from its picker without any permission.
 */
export async function pickGalleryPhoto(): Promise<GalleryPhoto | null> {
  const locationAccess = await ensureMediaLocationAccess();

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    exif: true,
    // 1 copies the original untouched; `storePhoto` resizes it when the entry is saved.
    quality: 1,
    legacy: Platform.OS === 'android',
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;

  return {
    photo: { uri: asset.uri, width: asset.width, height: asset.height },
    takenAt: readExifDate(asset.exif),
    location: readExifLocation(asset.exif),
    locationAccess,
  };
}

/** Android 10 (API 29) introduced location redaction for shared photos. */
const MEDIA_LOCATION_MIN_API = 29;

/**
 * Makes sure the app may read GPS from photos on Android 10+. Never throws:
 * without the permission, gallery photos simply come in without a location.
 */
export async function ensureMediaLocationAccess(): Promise<boolean> {
  if (
    Platform.OS !== 'android' ||
    typeof Platform.Version !== 'number' ||
    Platform.Version < MEDIA_LOCATION_MIN_API
  ) {
    return true;
  }
  const permission = PermissionsAndroid.PERMISSIONS.ACCESS_MEDIA_LOCATION;
  try {
    if (await PermissionsAndroid.check(permission)) return true;
    return (await PermissionsAndroid.request(permission)) === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}
