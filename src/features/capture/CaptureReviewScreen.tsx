import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, EmptyState, Icon, Screen, Text, type IconName } from '@/ui';

import { useCaptureDraftStore, type DeviceLocationState } from './captureDraftStore';

function describeLocation(state: DeviceLocationState): { icon: IconName; text: string } {
  switch (state.status) {
    case 'locating':
      return { icon: 'my-location', text: 'Finding your location…' };
    case 'found':
      return {
        icon: 'location-on',
        text: `Location tagged (${state.coords.lat.toFixed(5)}, ${state.coords.lng.toFixed(5)})`,
      };
    case 'unavailable':
      return {
        icon: 'location-off',
        text: "No location found. You'll be able to place a pin by hand.",
      };
  }
}

/**
 * Shows the photo just taken and where it was tagged, with a retake button.
 * The continue step into the details form arrives with issue #12.
 */
export function CaptureReviewScreen() {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const draft = useCaptureDraftStore((s) => s.draft);
  const clearDraft = useCaptureDraftStore((s) => s.clearDraft);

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

  const location = describeLocation(draft.deviceLocation);

  return (
    <Screen edges={['bottom', 'left', 'right']}>
      <Image
        source={{ uri: draft.photo.uri }}
        style={styles.photo}
        contentFit="contain"
        accessibilityLabel="Photo you just took"
      />
      <View style={styles.location}>
        <Icon name={location.icon} size={20} color={theme.colors.textMuted} />
        <Text color="textMuted" style={styles.locationText}>
          {location.text}
        </Text>
      </View>
      <Button label="Retake" icon="replay" variant="secondary" fullWidth onPress={retake} />
    </Screen>
  );
}

const makeStyles = (t: Theme) =>
  ({
    photo: {
      flex: 1,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.surfaceMuted,
    },
    location: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    locationText: { flex: 1 },
  }) as const;
