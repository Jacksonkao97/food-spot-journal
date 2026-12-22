import * as ImagePicker from 'expo-image-picker';

import { readExifDate, readExifLocation } from '@/lib/exif';
import type { Coordinates } from '@/lib/geo';

import type { CapturedPhoto } from './captureDraftStore';

export type GalleryPhoto = {
  photo: CapturedPhoto;
  /** The EXIF date taken, or `null` when the photo has none. */
  takenAt: Date | null;
  /** The EXIF GPS position, or `null` when the photo has none (always, on Android). */
  location: Coordinates | null;
};

/**
 * Lets the user pick one photo from their library and reads where and when it
 * was taken from its EXIF data. Returns `null` if they cancel.
 *
 * Uses the system photo picker, which needs no permission on Android or iOS. On Android it
 * always hides a photo's GPS from the app (the date taken stays), so there `location` is
 * `null` and the meal's location comes from the chosen spot or a pin instead. Reading the
 * GPS would take the file chooser (`legacy`) and an `ACCESS_MEDIA_LOCATION` prompt.
 */
export async function pickGalleryPhoto(): Promise<GalleryPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    exif: true,
    // 1 copies the original untouched; `storePhoto` resizes it when the entry is saved.
    quality: 1,
  });
  const asset = result.canceled ? undefined : result.assets[0];
  if (!asset) return null;

  return {
    photo: { uri: asset.uri, width: asset.width, height: asset.height },
    takenAt: readExifDate(asset.exif),
    location: readExifLocation(asset.exif),
  };
}
