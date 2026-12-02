import { Pressable, View } from 'react-native';

import type { SpotChoice } from '@/features/spots/spotChoices';
import { formatVisitCount } from '@/features/spots/spotFormat';
import { formatDistance } from '@/lib/geo';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, Text } from '@/ui';

export type SpotPickerProps = {
  /** Logged spots to offer, from `spotChoices`. */
  spots: readonly SpotChoice[];
  /** The chosen spot's id, or `null` for a new spot. */
  value: string | null;
  onChange: (spotId: string | null) => void;
};

/** Lets the user add the meal to a nearby spot they've logged, or start a new one. */
export function SpotPicker({ spots, value, onChange }: SpotPickerProps) {
  return (
    <View role="radiogroup" aria-label="Spot">
      {spots.map((spot) => (
        <SpotOption
          key={spot.id}
          title={spot.name}
          detail={
            spot.distanceM === null
              ? formatVisitCount(spot.visitCount)
              : `${formatDistance(spot.distanceM)} away · ${formatVisitCount(spot.visitCount)}`
          }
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
