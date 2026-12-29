import { useQuery } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { usePreparePlaces } from '@/features/spots/hooks/usePlacesAround';
import { useSpots } from '@/features/spots/hooks/useSpots';
import { BottomSheet, type BottomSheetHandle } from '@/ui';

import { sheetSpots } from './addSheetSpots';
import { useCaptureDraftStore } from './captureDraftStore';
import { AddChooseStep } from './components/AddChooseStep';
import { AddDetailsStep } from './components/AddDetailsStep';
import { useCapturePermissions } from './hooks/useCapturePermissions';
import { currentLocationQuery } from './hooks/useCurrentLocation';
import { useGalleryImport } from './hooks/useGalleryImport';
import { useTargetSpot } from './hooks/useTargetSpot';

/**
 * The drawer the + button opens. First it asks for a photo (camera or gallery); once there
 * is one it grows into the meal form, with the place, the dish and the rating. Opened as
 * `/capture?spotId=…` ("Add another visit"), the spot is fixed.
 */
export function AddSheetScreen() {
  const router = useRouter();
  const { spotId } = useLocalSearchParams<{ spotId?: string }>();
  const locked = Boolean(spotId);

  const draft = useCaptureDraftStore((s) => s.draft);
  const setTargetSpotId = useCaptureDraftStore((s) => s.setTargetSpotId);
  const targetSpot = useTargetSpot();

  useEffect(() => {
    if (spotId) setTargetSpotId(spotId);
  }, [spotId, setTargetSpotId]);

  // Where the phone is now: puts the nearest spots first, and starts the pin for a photo
  // without a location. Null without location permission.
  const { data: here = null, isLoading: findingHere } = useQuery(currentLocationQuery);

  // Most meals are added where they are eaten, so the places load while the photo is taken.
  usePreparePlaces(locked ? null : here);

  const spots = useSpots();
  const choices = useMemo(() => sheetSpots(spots.data ?? [], here), [spots.data, here]);

  // The camera opens only once it's allowed; a refusal is explained here in the drawer.
  const { camera, requestCamera } = useCapturePermissions();
  const [cameraRefused, setCameraRefused] = useState(false);
  const askingForCamera = useRef(false);
  const openCamera = async () => {
    if (askingForCamera.current) return;
    askingForCamera.current = true;
    try {
      const { granted } = camera?.granted ? camera : await requestCamera();
      setCameraRefused(!granted);
      if (granted) router.push('/capture/camera');
    } finally {
      askingForCamera.current = false;
    }
  };
  const cameraOff =
    cameraRefused && camera && !camera.granted ? { canAskAgain: camera.canAskAgain } : null;

  const gallery = useGalleryImport();
  const sheet = useRef<BottomSheetHandle>(null);
  const leave = useCallback(() => router.back(), [router]);

  if (draft) {
    return (
      <BottomSheet
        aria-label={locked ? 'Add a visit' : 'Add a meal'}
        ref={sheet}
        onClose={leave}
        expanded
      >
        <AddDetailsStep
          draft={draft}
          spotLocked={locked}
          here={here}
          findingHere={findingHere}
          spots={choices}
          onSelectSpot={setTargetSpotId}
          onRetake={() => {
            // The photo stays until there's a new one, so backing out of the camera keeps it.
            if (draft.source === 'camera') void openCamera();
            else void gallery.importPhoto();
          }}
          retaking={gallery.busy}
          photoError={gallery.error}
          cameraOff={cameraOff}
          photosOff={gallery.refused}
          onSaved={(entry) => {
            // The one moment worth a "done" buzz: a meal is in the journal.
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => {},
            );
            if (locked) sheet.current?.close();
            else router.replace({ pathname: '/spot/[id]', params: { id: entry.spotId } });
          }}
        />
      </BottomSheet>
    );
  }

  return (
    <BottomSheet aria-label={locked ? 'Add a visit' : 'Add a meal'} ref={sheet} onClose={leave}>
      <AddChooseStep
        locked={locked}
        lockedSpot={locked ? targetSpot : null}
        onTakePhoto={() => void openCamera()}
        onPickPhoto={() => void gallery.importPhoto()}
        pickingPhoto={gallery.busy}
        galleryError={gallery.error}
        cameraOff={cameraOff}
        photosOff={gallery.refused}
      />
    </BottomSheet>
  );
}
