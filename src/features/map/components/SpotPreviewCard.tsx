import { View } from 'react-native';

import { useLatestSpotPhoto } from '@/features/entries/hooks/useEntries';
import { PhotoThumbnail } from '@/features/photos/components/PhotoThumbnail';
import type { SpotSummary } from '@/features/spots/spot.schema';
import { formatVisitCount } from '@/features/spots/spotFormat';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Card, Icon, IconButton, Text } from '@/ui';

export type SpotPreviewCardProps = {
  spot: SpotSummary;
  /** Opens the spot's detail screen. */
  onOpen: () => void;
  onClose: () => void;
};

const PHOTO_SIZE = 64;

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
            <View style={styles.figures}>
              <Text variant="labelSmall" color="textMuted" tabular>
                {formatVisitCount(spot.visitCount)}
              </Text>
              {spot.averageRating === null ? (
                <>
                  <Text variant="labelSmall" color="textMuted" aria-hidden>
                    ·
                  </Text>
                  <Text variant="labelSmall" color="textMuted">
                    No ratings yet
                  </Text>
                </>
              ) : (
                <View
                  accessible
                  role="img"
                  aria-label={`Rated ${spot.averageRating.toFixed(1)} out of 5`}
                  style={styles.rating}
                >
                  <Text variant="labelSmall" color="textMuted" tabular>
                    · {spot.averageRating.toFixed(1)}
                  </Text>
                  <Icon name="star" size={14} color={theme.colors.star} />
                </View>
              )}
            </View>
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
    details: { flex: 1, gap: t.spacing.xs },
    figures: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
    rating: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    close: { position: 'absolute', top: 0, right: 0 },
  }) as const;
