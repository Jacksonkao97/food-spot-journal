import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Image, PermissionsAndroid, Platform } from 'react-native';

import { readExifDate, readExifLocation, type Exif } from '@/lib/exif';
import { readExifTags } from '@/lib/exifBytes';
import type { Coordinates } from '@/lib/geo';

import type { CapturedPhoto } from './captureDraftStore';

export type GalleryPhoto = {
  photo: CapturedPhoto;
  /** The EXIF date taken, or `null` when the photo has none. */
  takenAt: Date | null;
  /** The EXIF GPS position, or `null` when the photo has none (or its app hid it). */
  location: Coordinates | null;
};

export type GalleryAccess = { granted: true } | { granted: false; canAskAgain: boolean };

/** Android 10 (API 29) started hiding where photos were taken. */
const MEDIA_LOCATION_MIN_API = 29;

/**
 * Asks to read photos and where they were taken (`ACCESS_MEDIA_LOCATION`) on Android 10+.
 * Android words it as access to photos and videos. "Select photos" (Android 14+) counts as
 * whatever it does to that one permission. iOS needs nothing: its picker returns the GPS.
 */
export async function requestGalleryAccess(): Promise<GalleryAccess> {
  if (Platform.OS !== 'android' || Platform.Version < MEDIA_LOCATION_MIN_API) {
    return { granted: true };
  }
  const { PERMISSIONS, RESULTS } = PermissionsAndroid;
  const permission = PERMISSIONS.ACCESS_MEDIA_LOCATION;
  if (await PermissionsAndroid.check(permission)) return { granted: true };
  const answer = await PermissionsAndroid.request(permission);
  return answer === RESULTS.GRANTED
    ? { granted: true }
    : { granted: false, canAskAgain: answer !== RESULTS.NEVER_ASK_AGAIN };
}

/**
 * Lets the user pick one photo from their library and reads where and when it
 * was taken from its EXIF data. Returns `null` if they cancel. Call `requestGalleryAccess`
 * first.
 *
 * On Android this opens the system file chooser (`ACTION_OPEN_DOCUMENT`), not the photo
 * picker, which always strips GPS. expo-image-picker's `legacy` option isn't enough: Android
 * can hand its `ACTION_GET_CONTENT` to the photo picker too.
 */
export function pickGalleryPhoto(): Promise<GalleryPhoto | null> {
  return Platform.OS === 'android' ? pickWithFileChooser() : pickWithPhotoPicker();
}

async function pickWithPhotoPicker(): Promise<GalleryPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    exif: true,
    // 1 copies the original untouched; `storePhoto` resizes it when the entry is saved.
    quality: 1,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;
  return withExif({ uri: asset.uri, width: asset.width, height: asset.height }, asset.exif);
}

async function pickWithFileChooser(): Promise<GalleryPhoto | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['image/*'] });
  if (picked.canceled) return null;

  // The chooser's access to the original can end, so work on a copy in the cache.
  const copy = new File(Paths.cache, `gallery-${randomUUID()}`);
  await picked.result.copy(copy);
  const exif = readExifTags(await copy.bytes());
  const { width, height } = await Image.getSize(copy.uri);
  return withExif({ uri: copy.uri, width, height }, exif);
}

function withExif(photo: CapturedPhoto, exif: Exif | null | undefined): GalleryPhoto {
  return { photo, takenAt: readExifDate(exif), location: readExifLocation(exif) };
}
