import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { useEntries } from '@/features/entries/hooks/useEntries';
import { PhotoTile } from '@/features/photos/components/PhotoTile';
import { useSpots } from '@/features/spots/hooks/useSpots';
import { dayKey, formatDayTitle, formatVisitTime, groupByDay } from '@/lib/timeline';
import { useThemedStyles, type Theme } from '@/theme';
import { Button, EmptyState, Screen, Text } from '@/ui';

import { passportStats, visitLabel, visitNumbers, type PassportStats } from './passportStats';

/** How many of the most recent days with meals the home screen shows. */
const RECENT_DAYS = 3;

/**
 * The Passport tab, the app's home: the passport card with your totals, then your most
 * recent days of meals as photo tiles.
 */
export function PassportScreen() {
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const { data: entries, isError: entriesFailed } = useEntries();
  const { data: spots, isError: spotsFailed } = useSpots();

  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => setNow(new Date()), []));

  const stats = useMemo(
    () => (entries && spots ? passportStats(spots, entries, now) : null),
    [entries, spots, now],
  );
  const numbers = useMemo(() => visitNumbers(entries ?? []), [entries]);
  const days = useMemo(() => groupByDay(entries ?? [], now).slice(0, RECENT_DAYS), [entries, now]);

  if (entriesFailed || spotsFailed) {
    return (
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Couldn't load your passport"
          message="Something went wrong reading your meals. Try closing and reopening the app."
        />
      </Screen>
    );
  }

  if (!entries || !stats) return <Screen padded={false}>{null}</Screen>;

  if (entries.length === 0) {
    return (
      <Screen>
        <EmptyState
          icon="badge"
          title="Your passport is empty"
          message="Every spot you log goes in here, and going back adds to its visit count."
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

  const openEntry = (entry: EntryWithDetails) =>
    router.push({ pathname: '/entry/[id]', params: { id: entry.id } });

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <PassportCard stats={stats} />
        {days.map((day) => {
          const first = day.data[0]!;
          return (
            <View key={day.key} style={styles.day}>
              <DayHeading date={first.visitedAt} now={now} meals={day.data.length} />
              <View style={styles.grid}>
                {day.data.map((entry, index) => {
                  const fullWidth =
                    day.data.length === 1 || (index === day.data.length - 1 && index % 2 === 0);
                  const n = numbers.get(entry.id) ?? 1;
                  const badge = visitLabel(n);
                  return (
                    <PhotoTile
                      key={entry.id}
                      localPath={entry.photo?.localPath ?? null}
                      title={entry.dishName}
                      subtitle={`${entry.spot.name} · ${formatVisitTime(entry.visitedAt)}`}
                      rating={entry.rating}
                      badge={badge}
                      height={fullWidth ? 150 : 168}
                      onPress={() => openEntry(entry)}
                      aria-label={`${entry.dishName} at ${entry.spot.name}, rated ${entry.rating} out of 5, ${badge}`}
                      style={fullWidth ? styles.full : styles.half}
                    />
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

function PassportCard({ stats }: { stats: PassportStats }) {
  const styles = useThemedStyles(makeStyles);
  const figures = [
    { value: String(stats.meals), label: stats.meals === 1 ? 'meal' : 'meals' },
    { value: String(stats.regulars), label: stats.regulars === 1 ? 'regular' : 'regulars' },
    {
      value: stats.averageRating === null ? '–' : stats.averageRating.toFixed(1),
      label: 'avg rating',
    },
  ];

  return (
    <View
      style={styles.card}
      aria-label={`${stats.spots} spots in your passport, ${stats.newThisMonth} new this month`}
    >
      <View style={styles.cardTop}>
        <View>
          <Text variant="figure" color="onPrimary" tabular style={styles.bigNumber}>
            {stats.spots}
          </Text>
          <Text variant="body" color="onPrimary">
            {stats.spots === 1 ? 'spot in your passport' : 'spots in your passport'}
          </Text>
        </View>
        {stats.newThisMonth > 0 ? (
          <View style={styles.monthChip}>
            <Text variant="labelSmall" color="onAccent">
              +{stats.newThisMonth} this month
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.figures}>
        {figures.map((figure) => (
          <View key={figure.label} style={styles.figure}>
            <Text variant="headline" color="onPrimary" tabular>
              {figure.value}
            </Text>
            <Text variant="labelSmall" color="onPrimary">
              {figure.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function DayHeading({ date, now, meals }: { date: Date; now: Date; meals: number }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.dayHeading}>
      <Text variant="figure" color="primary" tabular style={styles.dayNumber}>
        {date.getDate()}
      </Text>
      <View>
        <Text variant="heading" role="heading">
          {dayHeadingTitle(date, now)}
        </Text>
        <Text variant="caption" color="textMuted">
          {meals === 1 ? '1 meal' : `${meals} meals`}
        </Text>
      </View>
    </View>
  );
}

/** "Friday · Today", "Thursday · Yesterday", or the full day title for older days. */
export function dayHeadingTitle(date: Date, now: Date, locale?: string): string {
  const relative = formatDayTitle(date, now, locale);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const isRecent = dayKey(date) === dayKey(now) || dayKey(date) === dayKey(yesterday);
  if (!isRecent) return relative;
  const weekday = date.toLocaleDateString(locale, { weekday: 'long' });
  return `${weekday} · ${relative}`;
}

const makeStyles = (t: Theme) =>
  ({
    content: { padding: t.spacing.lg, paddingTop: 0, gap: t.spacing.xl },
    card: {
      padding: t.spacing.lg + 2,
      borderRadius: t.radius.xxl - 4,
      backgroundColor: t.colors.primary,
      gap: t.spacing.lg,
    },
    cardTop: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
    bigNumber: { fontSize: 44, lineHeight: 48 },
    monthChip: {
      paddingHorizontal: t.spacing.md - 2,
      paddingVertical: 5,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.accent,
    },
    figures: { flexDirection: 'row', gap: t.spacing.sm },
    figure: {
      flex: 1,
      padding: t.spacing.md - 2,
      borderRadius: t.radius.lg - 2,
      backgroundColor: t.colors.primaryRaised,
      gap: 2,
    },
    day: { gap: t.spacing.md },
    dayHeading: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    dayNumber: { minWidth: 44 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md - 2 },
    half: { width: '48.5%' },
    full: { width: '100%' },
  }) as const;
