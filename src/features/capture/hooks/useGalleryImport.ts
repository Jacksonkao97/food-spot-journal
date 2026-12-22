import { useState } from 'react';

import { useCaptureDraftStore } from '../captureDraftStore';
import { pickGalleryPhoto, requestGalleryAccess } from '../galleryPhoto';

/**
 * Picks a photo from the gallery into a new capture draft, then calls `onImported`. The gallery only opens once the
 * user allows it; after a refusal `refused` says so instead. Cancelling leaves the current
 * draft alone.
 */
export function useGalleryImport(onImported?: () => void) {
  const startGalleryDraft = useCaptureDraftStore((s) => s.startGalleryDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refused, setRefused] = useState<{ canAskAgain: boolean } | null>(null);

  const importPhoto = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const access = await requestGalleryAccess();
      setRefused(access.granted ? null : { canAskAgain: access.canAskAgain });
      if (!access.granted) return;

      const picked = await pickGalleryPhoto();
      if (picked) {
        startGalleryDraft(picked.photo, picked.takenAt ?? new Date(), picked.location);
        onImported?.();
      }
    } catch {
      setError("Couldn't open that photo. Try another one.");
    } finally {
      setBusy(false);
    }
  };

  return { importPhoto, busy, error, refused };
}
