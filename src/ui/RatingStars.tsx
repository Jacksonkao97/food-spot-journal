import { Pressable, View } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';

export const MAX_RATING = 5;

export type StarFill = 'full' | 'half' | 'empty';

/**
 * How each of the five stars is drawn for a rating. Values are clamped to 0–5
 * and rounded to the nearest half, so a spot's 3.7 average shows 3½ stars.
 */
export function starFills(value: number): StarFill[] {
  const safe = Number.isFinite(value) ? value : 0;
  const halves = Math.round(Math.min(Math.max(safe, 0), MAX_RATING) * 2);
  return Array.from({ length: MAX_RATING }, (_, i) => {
    const starHalves = halves - i * 2;
    if (starHalves >= 2) return 'full';
    if (starHalves === 1) return 'half';
    return 'empty';
  });
}

/** "4", "3.5": one decimal at most, no trailing ".0". */
function formatRating(value: number): string {
  return String(Math.round(value * 10) / 10);
}

const iconForFill: Record<StarFill, IconName> = {
  full: 'star',
  half: 'star-half',
  empty: 'star-border',
};

export type RatingStarsProps = {
  /** 0–5. Fractions are allowed for display (e.g. an average rating). */
  value: number;
  /** When set, the stars become a 1–5 picker. */
  onChange?: (value: number) => void;
  /** Star size in dp. Defaults to 20 for display and 36 for the picker. */
  size?: number;
  /** Accessible name of the picker. */
  'aria-label'?: string;
};

/** Shows a rating, or lets the user pick one when `onChange` is given. */
export function RatingStars({
  value,
  onChange,
  size,
  'aria-label': label = 'Rating',
}: RatingStarsProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const fills = starFills(value);
  const colorFor = (fill: StarFill) =>
    fill === 'empty' ? theme.colors.starEmpty : theme.colors.star;

  if (!onChange) {
    const starSize = size ?? 20;
    return (
      <View
        accessible
        role="img"
        aria-label={`Rated ${formatRating(value)} out of ${MAX_RATING}`}
        style={styles.row}
      >
        {fills.map((fill, i) => (
          <Icon key={i} name={iconForFill[fill]} size={starSize} color={colorFor(fill)} />
        ))}
      </View>
    );
  }

  const starSize = size ?? 36;
  return (
    // Not `accessible` itself: that would merge the stars into one element and hide them.
    <View role="radiogroup" aria-label={label} style={styles.row}>
      {fills.map((fill, i) => {
        const starValue = i + 1;
        return (
          <Pressable
            key={starValue}
            role="radio"
            aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
            aria-checked={Math.round(value) === starValue}
            onPress={() => onChange(starValue)}
            hitSlop={4}
            style={({ pressed }) => [styles.pickerStar, pressed && styles.pressed]}
          >
            <Icon name={iconForFill[fill]} size={starSize} color={colorFor(fill)} />
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    row: { flexDirection: 'row', alignItems: 'center' },
    pickerStar: {
      minWidth: t.minTouchTarget,
      minHeight: t.minTouchTarget,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.6 },
  }) as const;
