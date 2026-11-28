import { View } from 'react-native';

import { useLatestSpotPhoto } from '@/features/entries/hooks/useEntries';
import { PhotoThumbnail } from '@/features/photos/components/PhotoThumbnail';
import type { SpotSummary } from '@/features/spots/spot.schema';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Card, Icon, IconButton, RatingStars, Text } from '@/ui';

export type SpotPreviewCardProps = {
  spot: SpotSummary;
  /** Opens the spot's detail screen. */
  onOpen: () => void;
  onClose: () => void;
};

const PHOTO_SIZE = 72;

export function formatVisitCount(count: number): string {
  return count === 1 ? '1 visit' : `${count} visits`;
}

/** The card that slides up when a spot marker is tapped. Tapping it opens the spot. */
export function SpotPreviewCard({ spot, onOpen, onClose }: SpotPreviewCardProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data: photo } = useLatestSpotPhoto(spot.id);

  return (
    <View>
      <Card onPress={onOpen} aria-label={`Open ${spot.name}`} style={styles.card}>
        <View style={styles.row}>
          <PhotoThumbnail
            localPath={photo?.localPath ?? null}
            size={PHOTO_SIZE}
            aria-label={`Latest meal at ${spot.name}`}
          />
          <View style={styles.details}>
            <Text variant="heading" numberOfLines={1} role="heading">
              {spot.name}
            </Text>
            <Text color="textMuted">{formatVisitCount(spot.visitCount)}</Text>
            {spot.averageRating === null ? (
              <Text color="textMuted">No ratings yet</Text>
            ) : (
              <RatingStars value={spot.averageRating} size={18} />
            )}
          </View>
          <Icon name="chevron-right" size={24} color={theme.colors.textMuted} />
        </View>
      </Card>
      <IconButton icon="close" aria-label="Close preview" onPress={onClose} style={styles.close} />
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    card: {
      padding: t.spacing.md,
      // Leave room for the close button in the top-right corner.
      paddingRight: t.minTouchTarget,
      elevation: 4,
      shadowColor: t.colors.shadow,
      shadowOpacity: 0.15,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
    },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    details: { flex: 1, gap: t.spacing.xs / 2 },
    close: { position: 'absolute', top: 0, right: 0 },
  }) as const;
