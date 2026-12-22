import { CameraView, type CameraType, type FlashMode } from 'expo-camera';
import { useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, IconButton, Text, type IconName } from '@/ui';

import { useCaptureDraftStore } from '../captureDraftStore';
import { getDeviceLocation } from '../deviceLocation';
import { useGalleryImport } from '../hooks/useGalleryImport';
import { accessOffMessage } from './AccessOffNotice';
import { ShutterButton } from './ShutterButton';

type FlashSetting = Extract<FlashMode, 'off' | 'auto' | 'on'>;

const flashCycle: Record<FlashSetting, { next: FlashSetting; icon: IconName; label: string }> = {
  off: { next: 'auto', icon: 'flash-off', label: 'Flash off' },
  auto: { next: 'on', icon: 'flash-auto', label: 'Flash auto' },
  on: { next: 'off', icon: 'flash-on', label: 'Flash on' },
};

export type CameraViewfinderProps = {
  onClose: () => void;
  /** Called once a photo, taken or picked from the gallery, is in the capture draft. */
  onCaptured: () => void;
  /** True when location permission is off; shows a chip that fixes it. */
  locationOff: boolean;
  onFixLocation: () => void;
};

/**
 * Camera with close, flash and flip controls, a gallery button and a shutter.
 * The preview has the photo's own 3:4 shape, with black above and below: filling a tall
 * screen would hide the sides of the picture and look zoomed in.
 * Pressing the shutter takes the photo and starts the device location lookup
 * at the same moment, so the location matches where the photo was taken.
 */
export function CameraViewfinder({
  onClose,
  onCaptured,
  locationOff,
  onFixLocation,
}: CameraViewfinderProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const cameraRef = useRef<CameraView>(null);
  // Only one camera preview can run at a time, and it shouldn't keep running
  // behind the review screen, so the preview unmounts when this screen is covered.
  const focused = useIsFocused();
  const [ready, setReady] = useState(false);
  // A remounted preview has to report ready again before it can take a photo.
  const [wasFocused, setWasFocused] = useState(focused);
  if (focused !== wasFocused) {
    setWasFocused(focused);
    setReady(false);
  }
  const [busy, setBusy] = useState(false);
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashSetting>('off');
  const [error, setError] = useState<string | null>(null);
  const [mountError, setMountError] = useState<string | null>(null);
  const startCameraDraft = useCaptureDraftStore((s) => s.startCameraDraft);
  const setDeviceLocation = useCaptureDraftStore((s) => s.setDeviceLocation);
  const gallery = useGalleryImport(onCaptured);

  const takePhoto = async () => {
    const camera = cameraRef.current;
    if (!camera || busy || gallery.busy) return;
    setBusy(true);
    setError(null);
    const location = getDeviceLocation();
    try {
      const { uri, width, height } = await camera.takePictureAsync({ quality: 0.9 });
      const draftId = startCameraDraft({ uri, width, height }, new Date());
      void location.then((coords) => setDeviceLocation(draftId, coords));
      onCaptured();
    } catch {
      setError("Couldn't take the photo. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const flip = () => setFacing((current) => (current === 'back' ? 'front' : 'back'));

  const flashInfo = flashCycle[flash];
  const message =
    error ??
    gallery.error ??
    (gallery.refused && accessOffMessage({ what: 'photos', ...gallery.refused }));

  return (
    <View style={styles.root}>
      {focused && !mountError && (
        <View style={styles.previewArea}>
          <View testID="camera-frame" style={styles.preview}>
            <CameraView
              ref={cameraRef}
              style={StyleSheet.absoluteFill}
              // Android: fit the whole picture in the view instead of cropping it to fill.
              ratio="4:3"
              facing={facing}
              // The front camera has no flash; keep the user's setting for when they flip back.
              flash={facing === 'back' ? flash : 'off'}
              onCameraReady={() => setReady(true)}
              onMountError={({ message }) => setMountError(message)}
            />
          </View>
        </View>
      )}
      <SafeAreaView style={styles.overlay} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.topBar}>
          <IconButton icon="close" aria-label="Close" variant="overlay" onPress={onClose} />
          {locationOff ? (
            <Pressable
              role="button"
              aria-label="Location is off. Turn on location"
              onPress={onFixLocation}
              style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
            >
              <Icon name="location-off" size={18} color={theme.colors.warning} />
              <Text variant="labelMedium" color="onCamera">
                Location off · Tap to allow
              </Text>
            </Pressable>
          ) : (
            <View style={styles.chip} accessible aria-label="Location on">
              <View style={styles.dot} />
              <Text variant="labelMedium" color="onCamera">
                Location on
              </Text>
            </View>
          )}
          {facing === 'back' ? (
            <IconButton
              icon={flashInfo.icon}
              aria-label={flashInfo.label}
              variant="overlay"
              onPress={() => setFlash(flashInfo.next)}
            />
          ) : (
            <View style={styles.placeholder} />
          )}
        </View>

        <View style={styles.middle}>
          {mountError ? (
            <View style={styles.message}>
              <Icon name="no-photography" size={40} color={theme.colors.onCamera} />
              <Text variant="heading" color="onCamera" align="center" role="heading">
                Camera unavailable
              </Text>
              <Text color="onCamera" align="center">
                {mountError}
              </Text>
            </View>
          ) : null}
        </View>

        {message ? (
          <View style={styles.errorPill} role="alert" accessible accessibilityLiveRegion="polite">
            <Text variant="label" color="onCamera" align="center">
              {message}
            </Text>
          </View>
        ) : null}

        <Text variant="caption" color="onCamera" align="center" style={styles.hint}>
          {"Snap your meal. We'll tag where you are."}
        </Text>
        <View style={styles.bottomBar}>
          {/* Works without a camera, so it stays on when the preview fails. */}
          <IconButton
            icon="photo-library"
            aria-label="Choose from gallery"
            variant="overlay"
            disabled={busy || gallery.busy}
            onPress={() => void gallery.importPhoto()}
          />
          <ShutterButton
            onPress={takePhoto}
            disabled={!ready || !!mountError || gallery.busy}
            busy={busy}
          />
          <IconButton
            icon="cameraswitch"
            aria-label={facing === 'back' ? 'Switch to front camera' : 'Switch to back camera'}
            variant="overlay"
            disabled={busy || !!mountError}
            onPress={flip}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { flex: 1, backgroundColor: t.colors.camera },
    previewArea: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
    preview: { width: '100%', maxHeight: '100%', aspectRatio: 3 / 4 },
    overlay: { flex: 1 },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.sm,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.xs,
      minHeight: t.minTouchTarget,
      paddingHorizontal: t.spacing.md,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.cameraScrim,
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.success,
    },
    hint: { opacity: 0.8, marginBottom: t.spacing.lg },
    pressed: { opacity: 0.7 },
    middle: { flex: 1, justifyContent: 'center' },
    message: { alignItems: 'center', gap: t.spacing.md, paddingHorizontal: t.spacing.xl },
    errorPill: {
      alignSelf: 'center',
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.sm,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.cameraScrim,
      marginBottom: t.spacing.md,
    },
    bottomBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: t.spacing.xl,
      paddingBottom: t.spacing.xl,
    },
    placeholder: { width: t.minTouchTarget, height: t.minTouchTarget },
  }) as const;
