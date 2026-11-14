import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';

export type IconButtonVariant = 'plain' | 'tonal' | 'filled';

export type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: IconName;
  /** Required: an icon alone has no accessible name. */
  'aria-label': string;
  variant?: IconButtonVariant;
  style?: StyleProp<ViewStyle>;
};

/** A round, icon-only button with a full-size touch target. */
export function IconButton({
  icon,
  variant = 'plain',
  disabled = false,
  style,
  ...rest
}: IconButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const iconColor = variant === 'filled' ? theme.colors.onPrimary : theme.colors.text;

  return (
    <Pressable
      role="button"
      aria-disabled={disabled}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        variant === 'tonal' && { backgroundColor: theme.colors.surfaceMuted },
        variant === 'filled' && { backgroundColor: theme.colors.primary },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      {...rest}
    >
      <Icon name={icon} size={24} color={iconColor} />
    </Pressable>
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
    pressed: { opacity: 0.7 },
    disabled: { opacity: 0.45 },
  }) as const;
