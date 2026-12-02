import { useState } from 'react';

import { useCaptureDraftStore } from '../captureDraftStore';
import { pickGalleryPhoto } from '../galleryPhoto';

/**
 * Picks a photo from the gallery into a new capture draft, then calls
 * `onImported` (usually to open the review screen). Cancelling the picker
 * leaves the current draft alone.
 */
export function useGalleryImport(onImported: () => void) {
  const startGalleryDraft = useCaptureDraftStore((s) => s.startGalleryDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const importPhoto = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const picked = await pickGalleryPhoto();
      if (picked) {
        startGalleryDraft(
          picked.photo,
          picked.takenAt ?? new Date(),
          picked.location,
          !picked.locationAccess,
        );
        onImported();
      }
    } catch {
      setError("Couldn't open that photo. Try another one.");
    } finally {
      setBusy(false);
    }
  };

  return { importPhoto, busy, error };
}
