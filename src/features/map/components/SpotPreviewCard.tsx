import { Image } from 'expo-image';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useLatestSpotPhoto } from '@/features/entries/hooks/useEntries';
import { photoUri } from '@/features/photos/photoStorage';
import type { SpotSummary } from '@/features/spots/spot.schema';
import { formatVisitCount } from '@/features/spots/spotFormat';
import { distanceM, formatDistance, type Coordinates } from '@/lib/geo';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Icon, IconButton, layoutMotion, Text } from '@/ui';

export type SpotPreviewCardProps = {
  spot: SpotSummary;
  /** Where the phone is, for the distance; `null` hides it. */
  here: Coordinates | null;
  /** Opens the spot's page. */
  onOpen: () => void;
  /** Opens directions in the maps app. */
  onDirections: () => void;
  onClose: () => void;
};

const PHOTO_SIZE = 60;

/** The card over the map for the picked spot: photo, name, figures, Directions and "See the spot". */
export function SpotPreviewCard({
  spot,
  here,
  onOpen,
  onDirections,
  onClose,
}: SpotPreviewCardProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data: photo } = useLatestSpotPhoto(spot.id);
  const details = [
    here ? formatDistance(distanceM(here, spot)) : null,
    formatVisitCount(spot.visitCount),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Animated.View
      role="region"
      aria-label="Selected spot"
      entering={layoutMotion.riseIn}
      exiting={layoutMotion.sinkOut}
      style={styles.card}
    >
      <View style={styles.row}>
        <View style={styles.photoRing}>
          {photo ? (
            <Image
              source={{ uri: photoUri(photo.localPath) }}
              style={styles.photo}
              contentFit="cover"
              accessibilityLabel={`Latest meal at ${spot.name}`}
            />
          ) : (
            <Icon name="restaurant" size={24} color={theme.colors.primary} />
          )}
        </View>
        <View style={styles.details}>
          <Text variant="headline" numberOfLines={2} role="heading" style={styles.name}>
            {spot.name}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {details}
          </Text>
        </View>
        {spot.averageRating === null ? null : (
          <View
            style={styles.rating}
            accessible
            aria-label={`Rated ${spot.averageRating.toFixed(1)} out of 5`}
          >
            <Text variant="labelMedium" color="onInverseSurface" tabular>
              ★ {spot.averageRating.toFixed(1)}
            </Text>
          </View>
        )}
        <IconButton icon="close" aria-label="Close preview" onPress={onClose} />
      </View>
      <View style={styles.actions}>
        <Button label="Directions" icon="directions" variant="secondary" onPress={onDirections} />
        <View style={styles.fill}>
          <Button
            label="See the spot"
            aria-label={`Open ${spot.name}`}
            fullWidth
            onPress={onOpen}
          />
        </View>
      </View>
    </Animated.View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    card: {
      gap: t.spacing.md,
      padding: t.spacing.md + 2,
      borderRadius: t.radius.xl + 4,
      backgroundColor: t.colors.surface,
      elevation: 6,
      shadowColor: t.colors.shadow,
      shadowOpacity: 0.16,
      shadowRadius: 15,
      shadowOffset: { width: 0, height: 10 },
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    photoRing: {
      width: PHOTO_SIZE,
      height: PHOTO_SIZE,
      borderRadius: PHOTO_SIZE / 2,
      borderWidth: 2,
      borderStyle: 'dashed',
      borderColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{ rotate: '-5deg' }],
    },
    photo: { width: PHOTO_SIZE - 10, height: PHOTO_SIZE - 10, borderRadius: (PHOTO_SIZE - 10) / 2 },
    details: { flex: 1, minWidth: 0, gap: 2 },
    name: { fontSize: 17, lineHeight: 22 },
    rating: {
      height: 30,
      paddingHorizontal: t.spacing.sm + 2,
      borderRadius: 15,
      justifyContent: 'center',
      backgroundColor: t.colors.inverseSurface,
    },
    actions: { flexDirection: 'row', gap: t.spacing.sm },
    fill: { flex: 1 },
  }) as const;
