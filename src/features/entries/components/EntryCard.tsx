import { View } from 'react-native';

import { PhotoThumbnail } from '@/features/photos/components/PhotoThumbnail';
import { formatVisitDate, formatVisitTime } from '@/lib/timeline';
import { useThemedStyles, type Theme } from '@/theme';
import { Card, Text } from '@/ui';

import type { EntryWithDetails } from '../entry.schema';
import { dishLabel } from '../entryFormat';

export type EntryCardProps = {
  entry: EntryWithDetails;
  /** Opens the entry's detail screen. */
  onPress: () => void;
  /**
   * `timeline` (default): under a day heading, so it names the spot and shows the time.
   * `spot`: on the spot's own screen, so it shows the date and the notes instead of the spot.
   */
  variant?: 'timeline' | 'spot';
  /** A coral badge under the rating, such as "New spot" or "Visit ×3". */
  badge?: string;
};

const PHOTO_SIZE = 56;

/** One meal in a list: photo, dish, rating and time, with the spot or the date. */
export function EntryCard({ entry, onPress, variant = 'timeline', badge }: EntryCardProps) {
  const styles = useThemedStyles(makeStyles);
  const dish = dishLabel(entry.dishName);
  const time = formatVisitTime(entry.visitedAt);
  const onSpot = variant === 'spot';
  const context = onSpot ? formatVisitDate(entry.visitedAt) : entry.spot.name;
  const label = onSpot
    ? `${dish}, rated ${entry.rating} out of 5, ${context}, ${time}`
    : `${dish} at ${context}, rated ${entry.rating} out of 5, ${time}`;

  return (
    <Card onPress={onPress} aria-label={label} style={styles.card}>
      <View style={styles.row}>
        <PhotoThumbnail
          localPath={entry.photo?.localPath ?? null}
          size={PHOTO_SIZE}
          aria-label={dish}
        />
        <View style={styles.details}>
          <View style={styles.titleRow}>
            <Text variant="heading" numberOfLines={1} style={styles.dish}>
              {dish}
            </Text>
            <Text variant="labelMedium" tabular>
              ★ {entry.rating}
            </Text>
          </View>
          {onSpot ? (
            <Text variant="labelSmall" color="primary">
              {context} · {time}
            </Text>
          ) : (
            <View style={styles.titleRow}>
              <Text variant="caption" color="textMuted" numberOfLines={1} style={styles.dish}>
                {context} · {time}
              </Text>
              {badge ? (
                <View style={styles.badge}>
                  <Text variant="labelSmall" color="onAccent">
                    {badge}
                  </Text>
                </View>
              ) : null}
            </View>
          )}
          {onSpot && entry.notes ? (
            <Text variant="caption" numberOfLines={2}>
              {entry.notes}
            </Text>
          ) : null}
        </View>
      </View>
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  ({
    card: { padding: t.spacing.md - 2, borderRadius: t.radius.xl - 2 },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
    details: { flex: 1, gap: 2 },
    titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    dish: { flex: 1 },
    badge: {
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.accent,
    },
  }) as const;
