import { TextInput, View } from 'react-native';

import { fontFamilyFor, useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, IconButton } from '@/ui';

export type SearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
};

/** Breeze search bar: a surface-2 pill with a search icon and a clear button. */
export function SearchBar({ value, onChangeText, placeholder }: SearchBarProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.bar}>
      <Icon name="search" size={20} color={theme.colors.textMuted} />
      <TextInput
        role="searchbox"
        aria-label={placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textMuted}
        selectionColor={theme.colors.primary}
        cursorColor={theme.colors.primary}
        returnKeyType="search"
        autoCorrect={false}
        style={styles.input}
      />
      {value ? (
        <IconButton
          icon="close"
          aria-label="Clear search"
          onPress={() => onChangeText('')}
          style={styles.clear}
        />
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
      minHeight: t.minTouchTarget,
      paddingLeft: t.spacing.lg,
      paddingRight: t.spacing.xs,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surfaceMuted,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    input: {
      flex: 1,
      ...t.typography.body,
      fontWeight: undefined,
      fontFamily: fontFamilyFor(t.typography.body.fontWeight),
      color: t.colors.text,
      paddingVertical: t.spacing.sm,
    },
    clear: { width: 40, height: 40 },
  }) as const;
