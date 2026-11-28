import type { NewEntry, EntryWithDetails } from '@/features/entries/entry.schema';
import type { EntryRepository } from '@/features/entries/entryRepository';
import type { StoredPhoto } from '@/features/photos/photoStorage';

/** Everything about a new entry except its stored photo, which saving creates. */
export type EntryToSave = Omit<NewEntry, 'photo'>;

export type SaveEntryDeps = {
  entries: Pick<EntryRepository, 'create'>;
  storePhoto: (sourceUri: string) => Promise<StoredPhoto>;
  deletePhoto: (localPath: string) => boolean;
};

/**
 * Saves a captured meal: copies the photo into app storage (resized), then
 * writes the spot (if new), entry and photo rows in one transaction.
 * If the database write fails, the copied photo is deleted again so no
 * orphaned file is left behind. Rejects with the original error.
 */
export async function saveEntryWithPhoto(
  { entries, storePhoto, deletePhoto }: SaveEntryDeps,
  photoUri: string,
  entry: EntryToSave,
): Promise<EntryWithDetails> {
  const photo = await storePhoto(photoUri);
  try {
    return entries.create({ ...entry, photo });
  } catch (error) {
    deletePhoto(photo.localPath);
    throw error;
  }
}
