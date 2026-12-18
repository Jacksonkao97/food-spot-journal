import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import { useLatestSpotPhoto } from '@/features/entries/hooks/useEntries';
import { photoUri } from '@/features/photos/photoStorage';
import type { SpotSummary } from '@/features/spots/spot.schema';
import { formatVisitCount } from '@/features/spots/spotFormat';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Badge, Icon, Text } from '@/ui';

import type { SpotBadge } from '../exploreFilters';

export type SpotGridCardProps = {
  spot: SpotSummary;
  badge: SpotBadge | null;
  onPress: () => void;
};

const PHOTO_HEIGHT = 112;

/** Breeze "card-action": photo with a corner badge, name, address and figures. */
export function SpotGridCard({ spot, badge, onPress }: SpotGridCardProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data: photo } = useLatestSpotPhoto(spot.id);
  const rating = spot.averageRating === null ? null : spot.averageRating.toFixed(1);
  const figures = [formatVisitCount(spot.visitCount), rating && `${rating}★`]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      role="button"
      aria-label={`${spot.name}, ${figures}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.photoBox}>
        {photo ? (
          <Image
            source={{ uri: photoUri(photo.localPath) }}
            style={styles.photo}
            contentFit="cover"
            accessibilityLabel={spot.name}
          />
        ) : (
          <Icon name="restaurant" size={32} color={theme.colors.textMuted} />
        )}
        {badge ? (
          <View style={styles.badge}>
            <Badge label={badge.label} color={badge.color} />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <View style={styles.titleBlock}>
          <Text variant="heading" numberOfLines={1}>
            {spot.name}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={2}>
            {spot.address ?? 'No address yet'}
          </Text>
        </View>
        <Text variant="labelSmall" color="textMuted" tabular numberOfLines={1}>
          {formatVisitCount(spot.visitCount)}
        </Text>
        <View style={styles.footer}>
          <Text variant="labelSmall" tabular numberOfLines={1} style={styles.figures}>
            {rating ? `${rating}★` : 'No ratings'}
          </Text>
          <Text variant="labelSmall" color="primary">
            View Spot
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  ({
    card: {
      flex: 1,
      // A lone card in the last row keeps its column width.
      maxWidth: '50%',
      borderRadius: t.radius.xl,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      overflow: 'hidden',
    },
    pressed: { opacity: 0.85 },
    photoBox: {
      height: PHOTO_HEIGHT,
      backgroundColor: t.colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    photo: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
    badge: { position: 'absolute', top: t.spacing.sm, left: t.spacing.sm },
    body: { flex: 1, padding: t.spacing.md, gap: t.spacing.sm, justifyContent: 'space-between' },
    titleBlock: { gap: t.spacing.xs },
    footer: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    figures: { flex: 1 },
  }) as const;
