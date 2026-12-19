import { Easing, FadeIn, FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { motion } from '@/theme';

const easeOut = Easing.bezier(...motion.easeOut);

/**
 * Shared Reanimated layout animations, for `entering` / `exiting` on an `Animated.View`.
 * They follow the system Reduce Motion setting (Reanimated's default), so with it on the
 * view just appears.
 */
export const layoutMotion = {
  /** A card or bar rising into place from the bottom of the screen. */
  riseIn: FadeInDown.duration(motion.enter).easing(easeOut),
  /** The reverse, a little quicker: leaving should never hold the user up. */
  sinkOut: FadeOutDown.duration(motion.quick).easing(easeOut),
  /** A quiet fade for content that appears in place, such as an empty state. */
  fadeIn: FadeIn.duration(motion.enter).easing(easeOut),
} as const;
