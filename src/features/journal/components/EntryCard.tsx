import { View } from 'react-native';

import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { PhotoThumbnail } from '@/features/photos/components/PhotoThumbnail';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Card, Icon, RatingStars, Text } from '@/ui';

export type EntryCardProps = {
  entry: EntryWithDetails;
  /** Opens the entry's detail screen. */
  onPress: () => void;
};

const PHOTO_SIZE = 72;

/** "7:42 pm", in the phone's locale. The day is in the section heading above. */
export function formatVisitTime(date: Date, locale?: string): string {
  return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
}

/** One meal in the Journal timeline: photo, dish, spot, rating and time. */
export function EntryCard({ entry, onPress }: EntryCardProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const time = formatVisitTime(entry.visitedAt);

  return (
    <Card
      onPress={onPress}
      aria-label={`${entry.dishName} at ${entry.spot.name}, rated ${entry.rating} out of 5, ${time}`}
      style={styles.card}
    >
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
            {entry.spot.name}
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
