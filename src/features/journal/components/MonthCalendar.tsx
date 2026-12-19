import { Image } from 'expo-image';
import { Pressable, View } from 'react-native';

import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { photoUri } from '@/features/photos/photoStorage';
import { monthGrid, weekdayInitials, weeks } from '@/lib/calendar';
import { dayKey } from '@/lib/timeline';
import { useThemedStyles, type Theme } from '@/theme';
import { IconButton, Text } from '@/ui';

export type MonthCalendarProps = {
  month: Date;
  /** Meals per day key (`YYYY-MM-DD`), newest first. */
  mealsByDay: ReadonlyMap<string, readonly EntryWithDetails[]>;
  selectedKey: string;
  now: Date;
  onSelect: (key: string) => void;
  onPrevious: () => void;
  onNext: () => void;
};

const CELL = 40;

/** A month of days, Monday first. Days with meals show the latest meal's photo. */
export function MonthCalendar({
  month,
  mealsByDay,
  selectedKey,
  now,
  onSelect,
  onPrevious,
  onNext,
}: MonthCalendarProps) {
  const styles = useThemedStyles(makeStyles);
  const cells = monthGrid(month);
  const inMonth = cells.flatMap((cell) => (cell ? (mealsByDay.get(cell.key) ?? []) : []));
  const spots = new Set(inMonth.map((entry) => entry.spot.id)).size;
  const title = month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const todayKey = dayKey(now);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <IconButton
          icon="chevron-left"
          aria-label="Previous month"
          variant="outlined"
          onPress={onPrevious}
        />
        <View style={styles.titleBox}>
          <Text variant="headline" role="heading" align="center">
            {title}
          </Text>
          <Text variant="caption" color="textMuted" align="center">
            {inMonth.length === 1 ? '1 meal' : `${inMonth.length} meals`} ·{' '}
            {spots === 1 ? '1 spot' : `${spots} spots`}
          </Text>
        </View>
        <IconButton
          icon="chevron-right"
          aria-label="Next month"
          variant="outlined"
          onPress={onNext}
        />
      </View>
      <View style={styles.week}>
        {weekdayInitials().map((initial, index) => (
          <Text
            key={index}
            variant="labelSmall"
            color="textMuted"
            align="center"
            style={[styles.cell, styles.initial]}
          >
            {initial}
          </Text>
        ))}
      </View>
      {weeks(cells).map((week, row) => (
        <View key={row} style={styles.week}>
          {week.map((cell, index) => {
            if (!cell) return <View key={index} style={styles.cell} />;
            const meals = mealsByDay.get(cell.key) ?? [];
            const selected = cell.key === selectedKey;
            const today = cell.key === todayKey;
            const photo = meals.find((meal) => meal.photo)?.photo?.localPath;
            const day = cell.date.getDate();
            const label = `${cell.date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}, ${
              meals.length === 1 ? '1 meal' : `${meals.length} meals`
            }`;
            return (
              <Pressable
                key={cell.key}
                role="button"
                aria-label={label}
                aria-selected={selected}
                onPress={() => onSelect(cell.key)}
                style={styles.cell}
              >
                <View style={[styles.day, today && styles.today, selected && styles.selected]}>
                  {photo ? (
                    <>
                      <Image
                        source={{ uri: photoUri(photo) }}
                        style={styles.photo}
                        contentFit="cover"
                      />
                      <View style={styles.tag}>
                        <Text variant="labelSmall" color="onPrimary" style={styles.tagText}>
                          {day}
                        </Text>
                      </View>
                    </>
                  ) : (
                    <Text variant="labelMedium" color={meals.length ? 'primary' : 'text'} tabular>
                      {day}
                    </Text>
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    card: {
      padding: t.spacing.md,
      paddingBottom: t.spacing.lg,
      gap: t.spacing.xs,
      borderRadius: t.radius.xl + 2,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
      marginBottom: t.spacing.sm,
    },
    titleBox: { flex: 1 },
    week: { flexDirection: 'row', justifyContent: 'space-between' },
    cell: { width: CELL + 4, height: CELL + 8, alignItems: 'center', justifyContent: 'center' },
    initial: { height: 24 },
    day: {
      width: CELL,
      height: CELL,
      borderRadius: CELL / 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    today: { borderWidth: 2, borderColor: t.colors.primary },
    selected: { borderWidth: 3, borderColor: t.colors.primary, transform: [{ scale: 1.08 }] },
    photo: { width: CELL - 4, height: CELL - 4, borderRadius: (CELL - 4) / 2 },
    tag: {
      position: 'absolute',
      bottom: -6,
      minWidth: 20,
      paddingHorizontal: 4,
      borderRadius: t.radius.pill,
      borderWidth: 2,
      borderColor: t.colors.surface,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
    },
    tagText: { fontSize: 10, lineHeight: 13 },
  }) as const;
