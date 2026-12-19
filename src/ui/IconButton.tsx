import { type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

/**
 * - `outlined`: Breeze's round icon button, a 40dp surface circle with a hairline (app bars, cards).
 * - `overlay` sits on the camera preview or a photo: light icon on a translucent dark circle.
 */
export type IconButtonVariant = 'plain' | 'tonal' | 'filled' | 'outlined' | 'overlay';

export type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: IconName;
  /** Required: an icon alone has no accessible name. */
  'aria-label': string;
  variant?: IconButtonVariant;
  /** Icon colour role. Defaults to the variant's content colour. */
  color?: ColorToken;
  style?: StyleProp<ViewStyle>;
};

const OUTLINED_SIZE = 40;

/** A round, icon-only button with a full-size touch target. */
export function IconButton({
  icon,
  variant = 'plain',
  color,
  disabled = false,
  style,
  ...rest
}: IconButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const iconColor = color
    ? theme.colors[color]
    : variant === 'filled'
      ? theme.colors.onPrimary
      : variant === 'overlay'
        ? theme.colors.onCamera
        : theme.colors.text;
  const outlined = variant === 'outlined';

  return (
    <PressableScale
      role="button"
      pressedScale={0.92}
      aria-disabled={disabled}
      disabled={disabled}
      // The outlined circle is drawn smaller than the touch target; hitSlop keeps 48dp.
      hitSlop={outlined ? (theme.minTouchTarget - OUTLINED_SIZE) / 2 : undefined}
      style={({ pressed }) => [
        styles.base,
        outlined && styles.outlined,
        variant === 'tonal' && { backgroundColor: theme.colors.surfaceMuted },
        variant === 'filled' && { backgroundColor: theme.colors.primary },
        variant === 'overlay' && { backgroundColor: theme.colors.cameraScrim },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      {...rest}
    >
      <Icon name={icon} size={outlined ? 20 : 24} color={iconColor} />
    </PressableScale>
  );
}

const makeStyles = (t: Theme) =>
  ({
    base: {
      width: t.minTouchTarget,
      height: t.minTouchTarget,
      borderRadius: t.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    outlined: {
      width: OUTLINED_SIZE,
      height: OUTLINED_SIZE,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    pressed: { opacity: 0.7 },
    disabled: { opacity: 0.45 },
  }) as const;
