import { Pressable } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, Text, showComingSoon } from '@/ui';

/**
 * The design's "Saved" pill in every tab's app bar. Saved spots aren't built yet,
 * so it's a placeholder that says so.
 */
export function SavedButton() {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Pressable
      role="button"
      aria-label="Saved"
      hitSlop={6}
      onPress={() => showComingSoon('Saved spots')}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      <Icon name="bookmark" size={18} color={theme.colors.primary} />
      <Text variant="labelMedium">Saved</Text>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  ({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 36,
      paddingHorizontal: 14,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surfaceMuted,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    pressed: { opacity: 0.75 },
  }) as const;
