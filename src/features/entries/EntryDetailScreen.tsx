import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { photoUri } from '@/features/photos/photoStorage';
import { formatVisitDateTime } from '@/lib/timeline';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Card, EmptyState, Icon, RatingStars, Screen, Text } from '@/ui';

import type { EntryPhoto, EntryWithDetails } from './entry.schema';
import { useEntry } from './hooks/useEntries';

/** One meal: the whole photo, dish, rating, when it was, notes and a link to its spot. */
export function EntryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: entry, isError } = useEntry(id);

  if (isError) {
    return (
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Couldn't load this meal"
          message="Something went wrong reading your meals. Try closing and reopening the app."
        />
      </Screen>
    );
  }

  // Reading the local database takes a moment at most, so there's no spinner.
  if (entry === undefined) return <Screen padded={false}>{null}</Screen>;

  if (entry === null) {
    return (
      <Screen>
        <EmptyState icon="restaurant" title="Meal not found" message="It may have been deleted." />
      </Screen>
    );
  }

  return <EntryDetails entry={entry} />;
}

function EntryDetails({ entry }: { entry: EntryWithDetails }) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const openSpot = () => router.push({ pathname: '/spot/[id]', params: { id: entry.spot.id } });

  return (
    <Screen scroll padded={false} contentStyle={styles.content}>
      <MealPhoto photo={entry.photo} dishName={entry.dishName} />
      <View style={styles.body}>
        <View style={styles.headline}>
          <Text variant="title" role="heading">
            {entry.dishName}
          </Text>
          <RatingStars value={entry.rating} size={24} />
          <Text color="textMuted">{formatVisitDateTime(entry.visitedAt)}</Text>
        </View>

        <Card onPress={openSpot} aria-label={`Open ${entry.spot.name}`} style={styles.spotCard}>
          <View style={styles.row}>
            <Icon name="storefront" color={theme.colors.primary} />
            <Text variant="label" numberOfLines={1} style={styles.fill}>
              {entry.spot.name}
            </Text>
            <Icon name="chevron-right" color={theme.colors.textMuted} />
          </View>
        </Card>

        {entry.notes ? (
          <View style={styles.notes}>
            <Text variant="heading" role="heading">
              Notes
            </Text>
            <Text selectable>{entry.notes}</Text>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

/** The whole photo, full width at its own aspect ratio, or a plate icon when there is none. */
function MealPhoto({ photo, dishName }: { photo: EntryPhoto | null; dishName: string }) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  if (!photo) {
    return (
      <View style={[styles.photo, styles.placeholder]}>
        <Icon name="restaurant" size={64} color={theme.colors.textMuted} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: photoUri(photo.localPath) }}
      style={[styles.photo, { aspectRatio: photo.width / photo.height }]}
      contentFit="cover"
      accessibilityLabel={`Photo of ${dishName}`}
    />
  );
}

const makeStyles = (t: Theme) =>
  ({
    content: { gap: 0, paddingBottom: t.spacing.xl },
    photo: { width: '100%', backgroundColor: t.colors.surfaceMuted },
    placeholder: { aspectRatio: 4 / 3, alignItems: 'center', justifyContent: 'center' },
    body: { padding: t.spacing.lg, gap: t.spacing.xl },
    headline: { gap: t.spacing.sm },
    spotCard: { padding: t.spacing.md },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    fill: { flex: 1 },
    notes: { gap: t.spacing.sm },
  }) as const;
