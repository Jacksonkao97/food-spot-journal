import { Image } from 'expo-image';
import { Share, View } from 'react-native';

import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { StaticMap } from '@/features/map/components/StaticMap';
import { photoUri } from '@/features/photos/photoStorage';
import { formatVisitDate } from '@/lib/timeline';
import { useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';
import { Button, Card, IconButton, Text, showComingSoon } from '@/ui';

import type { SpotSummary } from '../spot.schema';
import { formatVisitCount } from '../spotFormat';
import { spotHighlights } from '../spotHighlights';

export type SpotHeaderProps = {
  spot: SpotSummary;
  /** The spot's visits, newest first. */
  visits: EntryWithDetails[];
  /** Opens the capture flow with this spot picked. */
  onAddVisit: () => void;
};

const HERO_HEIGHT = 224;

/**
 * The top of a spot's page, after Breeze "Spot Details": hero photo, name and address,
 * three figures, a visit summary, the latest tasting notes and "Add Another Visit".
 */
export function SpotHeader({ spot, visits, onAddVisit }: SpotHeaderProps) {
  const styles = useThemedStyles(makeStyles);
  const highlights = spotHighlights(visits);
  const share = () =>
    void Share.share({
      message: spot.address ? `${spot.name}, ${spot.address}` : spot.name,
    }).catch(() => undefined);

  return (
    <View style={styles.root}>
      <View style={styles.hero}>
        {highlights.heroPhotoPath ? (
          <Image
            source={{ uri: photoUri(highlights.heroPhotoPath) }}
            style={styles.heroImage}
            contentFit="cover"
            accessibilityLabel={`Latest meal at ${spot.name}`}
          />
        ) : (
          <StaticMap coordinates={spot} height={HERO_HEIGHT} />
        )}
        <View style={styles.heroActions}>
          <IconButton
            icon="favorite-border"
            aria-label="Favourite spot"
            variant="outlined"
            color="danger"
            onPress={() => showComingSoon('Favourites')}
          />
          <IconButton icon="share" aria-label="Share spot" variant="outlined" onPress={share} />
        </View>
      </View>

      <View style={styles.titleRow}>
        <View style={styles.fill}>
          <Text variant="display" role="heading">
            {spot.name}
          </Text>
          {spot.address ? <Text color="textMuted">{spot.address}</Text> : null}
        </View>
        <IconButton
          icon="bookmark-border"
          aria-label="Save spot"
          variant="outlined"
          onPress={() => showComingSoon('Saved spots')}
        />
      </View>

      <View style={styles.figures}>
        <Figure
          value={String(spot.visitCount)}
          label="Visits"
          aria-label={formatVisitCount(spot.visitCount)}
          color="primary"
        />
        <Figure
          value={String(highlights.photoCount)}
          label="Photos"
          aria-label={highlights.photoCount === 1 ? '1 photo' : `${highlights.photoCount} photos`}
        />
        <Figure
          value={spot.averageRating === null ? '–' : spot.averageRating.toFixed(1)}
          label="Rating"
          aria-label={
            spot.averageRating === null
              ? 'No ratings yet'
              : `Rated ${Math.round(spot.averageRating * 10) / 10} out of 5`
          }
          color="secondary"
        />
      </View>

      <Text variant="headline" role="heading">
        Visit Summary
      </Text>
      <Card padded={false}>
        <SummaryRow label="Price Tier" value="Coming soon" muted />
        <SummaryRow
          label="Last Visited"
          value={spot.lastVisitedAt ? formatVisitDate(spot.lastVisitedAt) : 'Not yet'}
        />
        <SummaryRow label="Favorite Dish" value={highlights.favoriteDish ?? 'None yet'} last />
      </Card>

      {highlights.latestNotes ? (
        <>
          <Text variant="headline" role="heading">
            Personal Tasting Notes
          </Text>
          <Card>
            <Text variant="labelMedium" color="textMuted">
              {highlights.latestNotes.dishName}
            </Text>
            <Text>{highlights.latestNotes.notes}</Text>
          </Card>
        </>
      ) : null}

      {highlights.heroPhotoPath ? (
        <Card padded={false}>
          <StaticMap coordinates={spot} height={140} />
        </Card>
      ) : null}

      <Button label="Add Another Visit" icon="add" fullWidth onPress={onAddVisit} />
      <Text variant="headline" role="heading">
        Visits
      </Text>
    </View>
  );
}

function Figure({
  value,
  label,
  color = 'text',
  'aria-label': ariaLabel,
}: {
  value: string;
  label: string;
  color?: ColorToken;
  'aria-label': string;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.figure} accessible aria-label={ariaLabel}>
      <Text variant="headline" color={color} tabular>
        {value}
      </Text>
      <Text variant="labelSmall" color="textMuted">
        {label}
      </Text>
    </View>
  );
}

function SummaryRow({
  label,
  value,
  muted = false,
  last = false,
}: {
  label: string;
  value: string;
  muted?: boolean;
  last?: boolean;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      accessible
      aria-label={`${label}: ${value}`}
      style={[
        styles.summaryRow,
        !last && { borderBottomColor: theme.colors.border, borderBottomWidth: 1 },
      ]}
    >
      <Text color="textMuted">{label}</Text>
      <Text variant="label" color={muted ? 'textMuted' : 'text'} align="right" style={styles.fill}>
        {value}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { gap: t.spacing.lg },
    hero: {
      height: HERO_HEIGHT,
      borderRadius: t.radius.xl,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    heroImage: { width: '100%', height: '100%' },
    heroActions: {
      position: 'absolute',
      top: t.spacing.md,
      right: t.spacing.md,
      flexDirection: 'row',
      gap: t.spacing.sm,
    },
    titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
    fill: { flex: 1, gap: t.spacing.xs },
    figures: { flexDirection: 'row', gap: 10 },
    figure: {
      flex: 1,
      alignItems: 'center',
      gap: 2,
      padding: t.spacing.md,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: t.spacing.lg,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.md,
    },
  }) as const;
