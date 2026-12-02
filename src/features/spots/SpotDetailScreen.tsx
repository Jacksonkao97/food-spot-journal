import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, View } from 'react-native';

import { EntryCard } from '@/features/entries/components/EntryCard';
import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { useSpotEntries } from '@/features/entries/hooks/useEntries';
import { useThemedStyles, type Theme } from '@/theme';
import { EmptyState, Screen, Text } from '@/ui';

import { SpotHeader } from './components/SpotHeader';
import { useSpot } from './hooks/useSpots';

/**
 * A spot's page: a small map, its address, visit count and average rating, a
 * button to log another visit there, and every meal you've had there, newest first.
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
      <FlatList
        data={visits.data}
        keyExtractor={(entry) => entry.id}
        renderItem={renderItem}
        ListHeaderComponent={
          <SpotHeader
            spot={spot.data}
            onAddVisit={() => router.push({ pathname: '/capture', params: { spotId } })}
          />
        }
        ListHeaderComponentStyle={styles.header}
        ListEmptyComponent={
          <Text color="textMuted">No visits here yet. Add one with the button above.</Text>
        }
        ItemSeparatorComponent={Separator}
        contentContainerStyle={styles.content}
      />
    </Screen>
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
    separator: { height: t.spacing.sm },
  }) as const;
