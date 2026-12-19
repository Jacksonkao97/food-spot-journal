import * as Haptics from 'expo-haptics';
import { View } from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { motion, useTheme, useThemedStyles, type Theme } from '@/theme';

import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { MAX_RATING } from './RatingStars';

export type StarPickerProps = {
  /** 0 when no stars are picked yet. */
  value: number;
  onChange: (value: number) => void;
  'aria-label'?: string;
};

/** The picked star swells a little and settles, so the rating reads as "stamped". */
const STAR_POP = {
  '0%': { transform: [{ scale: 1 }] },
  '45%': { transform: [{ scale: 1.28 }] },
  '100%': { transform: [{ scale: 1 }] },
};

/** Five big star buttons, filled up to the rating, for rating a meal in one tap. */
export function StarPicker({ value, onChange, 'aria-label': label = 'Rating' }: StarPickerProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reducedMotion = useReducedMotion();

  return (
    <View role="radiogroup" aria-label={label} style={styles.row}>
      {Array.from({ length: MAX_RATING }, (_, i) => {
        const star = i + 1;
        const on = star <= value;
        const picked = star === value;
        return (
          <PressableScale
            key={star}
            role="radio"
            aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
            aria-checked={picked}
            onPress={() => {
              if (star !== value) void Haptics.selectionAsync().catch(() => {});
              onChange(star);
            }}
            style={({ pressed }) => [styles.star, on && styles.on, pressed && styles.pressed]}
          >
            {/* Re-keyed whenever the rating changes, so the newly picked star plays its pop. */}
            <Animated.View
              key={picked ? `picked-${value}` : 'still'}
              style={
                picked && !reducedMotion
                  ? {
                      animationName: STAR_POP,
                      animationDuration: motion.enter,
                      animationTimingFunction: cubicBezier(...motion.easeOut),
                    }
                  : undefined
              }
            >
              <Icon name="star" size={22} color={on ? theme.colors.star : theme.colors.starEmpty} />
            </Animated.View>
          </PressableScale>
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
