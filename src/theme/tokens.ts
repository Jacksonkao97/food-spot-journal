import type { TextStyle } from 'react-native';

/** 4-point spacing scale for padding, margins and gaps. */
export const spacing = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export type SpacingToken = keyof typeof spacing;

/** Breeze radii: 12 for fields and thumbnails, 16–20 for cards, pills for buttons and chips. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export type RadiusToken = keyof typeof radius;

/**
 * Figtree, loaded by `useAppFonts`. One family per weight, as `@expo-google-fonts` ships them;
 * `Text` picks the family from the style's `fontWeight`.
 */
export const fontFamilies = {
  '400': 'Figtree_400Regular',
  '600': 'Figtree_600SemiBold',
  '700': 'Figtree_700Bold',
} as const;

export type FontWeightToken = keyof typeof fontFamilies;

type TypeStyle = Required<Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontWeight'>> &
  Pick<TextStyle, 'letterSpacing'>;

/**
 * Breeze type scale (Figtree). Sizes stay in sync with the system font scale through
 * RN's default `allowFontScaling`.
 */
export const typography = {
  /** Tab screen titles ("Journal", "Explore"). Breeze display-lg-mobile. */
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.5 },
  /** Empty-state titles. Breeze headline-lg. */
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.4 },
  /** Stack screen titles and section headings. Breeze headline-md. */
  headline: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.2 },
  /** Card titles. Breeze headline-sm. */
  heading: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.1 },
  /** Inputs and long text. Breeze body-lg. */
  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  /** Default body text. Breeze body-md. */
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  /** Helper text and metadata. Breeze body-sm. */
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  /** Buttons and values. Breeze label-lg. */
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  /** Field labels and chips. Breeze label-md. */
  labelMedium: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  /** Tab labels, badges and compact figures. Breeze label-sm. */
  labelSmall: { fontSize: 12, lineHeight: 14, fontWeight: '600', letterSpacing: 0.2 },
} as const satisfies Record<string, TypeStyle>;

export type TypographyVariant = keyof typeof typography;

/** The Figtree family for a weight; anything bolder than 600 is Bold, lighter than 600 Regular. */
export function fontFamilyFor(weight: TextStyle['fontWeight']): string {
  const numeric =
    weight === 'bold' ? 700 : weight === 'normal' || weight === undefined ? 400 : Number(weight);
  if (numeric >= 700) return fontFamilies['700'];
  if (numeric >= 600) return fontFamilies['600'];
  return fontFamilies['400'];
}

/** Smallest touch target, per Android (48dp) and iOS (44pt) guidance. */
export const minTouchTarget = 48;
