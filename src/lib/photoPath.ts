/** Folder inside the app's document directory that holds journal photos. */
export const PHOTOS_DIR = 'photos';

/** Ids become file names, so they may only use characters that are safe in a path. */
const SAFE_ID = /^[A-Za-z0-9-]+$/;

/** What `photoPathFor` writes: `photos/<id>.jpg`, with nothing that could leave the folder. */
const PHOTO_PATH = /^photos\/[A-Za-z0-9-]+\.jpg$/;

/**
 * Where the photo with this id is stored, relative to the app's document
 * directory: `photos/<id>.jpg`. The relative path is what `entry_photos.local_path`
 * holds, because the absolute path of the document directory can change
 * between installs on iOS (ADR 0010).
 */
export function photoPathFor(id: string): string {
  if (!SAFE_ID.test(id)) throw new Error(`Photo id "${id}" can't be used as a file name`);
  return `${PHOTOS_DIR}/${id}.jpg`;
}

/**
 * True for a path `photoPathFor` could have written. Guards file operations
 * so a bad `local_path` value can never touch anything outside the photos folder.
 */
export function isPhotoPath(path: string): boolean {
  return PHOTO_PATH.test(path);
}
