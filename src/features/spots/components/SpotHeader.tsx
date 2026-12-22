import { Image } from 'expo-image';
import { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';

import { dishLabel } from '@/features/entries/entryFormat';
import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { StaticMap } from '@/features/map/components/StaticMap';
import { photoUri } from '@/features/photos/photoStorage';
import { distanceM, formatDistance, type Coordinates } from '@/lib/geo';
import { useThemedStyles, type ColorToken, type Theme } from '@/theme';
import { Text } from '@/ui';

import type { SpotSummary } from '../spot.schema';
import { formatSinceLastVisit, formatVisitCount, visitTier } from '../spotFormat';

export type SpotHeaderProps = {
  spot: SpotSummary;
  /** The spot's visits, newest first. */
  visits: EntryWithDetails[];
  /** Where the phone is, for the distance; `null` hides it. */
  here: Coordinates | null;
};

export const SPOT_HERO_HEIGHT = 280;
/** How far the page's rounded sheet rises over the hero photo. */
const SHEET_OVERLAP = 28;

/**
 * The top of a spot's page: its meal photos to swipe through (or its map when there are none),
 * then its name, address and distance, and three stat cards: average rating, days since the
 * last visit and the visit count.
 */
export function SpotHeader({ spot, visits, here }: SpotHeaderProps) {
  const styles = useThemedStyles(makeStyles);
  const photos = visits.filter((visit) => visit.photo);
  const where = [spot.address, here ? formatDistance(distanceM(here, spot)) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <View>
      {photos.length > 0 ? (
        <PhotoPager spot={spot} photos={photos} />
      ) : (
        <StaticMap coordinates={spot} height={SPOT_HERO_HEIGHT} />
      )}

      <View style={styles.sheet}>
        <View style={styles.titleBlock}>
          <Text variant="title" role="heading">
            {spot.name}
          </Text>
          {where ? <Text color="textMuted">{where}</Text> : null}
        </View>

        <View style={styles.stats}>
          <StatCard
            value={spot.averageRating === null ? '–' : `★ ${spot.averageRating.toFixed(1)}`}
            label="avg rating"
            aria-label={
              spot.averageRating === null
                ? 'No ratings yet'
                : `Rated ${Math.round(spot.averageRating * 10) / 10} out of 5 on average`
            }
            tone="inverse"
          />
          <StatCard
            value={spot.lastVisitedAt ? formatSinceLastVisit(spot.lastVisitedAt) : '–'}
            label="since last visit"
            aria-label={
              spot.lastVisitedAt
                ? `Last visit: ${formatSinceLastVisit(spot.lastVisitedAt)}`
                : 'Not visited yet'
            }
            tone="plain"
          />
          <StatCard
            value={String(spot.visitCount)}
            unit={spot.visitCount === 1 ? 'visit' : 'visits'}
            label={visitTier(spot.visitCount)}
            aria-label={`${formatVisitCount(spot.visitCount)}, ${visitTier(spot.visitCount)}`}
            tone="accent"
          />
        </View>

        <View style={styles.sectionRow}>
          <Text variant="section" role="heading">
            Your visits
          </Text>
          <Text variant="caption" color="textMuted">
            Newest first
          </Text>
        </View>
      </View>
    </View>
  );
}

function PhotoPager({ spot, photos }: { spot: SpotSummary; photos: EntryWithDetails[] }) {
  const styles = useThemedStyles(makeStyles);
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);

  return (
    <View style={styles.hero}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {photos.map((visit) => (
          <Image
            key={visit.id}
            source={{ uri: photoUri(visit.photo!.localPath) }}
            style={{ width, height: SPOT_HERO_HEIGHT }}
            contentFit="cover"
            accessibilityLabel={`${dishLabel(visit.dishName)} at ${spot.name}`}
          />
        ))}
      </ScrollView>
      {photos.length > 1 ? (
        <View style={styles.photoCount} pointerEvents="none">
          <Text variant="labelSmall" color="onCamera">
            {page + 1} / {photos.length} photos
          </Text>
        </View>
      ) : null}
    </View>
  );
}

type Tone = 'inverse' | 'plain' | 'accent';

const toneColors: Record<Tone, { value: ColorToken; label: ColorToken }> = {
  inverse: { value: 'onInverseSurface', label: 'onInverseSurface' },
  plain: { value: 'text', label: 'textMuted' },
  accent: { value: 'secondary', label: 'onAccentSoft' },
};

function StatCard({
  value,
  unit,
  label,
  tone,
  'aria-label': ariaLabel,
}: {
  value: string;
  /** Small text after the value ("visits"). */
  unit?: string;
  label: string;
  tone: Tone;
  'aria-label': string;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.stat, styles[tone]]} accessible aria-label={ariaLabel}>
      <Text
        variant="headline"
        color={toneColors[tone].value}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
        {unit ? (
          <Text variant="labelMedium" color={toneColors[tone].value}>
            {` ${unit}`}
          </Text>
        ) : null}
      </Text>
      <Text variant="labelSmall" color={toneColors[tone].label} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    hero: { height: SPOT_HERO_HEIGHT },
    photoCount: {
      position: 'absolute',
      left: t.spacing.lg,
      bottom: SHEET_OVERLAP + t.spacing.md,
      paddingHorizontal: t.spacing.sm + 2,
      paddingVertical: 5,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.photoScrim,
    },
    sheet: {
      marginTop: -SHEET_OVERLAP,
      paddingTop: t.spacing.lg + t.spacing.xs,
      paddingHorizontal: t.spacing.lg,
      gap: t.spacing.md + 2,
      borderTopLeftRadius: t.radius.xxl,
      borderTopRightRadius: t.radius.xxl,
      backgroundColor: t.colors.background,
    },
    titleBlock: { gap: t.spacing.xs },
    stats: { flexDirection: 'row', gap: t.spacing.sm },
    stat: {
      flex: 1,
      minWidth: 0,
      gap: 2,
      paddingVertical: t.spacing.sm + 2,
      paddingHorizontal: t.spacing.md,
      borderRadius: t.radius.lg,
    },
    inverse: { backgroundColor: t.colors.inverseSurface },
    plain: {
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    accent: { backgroundColor: t.colors.accentSoft },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginTop: t.spacing.xs,
    },
  }) as const;
