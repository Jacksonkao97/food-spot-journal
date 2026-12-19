import {
  StyleSheet,
  Text as RNText,
  type TextProps as RNTextProps,
  type StyleProp,
  type TextStyle,
} from 'react-native';

import {
  displayVariants,
  fontFamilyFor,
  useTheme,
  type ColorToken,
  type TypographyVariant,
} from '@/theme';

export type TextProps = RNTextProps & {
  /** Type scale step. Defaults to `body`. */
  variant?: TypographyVariant;
  /** Colour role. Defaults to `text`. */
  color?: ColorToken;
  align?: 'auto' | 'left' | 'right' | 'center' | 'justify';
  /** Tabular figures, for numbers that line up (ratings, counts, dates). */
  tabular?: boolean;
};

/** Themed text in DM Sans, or Unbounded for display variants. Use this instead of React Native's `Text` everywhere in the app. */
export function Text({
  variant = 'body',
  color = 'text',
  align,
  tabular = false,
  style,
  ...rest
}: TextProps) {
  const theme = useTheme();
  const composed: StyleProp<TextStyle> = [
    theme.typography[variant],
    { color: theme.colors[color] },
    align && { textAlign: align },
    tabular && { fontVariant: ['tabular-nums'] },
    style,
  ];
  const flat: TextStyle = StyleSheet.flatten(composed) ?? {};
  // Each weight is its own font family. Pick it from the variant and final weight and drop
  // `fontWeight`, which Android would otherwise apply again as a synthetic bold.
  const { fontWeight, ...resolved } = flat;

  return (
    <RNText
      style={[resolved, { fontFamily: fontFamilyFor(fontWeight, displayVariants.has(variant)) }]}
      {...rest}
    />
  );
}
