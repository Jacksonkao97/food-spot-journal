import { View } from 'react-native';

import { PhotoThumbnail } from '@/features/photos/components/PhotoThumbnail';
import { formatVisitDate, formatVisitTime } from '@/lib/timeline';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Card, Icon, RatingStars, Text } from '@/ui';

import type { EntryWithDetails } from '../entry.schema';

export type EntryCardProps = {
  entry: EntryWithDetails;
  /** Opens the entry's detail screen. */
  onPress: () => void;
  /**
   * `timeline` (default): under a day heading, so it names the spot and shows the time.
   * `spot`: on the spot's own screen, so it shows the date instead of the spot.
   */
  variant?: 'timeline' | 'spot';
};

const PHOTO_SIZE = 72;

/** One meal in a list: photo, dish, rating and time, with the spot or the date. */
export function EntryCard({ entry, onPress, variant = 'timeline' }: EntryCardProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const time = formatVisitTime(entry.visitedAt);
  const context = variant === 'spot' ? formatVisitDate(entry.visitedAt) : entry.spot.name;
  const label =
    variant === 'spot'
      ? `${entry.dishName}, rated ${entry.rating} out of 5, ${context}, ${time}`
      : `${entry.dishName} at ${context}, rated ${entry.rating} out of 5, ${time}`;

  return (
    <Card onPress={onPress} aria-label={label} style={styles.card}>
      <View style={styles.row}>
        <PhotoThumbnail
          localPath={entry.photo?.localPath ?? null}
          size={PHOTO_SIZE}
          aria-label={entry.dishName}
        />
        <View style={styles.details}>
          <Text variant="heading" numberOfLines={1}>
            {entry.dishName}
          </Text>
          <Text color="textMuted" numberOfLines={1}>
            {context}
          </Text>
          <View style={styles.meta}>
            <RatingStars value={entry.rating} size={16} />
            <Text variant="caption" color="textMuted">
              {time}
            </Text>
          </View>
        </View>
        <Icon name="chevron-right" size={24} color={theme.colors.textMuted} />
      </View>
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  ({
    card: { padding: t.spacing.md },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    details: { flex: 1, gap: t.spacing.xs / 2 },
    meta: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  }) as const;
