import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';

import { photoUri } from '@/features/photos/photoStorage';
import { formatVisitDateTime } from '@/lib/timeline';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import {
  Card,
  confirmDestructive,
  EmptyState,
  HeaderActions,
  Icon,
  IconButton,
  RatingStars,
  Screen,
  showSnackbar,
  Text,
} from '@/ui';

import type { EntryPhoto, EntryWithDetails } from './entry.schema';
import { dishLabel } from './entryFormat';
import { useDeleteEntry, useEntry } from './hooks/useEntries';

/**
 * One meal: the whole photo, dish, rating, when it was, notes and a link to its
 * spot. The header edits or deletes it; a delete can be undone from the snackbar.
 */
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
  const remove = useDeleteEntry();

  const onDelete = () =>
    confirmDestructive({
      title: 'Delete this meal?',
      message: `${dishLabel(entry.dishName)} at ${entry.spot.name} will be removed from your journal.`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        // Leave first, so the page doesn't flash "Meal not found" on the way out.
        if (router.canGoBack()) router.back();
        else router.replace('/journal');
        remove.mutateAsync(entry.id).then(
          ({ undo }) =>
            showSnackbar({
              message: 'Meal deleted',
              action: {
                label: 'Undo',
                onPress: () =>
                  void undo().catch(() => showSnackbar({ message: "Couldn't bring it back." })),
              },
            }),
          () => showSnackbar({ message: "Couldn't delete this meal. Please try again." }),
        );
      },
    });

  return (
    <Screen scroll padded={false} contentStyle={styles.content}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderActions>
              <IconButton
                icon="edit"
                aria-label="Edit meal"
                variant="outlined"
                onPress={() =>
                  router.push({ pathname: '/entry/[id]/edit', params: { id: entry.id } })
                }
              />
              <IconButton
                icon="delete-outline"
                aria-label="Delete meal"
                variant="outlined"
                color="danger"
                onPress={onDelete}
              />
            </HeaderActions>
          ),
        }}
      />
      <View style={styles.body}>
        <MealPhoto photo={entry.photo} dishName={dishLabel(entry.dishName)} />
        <View style={styles.headline}>
          <Text variant="display" role="heading">
            {dishLabel(entry.dishName)}
          </Text>
          <View style={styles.ratingRow}>
            <RatingStars value={entry.rating} size={20} />
            <Text variant="label" color="textMuted" tabular aria-hidden>
              {`${entry.rating}/5`}
            </Text>
          </View>
          <Text variant="caption" color="textMuted" tabular>
            {formatVisitDateTime(entry.visitedAt)}
          </Text>
        </View>

        <Card onPress={openSpot} aria-label={`Open ${entry.spot.name}`}>
          <View style={styles.row}>
            <View style={styles.spotBadge}>
              <Icon name="storefront" size={20} color={theme.colors.primary} />
            </View>
            <View style={styles.fill}>
              <Text variant="heading" numberOfLines={1}>
                {entry.spot.name}
              </Text>
              <Text variant="caption" color="textMuted">
                View spot and every visit
              </Text>
            </View>
            <Icon name="chevron-right" color={theme.colors.textMuted} />
          </View>
        </Card>

        {entry.notes ? (
          <View style={styles.notes}>
            <Text variant="headline" role="heading">
              Notes
            </Text>
            <Card>
              <Text selectable>{entry.notes}</Text>
            </Card>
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
    photo: {
      width: '100%',
      borderRadius: t.radius.xl,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceMuted,
    },
    placeholder: { aspectRatio: 4 / 3, alignItems: 'center', justifyContent: 'center' },
    body: { padding: t.spacing.lg, gap: t.spacing.xl },
    headline: { gap: t.spacing.sm },
    ratingRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    spotBadge: {
      width: 40,
      height: 40,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    fill: { flex: 1, gap: 2 },
    notes: { gap: t.spacing.md },
  }) as const;
