import { Pressable, View } from 'react-native';

import type { SpotSummary } from '@/features/spots/spot.schema';
import { formatDistance, type WithDistance } from '@/lib/geo';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, Text } from '@/ui';

export type SpotPickerProps = {
  /** Logged spots near the meal, nearest first. */
  spots: readonly WithDistance<SpotSummary>[];
  /** The chosen spot's id, or `null` for a new spot. */
  value: string | null;
  onChange: (spotId: string | null) => void;
};

function visitsLabel(count: number): string {
  return count === 1 ? '1 visit' : `${count} visits`;
}

/** Lets the user add the meal to a nearby spot they've logged, or start a new one. */
export function SpotPicker({ spots, value, onChange }: SpotPickerProps) {
  return (
    <View role="radiogroup" aria-label="Spot">
      {spots.map((spot) => (
        <SpotOption
          key={spot.id}
          title={spot.name}
          detail={`${formatDistance(spot.distanceM)} away · ${visitsLabel(spot.visitCount)}`}
          selected={value === spot.id}
          onPress={() => onChange(spot.id)}
        />
      ))}
      <SpotOption
        title="New spot"
        detail="Somewhere you haven't logged yet"
        selected={value === null}
        onPress={() => onChange(null)}
      />
    </View>
  );
}

type SpotOptionProps = {
  title: string;
  detail: string;
  selected: boolean;
  onPress: () => void;
};

function SpotOption({ title, detail, selected, onPress }: SpotOptionProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={`${title}, ${detail}`}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}
    >
      <Icon
        name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
        color={selected ? theme.colors.primary : theme.colors.textMuted}
      />
      <View style={styles.text}>
        <Text variant="label" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  ({
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      minHeight: t.minTouchTarget,
      paddingVertical: t.spacing.sm,
    },
    text: { flex: 1 },
    pressed: { opacity: 0.6 },
  }) as const;
