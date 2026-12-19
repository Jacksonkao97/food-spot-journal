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

/** Passport radii: 12 for thumbnails, 16–20 for cards and fields, 28 for sheets, pills for chips. */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  pill: 999,
} as const;

export type RadiusToken = keyof typeof radius;

/**
 * DM Sans for body text and Unbounded for display text, loaded by `useAppFonts`. One family per
 * weight, as `@expo-google-fonts` ships them; `Text` picks the family from the variant and weight.
 */
export const fontFamilies = {
  '400': 'DMSans_400Regular',
  '500': 'DMSans_500Medium',
  '600': 'DMSans_600SemiBold',
  '700': 'DMSans_700Bold',
} as const;

export const displayFontFamilies = {
  '600': 'Unbounded_600SemiBold',
  '700': 'Unbounded_700Bold',
} as const;

export type FontWeightToken = keyof typeof fontFamilies;

type TypeStyle = Required<Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontWeight'>> &
  Pick<TextStyle, 'letterSpacing'>;

/**
 * Food Passport type scale. Display steps use Unbounded, the rest DM Sans. Sizes stay in sync
 * with the system font scale through RN's default `allowFontScaling`.
 */
export const typography = {
  /** Tab screen titles ("Passport", "Journal"). */
  display: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.6 },
  /** Big figures: the spot count on the passport card, day numbers. */
  figure: { fontSize: 36, lineHeight: 40, fontWeight: '700', letterSpacing: -0.8 },
  /** Spot names on their page, empty-state titles. */
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700', letterSpacing: -0.5 },
  /** Sheet titles and stat card values. */
  headline: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.3 },
  /** Section headings ("Your visits"). */
  section: { fontSize: 15, lineHeight: 20, fontWeight: '600', letterSpacing: -0.1 },
  /** Card titles. */
  heading: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  /** Inputs and long text. */
  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  /** Default body text. */
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' },
  /** Helper text and metadata. */
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  /** Buttons and values. */
  label: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  /** Field labels and chips. */
  labelMedium: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
  /** Tab labels, badges and compact figures. */
  labelSmall: { fontSize: 12, lineHeight: 14, fontWeight: '600', letterSpacing: 0.2 },
} as const satisfies Record<string, TypeStyle>;

export type TypographyVariant = keyof typeof typography;

/** Variants drawn in Unbounded; every other variant is DM Sans. */
export const displayVariants: ReadonlySet<TypographyVariant> = new Set([
  'display',
  'figure',
  'title',
  'headline',
  'section',
]);

function numericWeight(weight: TextStyle['fontWeight']): number {
  if (weight === 'bold') return 700;
  if (weight === 'normal' || weight === undefined) return 400;
  return Number(weight);
}

/**
 * The font file for a weight. Body text rounds to the nearest DM Sans weight at or below it;
 * display text is Unbounded Bold from 700 up, SemiBold below.
 */
export function fontFamilyFor(weight: TextStyle['fontWeight'], display = false): string {
  const numeric = numericWeight(weight);
  if (display) return numeric >= 700 ? displayFontFamilies['700'] : displayFontFamilies['600'];
  if (numeric >= 700) return fontFamilies['700'];
  if (numeric >= 600) return fontFamilies['600'];
  if (numeric >= 500) return fontFamilies['500'];
  return fontFamilies['400'];
}

/** Smallest touch target, per Android (48dp) and iOS (44pt) guidance. */
export const minTouchTarget = 48;

/**
 * Motion tokens. Durations in ms; curves are cubic-bezier control points, for
 * `cubicBezier(...)` (CSS transitions) or `Easing.bezier(...)` (layout animations).
 */
export const motion = {
  /** Press feedback: the shrink when a finger lands. */
  press: 120,
  /** Small state changes: a star filling, a chip toggling. */
  quick: 180,
  /** Cards and snackbars sliding in or out. */
  enter: 260,
  /** Strong ease-out: fast start, gentle landing. Use for anything entering or reacting. */
  easeOut: [0.23, 1, 0.32, 1] as const,
} as const;
