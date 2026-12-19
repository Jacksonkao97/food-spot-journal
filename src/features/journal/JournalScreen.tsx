import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, View } from 'react-native';

import { EntryCard } from '@/features/entries/components/EntryCard';
import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { useEntries } from '@/features/entries/hooks/useEntries';
import { visitLabel, visitNumbers } from '@/features/passport/passportStats';
import { addMonths, isSameMonth, startOfMonth } from '@/lib/calendar';
import { dayKey, formatDayTitle, groupByDay } from '@/lib/timeline';
import { useThemedStyles, type Theme } from '@/theme';
import { Button, EmptyState, Screen, Text } from '@/ui';

import { MonthCalendar } from './components/MonthCalendar';

type Mode = 'month' | 'list';

/**
 * The Journal tab. Month view: a calendar of the days you ate out, with the chosen day's
 * meals below. List view: every meal, newest first, one section per day.
 */
export function JournalScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const styles = useThemedStyles(makeStyles);
  const { data: entries, isError } = useEntries();
  const [mode, setMode] = useState<Mode>('month');

  // "Today" and "Yesterday" are relative, so refresh them whenever the tab comes back into view.
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  const days = useMemo(() => groupByDay(entries ?? [], now), [entries, now]);
  const mealsByDay = useMemo(() => new Map(days.map((day) => [day.key, day.data])), [days]);
  const numbers = useMemo(() => visitNumbers(entries ?? []), [entries]);

  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [picked, setPicked] = useState<string | null>(null);
  // Until a day is tapped, show the newest day with meals in the month, else today.
  const selectedKey =
    picked ?? days.find((day) => isSameMonth(day.data[0]!.visitedAt, month))?.key ?? dayKey(now);

  useLayoutEffect(() => {
    navigation.setOptions({ headerRight: () => <ModeToggle mode={mode} onChange={setMode} /> });
  }, [navigation, mode]);

  const openEntry = useCallback(
    (entry: EntryWithDetails) => router.push({ pathname: '/entry/[id]', params: { id: entry.id } }),
    [router],
  );
  const renderCard = useCallback(
    ({ item }: { item: EntryWithDetails }) => (
      <EntryCard
        entry={item}
        badge={(numbers.get(item.id) ?? 1) === 1 ? visitLabel(1) : undefined}
        onPress={() => openEntry(item)}
      />
    ),
    [numbers, openEntry],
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
          icon="ramen-dining"
          title="No meals yet"
          message="Each meal you log shows up here, day by day."
          action={
            <Button
              label="Add your first meal"
              icon="add"
              onPress={() => router.push('/capture')}
            />
          }
        />
      </Screen>
    );
  }

  if (mode === 'list') {
    return (
      <Screen padded={false}>
        <SectionList
          aria-label="Your meals"
          sections={days}
          keyExtractor={(entry) => entry.id}
          renderItem={renderCard}
          renderSectionHeader={({ section }) => (
            <DayHeader title={section.title} count={section.data.length} />
          )}
          ItemSeparatorComponent={Separator}
          stickySectionHeadersEnabled
          contentContainerStyle={styles.listContent}
        />
      </Screen>
    );
  }

  const selectedMeals = mealsByDay.get(selectedKey) ?? [];
  const selectedDate = selectedMeals[0]?.visitedAt ?? keyToDate(selectedKey);

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.monthContent}>
        <MonthCalendar
          month={month}
          mealsByDay={mealsByDay}
          selectedKey={selectedKey}
          now={now}
          onSelect={setPicked}
          onPrevious={() => {
            setMonth((m) => addMonths(m, -1));
            setPicked(null);
          }}
          onNext={() => {
            setMonth((m) => addMonths(m, 1));
            setPicked(null);
          }}
        />
        <DayHeader title={formatDayTitle(selectedDate, now)} count={selectedMeals.length} />
        {selectedMeals.length === 0 ? (
          <Text variant="body" color="textMuted">
            No meals logged this day.
          </Text>
        ) : (
          selectedMeals.map((entry) => <View key={entry.id}>{renderCard({ item: entry })}</View>)
        )}
      </ScrollView>
    </Screen>
  );
}

function keyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

function DayHeader({ title, count }: { title: string; count: number }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.dayHeader}>
      <Text variant="section" role="heading">
        {title}
      </Text>
      <Text variant="caption" color="textMuted">
        {count === 1 ? '1 meal' : `${count} meals`}
      </Text>
    </View>
  );
}

function ModeToggle({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View role="tablist" style={styles.toggle}>
      {(['month', 'list'] as const).map((option) => {
        const active = option === mode;
        return (
          <Pressable
            key={option}
            role="tab"
            aria-selected={active}
            aria-label={option === 'month' ? 'Month view' : 'List view'}
            onPress={() => onChange(option)}
            style={[styles.toggleOption, active && styles.toggleActive]}
          >
            <Text variant="labelMedium" color={active ? 'onInverseSurface' : 'text'}>
              {option === 'month' ? 'Month' : 'List'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Separator() {
  const styles = useThemedStyles(makeStyles);
  return <View style={styles.separator} />;
}

const makeStyles = (t: Theme) =>
  ({
    monthContent: { padding: t.spacing.lg, paddingTop: 0, gap: t.spacing.md },
    listContent: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.xl },
    // Sticky headings sit over the cards while scrolling, so they need the screen background.
    dayHeader: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      backgroundColor: t.colors.background,
      paddingTop: t.spacing.md,
      paddingBottom: t.spacing.xs,
    },
    separator: { height: t.spacing.sm },
    toggle: {
      flexDirection: 'row',
      padding: 3,
      borderRadius: t.radius.pill,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    toggleOption: {
      minHeight: 36,
      paddingHorizontal: t.spacing.md + 2,
      borderRadius: t.radius.pill,
      justifyContent: 'center',
    },
    toggleActive: { backgroundColor: t.colors.inverseSurface },
  }) as const;
