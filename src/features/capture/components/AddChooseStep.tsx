import { Pressable, View } from 'react-native';

import type { SpotSummary } from '@/features/spots/spot.schema';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, Text } from '@/ui';

import { AccessOffNotice } from './AccessOffNotice';
import { SpotPhoto } from './SpotPhoto';

export type AddChooseStepProps = {
  /** Opened from a spot's "Add another visit": the spot is fixed and the picker is hidden. */
  locked: boolean;
  /** The fixed spot, once it has loaded. */
  lockedSpot: SpotSummary | null;
  onTakePhoto: () => void;
  onPickPhoto: () => void;
  pickingPhoto: boolean;
  galleryError: string | null;
  /** Set after the user refused the camera. */
  cameraOff: { canAskAgain: boolean } | null;
  /** Set after the user refused access to their photos. */
  photosOff: { canAskAgain: boolean } | null;
};

/** The add drawer before the photo: the camera or the gallery. The rest comes after it. */
export function AddChooseStep({
  locked,
  lockedSpot,
  onTakePhoto,
  onPickPhoto,
  pickingPhoto,
  galleryError,
  cameraOff,
  photosOff,
}: AddChooseStepProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.root}>
      <Text variant="headline" role="heading">
        {locked ? 'Add a visit' : 'Add a meal'}
      </Text>

      {lockedSpot ? (
        <View style={styles.lockedRow}>
          <SpotPhoto spotId={lockedSpot.id} size={44} />
          <View style={styles.fill}>
            <Text variant="heading" numberOfLines={1}>
              {lockedSpot.name}
            </Text>
            <Text variant="caption" color="textMuted">
              This will be visit {lockedSpot.visitCount + 1}
            </Text>
          </View>
          <Icon name="check" size={22} color={theme.colors.primary} />
        </View>
      ) : null}

      <View style={styles.sources}>
        <Pressable
          role="button"
          aria-label="Take a photo"
          onPress={onTakePhoto}
          style={({ pressed }) => [styles.source, styles.camera, pressed && styles.pressed]}
        >
          <View style={[styles.sourceIcon, styles.cameraIcon]}>
            <Icon name="photo-camera" size={24} color={theme.colors.onPrimary} />
          </View>
          <View>
            <Text variant="heading" color="onPrimary">
              Take a photo
            </Text>
            <Text variant="caption" color="onPrimary">
              Uses your location
            </Text>
          </View>
        </Pressable>
        <Pressable
          role="button"
          aria-label="Choose from gallery"
          aria-busy={pickingPhoto}
          disabled={pickingPhoto}
          onPress={onPickPhoto}
          style={({ pressed }) => [styles.source, styles.gallery, pressed && styles.pressed]}
        >
          <View style={[styles.sourceIcon, styles.galleryIcon]}>
            <Icon name="photo-library" size={24} color={theme.colors.primary} />
          </View>
          <View>
            <Text variant="heading">From gallery</Text>
            <Text variant="caption" color="textMuted">
              From your photos
            </Text>
          </View>
        </Pressable>
      </View>
      {cameraOff ? <AccessOffNotice what="camera" {...cameraOff} /> : null}
      {photosOff ? <AccessOffNotice what="photos" {...photosOff} /> : null}
      {galleryError ? (
        <Text variant="caption" color="danger" role="alert">
          {galleryError}
        </Text>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { gap: t.spacing.lg, paddingTop: t.spacing.xs },
    fill: { flex: 1, minWidth: 0 },
    lockedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      padding: t.spacing.sm + 2,
      paddingRight: t.spacing.md,
      borderRadius: t.radius.lg + 2,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    sources: { flexDirection: 'row', gap: t.spacing.sm + 2 },
    source: {
      flex: 1,
      height: 116,
      padding: t.spacing.md + 2,
      borderRadius: t.radius.xl + 2,
      justifyContent: 'space-between',
    },
    camera: { backgroundColor: t.colors.primary },
    gallery: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
    sourceIcon: {
      width: 44,
      height: 44,
      borderRadius: t.radius.md + 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cameraIcon: { backgroundColor: t.colors.primaryRaised },
    galleryIcon: { backgroundColor: t.colors.primarySoft },
    pressed: { opacity: 0.85 },
  }) as const;
