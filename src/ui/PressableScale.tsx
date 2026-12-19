import { useState } from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated';

import { motion } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** How far a pressed control shrinks. Small enough to feel physical, not bouncy. */
export const PRESSED_SCALE = 0.97;

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  /** Scale while held. Defaults to `PRESSED_SCALE`. */
  pressedScale?: number;
  /** A resting rotation, such as the tab bar's tilted add button. Kept while pressed. */
  rotate?: `${number}deg`;
};

/**
 * A `Pressable` that shrinks a little the moment a finger lands and springs back on release,
 * so a tap shows up before the action does. The scale is a Reanimated CSS transition, so it
 * runs on the UI thread. With Reduce Motion on, only the control's own pressed style remains.
 */
export function PressableScale({
  style,
  pressedScale = PRESSED_SCALE,
  rotate,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const [pressed, setPressed] = useState(false);
  const reducedMotion = useReducedMotion();
  const scale = pressed && !disabled && !reducedMotion ? pressedScale : 1;
  const resolved = typeof style === 'function' ? style({ pressed }) : style;

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={(event: GestureResponderEvent) => {
        setPressed(true);
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        setPressed(false);
        onPressOut?.(event);
      }}
      style={[
        resolved,
        {
          transform: rotate ? [{ rotate }, { scale }] : [{ scale }],
          transitionProperty: 'transform',
          transitionDuration: motion.press,
          transitionTimingFunction: cubicBezier(...motion.easeOut),
        },
      ]}
      {...rest}
    />
  );
}
