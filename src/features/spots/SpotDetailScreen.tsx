import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, View } from 'react-native';

import { EntryCard } from '@/features/entries/components/EntryCard';
import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { useSpotEntries } from '@/features/entries/hooks/useEntries';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import {
  Card,
  confirmDestructive,
  EmptyState,
  HeaderActions,
  Icon,
  IconButton,
  Screen,
  showSnackbar,
  Text,
} from '@/ui';

import { SpotHeader } from './components/SpotHeader';
import { useDeleteSpot, useSpot } from './hooks/useSpots';
import type { SpotSummary } from './spot.schema';
import { formatVisitCount } from './spotFormat';

/**
 * A spot's page: a small map, its address, visit count and average rating, a
 * button to log another visit there, and every meal you've had there, newest first.
 * The header edits the spot or deletes it with its visits (undo from the snackbar).
 */
export function SpotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const spot = useSpot(id);
  const visits = useSpotEntries(id);

  const renderItem = useCallback(
    ({ item }: { item: EntryWithDetails }) => (
      <EntryCard
        entry={item}
        variant="spot"
        onPress={() => router.push({ pathname: '/entry/[id]', params: { id: item.id } })}
      />
    ),
    [router],
  );

  if (spot.isError || visits.isError) {
    return (
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Couldn't load this spot"
          message="Something went wrong reading your meals. Try closing and reopening the app."
        />
      </Screen>
    );
  }

  // Reading the local database takes a moment at most, so there's no spinner.
  if (spot.data === undefined || visits.data === undefined) {
    return <Screen padded={false}>{null}</Screen>;
  }

  if (spot.data === null) {
    return (
      <Screen>
        <EmptyState icon="storefront" title="Spot not found" message="It may have been deleted." />
      </Screen>
    );
  }

  const spotId = spot.data.id;
  return (
    <Screen padded={false}>
      <SpotActions spot={spot.data} />
      <FlatList
        data={visits.data}
        keyExtractor={(entry) => entry.id}
        renderItem={renderItem}
        ListHeaderComponent={
          <SpotHeader
            spot={spot.data}
            visits={visits.data}
            onAddVisit={() => router.push({ pathname: '/capture', params: { spotId } })}
          />
        }
        ListHeaderComponentStyle={styles.header}
        ListEmptyComponent={<NoVisits />}
        ItemSeparatorComponent={Separator}
        contentContainerStyle={styles.content}
      />
    </Screen>
  );
}

function SpotActions({ spot }: { spot: SpotSummary }) {
  const router = useRouter();
  const remove = useDeleteSpot();

  const onDelete = () =>
    confirmDestructive({
      title: `Delete ${spot.name}?`,
      message:
        spot.visitCount === 0
          ? 'It will be removed from your map.'
          : `It will be removed from your map, along with its ${formatVisitCount(spot.visitCount)}.`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        // Leave first, so the page doesn't flash "Spot not found" on the way out.
        if (router.canGoBack()) router.back();
        else router.replace('/');
        remove.mutateAsync(spot.id).then(
          ({ undo }) =>
            showSnackbar({
              message: `${spot.name} deleted`,
              action: {
                label: 'Undo',
                onPress: () =>
                  void undo().catch(() => showSnackbar({ message: "Couldn't bring it back." })),
              },
            }),
          () => showSnackbar({ message: "Couldn't delete this spot. Please try again." }),
        );
      },
    });

  return (
    <Stack.Screen
      options={{
        headerRight: () => (
          <HeaderActions>
            <IconButton
              icon="edit"
              aria-label="Edit spot"
              variant="outlined"
              onPress={() => router.push({ pathname: '/spot/[id]/edit', params: { id: spot.id } })}
            />
            <IconButton
              icon="delete-outline"
              aria-label="Delete spot"
              variant="outlined"
              color="danger"
              onPress={onDelete}
            />
          </HeaderActions>
        ),
      }}
    />
  );
}

/** A spot whose visits were all deleted (or moved to another spot). */
function NoVisits() {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card style={styles.empty}>
      <Icon name="no-meals" size={32} color={theme.colors.textMuted} />
      <Text variant="heading">No visits here yet</Text>
      <Text color="textMuted" align="center">
        Add one with the button above, or delete this spot from the menu at the top.
      </Text>
    </Card>
  );
}

function Separator() {
  const styles = useThemedStyles(makeStyles);
  return <View style={styles.separator} />;
}

const makeStyles = (t: Theme) =>
  ({
    content: { padding: t.spacing.lg, paddingBottom: t.spacing.xl },
    header: { marginBottom: t.spacing.md },
    separator: { height: t.spacing.md },
    empty: { alignItems: 'center', gap: t.spacing.sm, padding: t.spacing.xl },
  }) as const;
