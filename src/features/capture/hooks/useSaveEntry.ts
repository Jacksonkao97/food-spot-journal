import { useMutation } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';

import { useRepositories } from '@/data/RepositoryProvider';
import { useInvalidateJournal } from '@/data/useInvalidateJournal';
import { deletePhoto, storePhoto } from '@/features/photos/photoStorage';

import { saveEntryWithPhoto, type EntryToSave } from '../saveEntry';

/** Saves the captured photo and its entry; refreshes the journal on success. */
export function useSaveEntry() {
  const { entries } = useRepositories();
  const invalidate = useInvalidateJournal();
  return useMutation({
    mutationFn: ({ photoUri, entry }: { photoUri: string; entry: EntryToSave }) =>
      saveEntryWithPhoto(
        { entries, storePhoto: (uri) => storePhoto(uri, randomUUID), deletePhoto },
        photoUri,
        entry,
      ),
    onSuccess: invalidate,
  });
}
