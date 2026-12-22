import { useRouter } from 'expo-router';
import { useState } from 'react';

import { LocationPickerMap } from '@/features/map/components/LocationPickerMap';
import type { Coordinates } from '@/lib/geo';
import { Button, EmptyState, Screen } from '@/ui';

import { getDraftLocation, useCaptureDraftStore, type CaptureDraft } from './captureDraftStore';
import { useTargetSpot } from './hooks/useTargetSpot';

/**
 * Full-screen map for fixing or adding the meal's location. The user drags the
 * pin or taps the map to move it, then confirms. The pin becomes the draft's
 * manual location, which wins over EXIF and device locations.
 */
export function CaptureLocationScreen() {
  const router = useRouter();
  const draft = useCaptureDraftStore((s) => s.draft);

  if (!draft) {
    return (
      <Screen>
        <EmptyState
          icon="photo-camera"
          title="No photo yet"
          message="Take a photo of your meal to start a new entry."
          action={<Button label="Go back" fullWidth onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  return <LocationPicker draft={draft} />;
}

function LocationPicker({ draft }: { draft: CaptureDraft }) {
  const router = useRouter();
  const setManualLocation = useCaptureDraftStore((s) => s.setManualLocation);
  const targetSpot = useTargetSpot();

  const [initial] = useState<Coordinates | null>(() => {
    const location = getDraftLocation(draft, targetSpot);
    return location.status === 'found' ? location.location : null;
  });

  return (
    <LocationPickerMap
      initial={initial}
      onConfirm={(pin, placeName) => {
        setManualLocation(draft.id, pin, placeName);
        router.back();
      }}
    />
  );
}
