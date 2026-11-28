import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { isPhotoPath, PHOTOS_DIR, photoPathFor } from '@/lib/photoPath';

/** Longest side of a stored photo, in pixels (ADR 0010). */
export const PHOTO_MAX_EDGE = 1600;

/** JPEG quality, 0 to 1. A 1600 px photo comes out at a few hundred KB. */
export const PHOTO_JPEG_QUALITY = 0.8;

/** A photo copied into app storage: the values `entry_photos` needs. */
export type StoredPhoto = {
  /** Relative to the document directory, for example `photos/<uuid>.jpg`. */
  localPath: string;
  /** Size of the stored file, after resizing. */
  width: number;
  height: number;
};

/**
 * Copies a photo from the camera or picker into the app's own storage, shrunk
 * to fit within `PHOTO_MAX_EDGE` on both sides and saved as JPEG. Smaller photos
 * keep their size. The temporary original can go away afterwards: the journal
 * only ever reads the copy.
 *
 * The image is downsampled while it's decoded, so a 50 MP photo never sits
 * in memory at full size. Rejects if the photo can't be read or written.
 */
export async function storePhoto(sourceUri: string, newId: () => string): Promise<StoredPhoto> {
  const context = ImageManipulator.manipulate(sourceUri, {
    maxWidth: PHOTO_MAX_EDGE,
    maxHeight: PHOTO_MAX_EDGE,
  });
  try {
    const image = await context.renderAsync();
    try {
      // saveAsync writes to the cache directory; move the file to where it belongs.
      const saved = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress: PHOTO_JPEG_QUALITY,
      });
      const localPath = photoPathFor(newId());
      new Directory(Paths.document, PHOTOS_DIR).create({ intermediates: true, idempotent: true });
      await new File(saved.uri).move(new File(Paths.document, localPath));
      return { localPath, width: saved.width, height: saved.height };
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}

/**
 * Turns a stored photo's relative path into a `file://` URI that `expo-image`
 * can show. Resolved each time, because the document directory can move
 * between installs on iOS.
 */
export function photoUri(localPath: string): string {
  return new File(Paths.document, localPath).uri;
}

/**
 * Deletes a stored photo's file. Returns whether a file was removed. Never
 * throws: a file that is already gone, or a path outside the photos folder,
 * is left alone.
 *
 * Soft-deleting an entry keeps its file, so the entry can still be synced and
 * restored. Call this when the entry is removed for good (the Phase 2 purge of
 * soft-deleted rows), or to clean up a photo whose entry failed to save.
 */
export function deletePhoto(localPath: string): boolean {
  if (!isPhotoPath(localPath)) return false;
  try {
    const file = new File(Paths.document, localPath);
    if (!file.exists) return false;
    file.delete();
    return true;
  } catch {
    return false;
  }
}
