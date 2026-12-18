import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Linking, View } from 'react-native';

import type { CaptureLocationSource } from '@/lib/captureLocation';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Card, EmptyState, Icon, Screen, Text, type IconName } from '@/ui';

import {
  getDraftLocation,
  useCaptureDraftStore,
  type CaptureDraft,
  type CaptureSource,
  type DraftLocation,
} from './captureDraftStore';
import { useGalleryImport } from './hooks/useGalleryImport';
import { useTargetSpot } from './hooks/useTargetSpot';

const foundLabel: Record<CaptureLocationSource, string> = {
  manual: 'Location tagged',
  exif: 'Location from photo',
  device: 'Location tagged',
  spot: "Using the spot's location",
};

function describeLocation(
  draft: CaptureDraft,
  state: DraftLocation,
): { icon: IconName; text: string } {
  switch (state.status) {
    case 'locating':
      return { icon: 'my-location', text: 'Finding your location…' };
    case 'found': {
      const { lat, lng, source } = state.location;
      return {
        icon: 'location-on',
        text: `${foundLabel[source]} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
      };
    }
    case 'unavailable':
      return {
        icon: 'location-off',
        text: draft.photoLocationBlocked
          ? "Photo locations are turned off for this app, so this photo came in without one. You'll place a pin next."
          : noLocationText[draft.source],
      };
  }
}

const noLocationText: Record<CaptureSource, string> = {
  camera: "No location found. You'll place a pin on the map next.",
  gallery: "This photo has no location. You'll place a pin on the map next.",
};

/** "20 Nov 2026, 7:42 pm", in the phone's locale. */
export function formatTakenAt(date: Date): string {
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Shows the photo just taken or picked and where it was tagged, with a button
 * to retake it (camera) or choose another (gallery), or continue to the details form.
 */
export function CaptureReviewScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const draft = useCaptureDraftStore((s) => s.draft);
  const clearDraft = useCaptureDraftStore((s) => s.clearDraft);
  const targetSpot = useTargetSpot();
  // A new pick replaces the draft in place, so there is nowhere to go afterwards.
  const gallery = useGalleryImport(() => {});

  const retake = () => {
    clearDraft();
    router.back();
  };

  if (!draft) {
    return (
      <Screen>
        <EmptyState
          icon="photo-camera"
          title="No photo yet"
          message="Take a photo of your meal to start a new entry."
          action={<Button label="Open camera" fullWidth onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  const draftLocation = getDraftLocation(draft, targetSpot);
  const location = describeLocation(draft, draftLocation);
  const fromGallery = draft.source === 'gallery';
  const noLocation = draftLocation.status === 'unavailable';

  // With no location to start from, the pin comes next; going back from it lands on the details.
  const proceed = () => {
    router.push('/capture/details');
    if (noLocation) router.push('/capture/location');
  };

  return (
    <Screen edges={['bottom', 'left', 'right']}>
      <Image
        source={{ uri: draft.photo.uri }}
        style={styles.photo}
        contentFit="contain"
        accessibilityLabel={fromGallery ? 'Photo you picked' : 'Photo you just took'}
      />
      <Card>
        {fromGallery ? (
          <View style={styles.row}>
            <Icon name="event" size={20} color={theme.colors.textMuted} />
            <Text color="textMuted" style={styles.rowText}>
              Taken {formatTakenAt(draft.capturedAt)}
            </Text>
          </View>
        ) : null}
        <View style={styles.row}>
          <Icon
            name={location.icon}
            size={20}
            color={
              draftLocation.status === 'found'
                ? theme.colors.success
                : draftLocation.status === 'unavailable'
                  ? theme.colors.warning
                  : theme.colors.textMuted
            }
          />
          <Text style={styles.rowText}>{location.text}</Text>
        </View>
        {noLocation && draft.photoLocationBlocked ? (
          <Button
            label="Open settings"
            icon="settings"
            variant="ghost"
            size="compact"
            onPress={() => void Linking.openSettings()}
          />
        ) : null}
      </Card>
      {gallery.error ? (
        <Text color="danger" role="alert">
          {gallery.error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        {fromGallery ? (
          <Button
            label="Choose another"
            icon="photo-library"
            variant="secondary"
            loading={gallery.busy}
            onPress={() => void gallery.importPhoto()}
            style={styles.action}
          />
        ) : (
          <Button
            label="Retake"
            icon="replay"
            variant="secondary"
            onPress={retake}
            style={styles.action}
          />
        )}
        <Button
          label={noLocation ? 'Place pin' : 'Continue'}
          icon={noLocation ? 'add-location-alt' : 'arrow-forward'}
          onPress={proceed}
          style={styles.action}
        />
      </View>
    </Screen>
  );
}

const makeStyles = (t: Theme) =>
  ({
    photo: {
      flex: 1,
      borderRadius: t.radius.xl,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceMuted,
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    rowText: { flex: 1 },
    actions: { flexDirection: 'row', gap: t.spacing.md },
    action: { flex: 1, paddingHorizontal: t.spacing.md },
  }) as const;
