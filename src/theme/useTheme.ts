import { useMemo } from 'react';
import {
  StyleSheet,
  useColorScheme,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { themes, type Theme } from './theme';

/** The current theme. Follows the system colour scheme and re-renders when it changes. */
export function useTheme(): Theme {
  const scheme = useColorScheme();
  return scheme === 'dark' ? themes.dark : themes.light;
}

/**
 * Builds a `StyleSheet` from the current theme, rebuilt only when the theme changes.
 * Declare `factory` at module level so its identity is stable:
 *
 * ```ts
 * const makeStyles = (t: Theme) => ({ box: { padding: t.spacing.lg } });
 * const styles = useThemedStyles(makeStyles);
 * ```
 */
type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

export function useThemedStyles<T extends NamedStyles>(factory: (theme: Theme) => T): Readonly<T> {
  const theme = useTheme();
  return useMemo(() => StyleSheet.create(factory(theme)), [factory, theme]);
}
