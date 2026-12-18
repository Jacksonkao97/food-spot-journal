import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';

import { ADD_VISIT_CLEARANCE } from '@/features/navigation/TabBar';
import { useSpots } from '@/features/spots/hooks/useSpots';
import { useThemedStyles, type Theme } from '@/theme';
import { Button, Chip, EmptyState, Screen, showComingSoon } from '@/ui';

import { SearchBar } from './components/SearchBar';
import { SpotGridCard } from './components/SpotGridCard';
import { CATEGORY_PLACEHOLDERS, searchSpots, spotBadge } from './exploreFilters';

/**
 * The Explore tab: every spot as a photo card in a two-column grid, with a search bar.
 * Search filters by name and address; the cuisine chips are placeholders until spots have categories.
 */
export function ExploreScreen() {
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const { data: spots, isError } = useSpots();
  const [query, setQuery] = useState('');
  const [now] = useState(() => new Date());
  const results = useMemo(() => searchSpots(spots ?? [], query), [spots, query]);

  if (isError) {
    return (
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Couldn't load your spots"
          message="Something went wrong reading your spots. Try closing and reopening the app."
        />
      </Screen>
    );
  }

  if (!spots) return <Screen padded={false}>{null}</Screen>;

  if (spots.length === 0) {
    return (
      <Screen>
        <EmptyState
          icon="explore"
          title="Nothing to Explore Yet"
          message="Every spot you log shows up here as a card you can browse and search."
          action={
            <Button label="Log First Visit" icon="add" onPress={() => router.push('/capture')} />
          }
        />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <FlatList
        aria-label="Your spots"
        data={results}
        keyExtractor={(spot) => spot.id}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.header}>
            <SearchBar value={query} onChangeText={setQuery} placeholder="Search your spots" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
              style={styles.chipScroller}
            >
              <Chip label="All Spots" selected />
              {CATEGORY_PLACEHOLDERS.map((category) => (
                <Chip
                  key={category}
                  label={category}
                  onPress={() => showComingSoon('Filtering by cuisine')}
                />
              ))}
            </ScrollView>
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="search-off"
            title="No Matches"
            message={`No spot's name or address contains “${query.trim()}”.`}
          />
        }
        renderItem={({ item }) => (
          <SpotGridCard
            spot={item}
            badge={spotBadge(item, now)}
            onPress={() => router.push({ pathname: '/spot/[id]', params: { id: item.id } })}
          />
        )}
      />
    </Screen>
  );
}

const makeStyles = (t: Theme) =>
  ({
    content: {
      paddingHorizontal: t.spacing.lg,
      paddingBottom: ADD_VISIT_CLEARANCE + t.spacing.lg,
      gap: t.spacing.md,
      flexGrow: 1,
    },
    header: { gap: t.spacing.lg, paddingTop: t.spacing.lg, paddingBottom: t.spacing.xs },
    chipScroller: { marginHorizontal: -t.spacing.lg },
    chips: { gap: t.spacing.sm, paddingHorizontal: t.spacing.lg },
    column: { gap: t.spacing.md },
  }) as const;
