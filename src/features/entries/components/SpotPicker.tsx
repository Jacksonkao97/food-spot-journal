import { Pressable, View } from 'react-native';

import type { SpotChoice } from '@/features/spots/spotChoices';
import { formatVisitCount } from '@/features/spots/spotFormat';
import { formatDistance } from '@/lib/geo';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, Text, type IconName } from '@/ui';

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
    <View role="radiogroup" aria-label="Spot" style={pickerStyle}>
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
        icon="add"
        selected={value === null}
        onPress={() => onChange(null)}
      />
    </View>
  );
}

const pickerStyle = { gap: 8 } as const;

type SpotOptionProps = {
  icon?: IconName;
  title: string;
  detail: string;
  selected: boolean;
  onPress: () => void;
};

function SpotOption({ icon, title, detail, selected, onPress }: SpotOptionProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={`${title}, ${detail}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      {icon ? <Icon name={icon} size={20} color={theme.colors.primary} /> : null}
      <View style={styles.text}>
        <Text variant="label" numberOfLines={1} color={selected ? 'onPrimarySoft' : 'text'}>
          {title}
        </Text>
        <Text variant="caption" color={selected ? 'onPrimarySoft' : 'textMuted'} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Icon
        name={selected ? 'radio-button-checked' : 'radio-button-unchecked'}
        color={selected ? theme.colors.primary : theme.colors.textMuted}
      />
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  ({
    // Breeze selectable row: surface card; the chosen one turns primary-soft with a primary outline.
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      minHeight: 56,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.sm,
      borderRadius: t.radius.xl,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    selected: { backgroundColor: t.colors.primarySoft, borderColor: t.colors.primary },
    text: { flex: 1 },
    pressed: { opacity: 0.6 },
  }) as const;
