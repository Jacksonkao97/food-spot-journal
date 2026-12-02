import { View } from 'react-native';

import { StaticMap } from '@/features/map/components/StaticMap';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Card, Icon, RatingStars, Text } from '@/ui';

import type { SpotSummary } from '../spot.schema';
import { formatAverageRating, formatVisitCount } from '../spotFormat';

export type SpotHeaderProps = {
  spot: SpotSummary;
  /** Opens the capture flow with this spot picked. */
  onAddVisit: () => void;
};

/** The top of a spot's page: map, name, address, figures and "Add another visit". */
export function SpotHeader({ spot, onAddVisit }: SpotHeaderProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.root}>
      <Card padded={false}>
        <StaticMap coordinates={spot} height={160} />
        <View style={styles.body}>
          <Text variant="title" role="heading">
            {spot.name}
          </Text>
          {spot.address ? (
            <View style={styles.row}>
              <Icon name="place" size={20} color={theme.colors.textMuted} />
              <Text color="textMuted" style={styles.fill}>
                {spot.address}
              </Text>
            </View>
          ) : null}
          <View style={styles.row}>
            <Text variant="label">{formatVisitCount(spot.visitCount)}</Text>
            <Text color="textMuted" aria-hidden importantForAccessibility="no">
              ·
            </Text>
            {spot.averageRating === null ? (
              <Text color="textMuted">No ratings yet</Text>
            ) : (
              <>
                <RatingStars value={spot.averageRating} size={18} />
                <Text color="textMuted">{formatAverageRating(spot.averageRating)}</Text>
              </>
            )}
          </View>
        </View>
      </Card>
      <Button label="Add another visit" icon="add-a-photo" fullWidth onPress={onAddVisit} />
      <Text variant="heading" role="heading">
        Visits
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { gap: t.spacing.lg },
    body: { padding: t.spacing.lg, gap: t.spacing.sm },
    row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: t.spacing.sm },
    fill: { flex: 1 },
  }) as const;
