import { PermissionStatus } from 'expo';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useThemedStyles, type Theme } from '@/theme';
import { IconButton } from '@/ui';

import { useCaptureDraftStore } from './captureDraftStore';
import { CameraViewfinder } from './components/CameraViewfinder';
import { PermissionPrompt } from './components/PermissionPrompt';
import { useCapturePermissions } from './hooks/useCapturePermissions';
import { useGalleryImport } from './hooks/useGalleryImport';

/**
 * First screen of the capture flow. Asks for the camera permission, then shows
 * the viewfinder. Location is optional: it's requested once the camera is on,
 * and when it's off the photo is still taken and the pin is placed by hand later.
 * Picking from the gallery needs neither, so it's offered even without the camera.
 * Opened as `/capture?spotId=…` ("Add another visit"), the meal goes to that spot.
 */
export function CaptureScreen() {
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const { spotId } = useLocalSearchParams<{ spotId?: string }>();
  const setTargetSpotId = useCaptureDraftStore((s) => s.setTargetSpotId);
  useEffect(() => {
    if (spotId) setTargetSpotId(spotId);
  }, [spotId, setTargetSpotId]);
  const { camera, requestCamera, location, requestLocation } = useCapturePermissions();
  const askedForLocation = useRef(false);
  const openReview = () => router.push('/capture/review');
  const gallery = useGalleryImport(openReview);

  const cameraGranted = camera?.granted ?? false;
  const locationUndetermined = location?.status === PermissionStatus.UNDETERMINED;

  useEffect(() => {
    if (cameraGranted && locationUndetermined && !askedForLocation.current) {
      askedForLocation.current = true;
      void requestLocation();
    }
  }, [cameraGranted, locationUndetermined, requestLocation]);

  const close = () => router.back();

  if (!camera) {
    // Permission status is still loading: a blank viewfinder avoids a flash of the prompt.
    return (
      <SafeAreaView style={styles.loading} edges={['top', 'left', 'right']}>
        <IconButton icon="close" aria-label="Close" variant="overlay" onPress={close} />
      </SafeAreaView>
    );
  }

  if (!camera.granted) {
    const galleryProps = {
      secondaryAction: {
        label: 'Choose from gallery',
        icon: 'photo-library',
        onPress: () => void gallery.importPhoto(),
        loading: gallery.busy,
      },
      error: gallery.error,
    } as const;
    return camera.canAskAgain ? (
      <PermissionPrompt
        onClose={close}
        icon="photo-camera"
        title="Snap your meal"
        message="Food Spot Journal uses the camera to take photos of your meals. Photos stay on your phone."
        actionLabel="Allow camera"
        onAction={() => void requestCamera()}
        {...galleryProps}
      />
    ) : (
      <PermissionPrompt
        onClose={close}
        icon="no-photography"
        title="Camera access is off"
        message="To take photos here, turn on camera access for Food Spot Journal in Settings."
        actionLabel="Open settings"
        onAction={() => void Linking.openSettings()}
        {...galleryProps}
      />
    );
  }

  const fixLocation = () => {
    if (location?.canAskAgain) void requestLocation();
    else void Linking.openSettings();
  };

  return (
    <CameraViewfinder
      onClose={close}
      onCaptured={openReview}
      locationOff={location != null && !location.granted}
      onFixLocation={fixLocation}
    />
  );
}

const makeStyles = (t: Theme) =>
  ({
    loading: {
      flex: 1,
      backgroundColor: t.colors.camera,
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.sm,
    },
  }) as const;
