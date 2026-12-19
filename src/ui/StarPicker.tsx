import { Pressable, View } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';

import { Icon } from './Icon';
import { MAX_RATING } from './RatingStars';

export type StarPickerProps = {
  /** 0 when no stars are picked yet. */
  value: number;
  onChange: (value: number) => void;
  'aria-label'?: string;
};

/** Five big star buttons, filled up to the rating, for rating a meal in one tap. */
export function StarPicker({ value, onChange, 'aria-label': label = 'Rating' }: StarPickerProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View role="radiogroup" aria-label={label} style={styles.row}>
      {Array.from({ length: MAX_RATING }, (_, i) => {
        const star = i + 1;
        const on = star <= value;
        return (
          <Pressable
            key={star}
            role="radio"
            aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
            aria-checked={value === star}
            onPress={() => onChange(star)}
            style={({ pressed }) => [styles.star, on && styles.on, pressed && styles.pressed]}
          >
            <Icon name="star" size={22} color={on ? theme.colors.star : theme.colors.starEmpty} />
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    row: { flexDirection: 'row', gap: t.spacing.sm },
    star: {
      flex: 1,
      height: 46,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    on: { backgroundColor: t.colors.accentSoft, borderColor: t.colors.accent, borderWidth: 1.5 },
    pressed: { opacity: 0.8 },
  }) as const;
