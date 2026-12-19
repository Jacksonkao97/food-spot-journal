import { View } from 'react-native';

import { APPEARANCE_PREFERENCES, useAppearanceStore, useThemedStyles, type Theme } from '@/theme';
import { Chip } from '@/ui';

/** System / Light / Dark, as a row of chips. The pick applies straight away. */
export function AppearancePicker() {
  const styles = useThemedStyles(makeStyles);
  const preference = useAppearanceStore((state) => state.preference);
  const setPreference = useAppearanceStore((state) => state.setPreference);

  return (
    <View role="radiogroup" aria-label="Appearance" style={styles.row}>
      {APPEARANCE_PREFERENCES.map((option) => (
        <Chip
          key={option.value}
          role="radio"
          aria-checked={option.value === preference}
          label={option.label}
          icon={ICONS[option.value]}
          selected={option.value === preference}
          onPress={() => setPreference(option.value)}
          style={styles.chip}
        />
      ))}
    </View>
  );
}

const ICONS = {
  system: 'brightness-auto',
  light: 'light-mode',
  dark: 'dark-mode',
} as const;

const makeStyles = (t: Theme) =>
  ({
    row: { flexDirection: 'row', gap: t.spacing.sm },
    chip: { flex: 1, justifyContent: 'center', paddingHorizontal: t.spacing.sm },
  }) as const;
