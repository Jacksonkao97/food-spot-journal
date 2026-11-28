import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';

import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { useEntries } from '@/features/entries/hooks/useEntries';
import { groupByDay } from '@/lib/timeline';
import { useThemedStyles, type Theme } from '@/theme';
import { EmptyState, Screen, Text } from '@/ui';

import { EntryCard } from '@/features/entries/components/EntryCard';

/**
 * The Journal tab: every meal, newest first, in one section per day.
 * `SectionList` only renders the rows near the screen, so a long journal stays fast.
 */
export function JournalScreen() {
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const { data: entries, isError } = useEntries();

  // "Today" and "Yesterday" are relative, so refresh them whenever the tab comes back into view.
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));
  const days = useMemo(() => groupByDay(entries ?? [], now), [entries, now]);

  const renderItem = useCallback(
    ({ item }: { item: EntryWithDetails }) => (
      <EntryCard
        entry={item}
        onPress={() => router.push({ pathname: '/entry/[id]', params: { id: item.id } })}
      />
    ),
    [router],
  );

  if (isError) {
    return (
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Couldn't load your journal"
          message="Something went wrong reading your meals. Try closing and reopening the app."
        />
      </Screen>
    );
  }

  // Reading the local database takes a moment at most, so there's no spinner.
  if (!entries) return <Screen padded={false}>{null}</Screen>;

  if (entries.length === 0) {
    return (
      <Screen>
        <EmptyState
          icon="menu-book"
          title="No meals yet"
          message="Tap the camera button below to log your first meal. It will show up here."
        />
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <SectionList
        aria-label="Your meals"
        sections={days}
        keyExtractor={(entry) => entry.id}
        renderItem={renderItem}
        renderSectionHeader={({ section }) => (
          <Text variant="label" color="textMuted" role="heading" style={styles.dayHeading}>
            {section.title}
          </Text>
        )}
        ItemSeparatorComponent={Separator}
        stickySectionHeadersEnabled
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
    content: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.xl },
    // Sticky headings sit over the cards while scrolling, so they need the screen background.
    dayHeading: {
      backgroundColor: t.colors.background,
      paddingTop: t.spacing.lg,
      paddingBottom: t.spacing.sm,
    },
    separator: { height: t.spacing.sm },
  }) as const;
