import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useSpots } from '@/features/spots/hooks/useSpots';
import { BottomSheet } from '@/ui';

import { defaultSheetSpot, sheetSpots } from './addSheetSpots';
import { useCaptureDraftStore } from './captureDraftStore';
import { AddChooseStep } from './components/AddChooseStep';
import { AddDetailsStep } from './components/AddDetailsStep';
import { useCapturePermissions } from './hooks/useCapturePermissions';
import { useCurrentLocation } from './hooks/useCurrentLocation';
import { useGalleryImport } from './hooks/useGalleryImport';
import { useTargetSpot } from './hooks/useTargetSpot';

/**
 * The drawer the + button opens. First it asks where you ate and for a photo (camera or
 * gallery); once there is a photo it grows into the meal form. Opened as `/capture?spotId=…`
 * ("Add another visit"), the spot is fixed.
 */
export function AddSheetScreen() {
  const router = useRouter();
  const { spotId } = useLocalSearchParams<{ spotId?: string }>();
  const locked = Boolean(spotId);

  const draft = useCaptureDraftStore((s) => s.draft);
  const targetSpotId = useCaptureDraftStore((s) => s.targetSpotId);
  const newSpot = useCaptureDraftStore((s) => s.newSpot);
  const setTargetSpotId = useCaptureDraftStore((s) => s.setTargetSpotId);
  const chooseNewSpot = useCaptureDraftStore((s) => s.chooseNewSpot);
  const startNewSpotAt = useCaptureDraftStore((s) => s.startNewSpotAt);
  const placeNewSpot = useCaptureDraftStore((s) => s.placeNewSpot);
  const targetSpot = useTargetSpot();

  useEffect(() => {
    if (spotId) setTargetSpotId(spotId);
  }, [spotId, setTargetSpotId]);

  // Where the phone is now, to put the nearest spots first. Without location permission
  // the spots are listed by last visit instead.
  const here = useCurrentLocation(!locked);

  const spots = useSpots();
  const choices = useMemo(() => sheetSpots(spots.data ?? [], here), [spots.data, here]);
  const suggested = defaultSheetSpot(choices);
  const selected = newSpot ? 'new' : (targetSpotId ?? suggested?.id ?? null);

  // A new spot's pin starts where the phone is, as soon as that is known.
  const needsPin = newSpot !== null && newSpot.pin === null;
  useEffect(() => {
    if (needsPin && here) startNewSpotAt(here);
  }, [needsPin, here, startNewSpotAt]);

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

  const gallery = useGalleryImport(() => undefined);
  const close = () => router.back();

  const beforePhoto = () => {
    // A spot only highlighted as the nearest becomes the pick once the user moves on.
    if (!locked && !newSpot && !targetSpotId && suggested) setTargetSpotId(suggested.id);
  };

  if (draft) {
    return (
      <BottomSheet aria-label={locked ? 'Add a visit' : 'Add a meal'} onClose={close} expanded>
        <AddDetailsStep
          draft={draft}
          spotLocked={locked}
          newSpotChosen={newSpot !== null}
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
          onPlacePin={() => router.push('/capture/location')}
          onSaved={(entry) => {
            // The one moment worth a "done" buzz: a meal is in the journal.
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => {},
            );
            if (locked) router.back();
            else router.replace({ pathname: '/spot/[id]', params: { id: entry.spotId } });
          }}
        />
      </BottomSheet>
    );
  }

  return (
    <BottomSheet aria-label={locked ? 'Add a visit' : 'Add a meal'} onClose={close}>
      <AddChooseStep
        locked={locked}
        lockedSpot={locked ? targetSpot : null}
        spots={choices}
        selected={selected}
        onSelectSpot={setTargetSpotId}
        onSelectNewSpot={chooseNewSpot}
        newSpot={newSpot ?? { pin: null, placed: false, name: null }}
        onPlaceNewSpot={placeNewSpot}
        onTakePhoto={() => {
          beforePhoto();
          void openCamera();
        }}
        onPickPhoto={() => {
          beforePhoto();
          void gallery.importPhoto();
        }}
        pickingPhoto={gallery.busy}
        galleryError={gallery.error}
        cameraOff={cameraOff}
      />
    </BottomSheet>
  );
}
