import {
  ActivityIndicator,
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: ButtonVariant;
  /** Leading icon. */
  icon?: IconName;
  /** Shows a spinner and blocks presses while an action runs. */
  loading?: boolean;
  /** Stretch to the parent's width. */
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

const variantColors: Record<ButtonVariant, { background: ColorToken | null; content: ColorToken }> =
  {
    primary: { background: 'primary', content: 'onPrimary' },
    secondary: { background: 'surfaceMuted', content: 'text' },
    ghost: { background: null, content: 'primary' },
    danger: { background: 'danger', content: 'onDanger' },
  };

export function Button({
  label,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { background, content } = variantColors[variant];
  const contentColor = theme.colors[content];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-disabled={isDisabled}
      aria-busy={loading}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        background && { backgroundColor: theme.colors[background] },
        fullWidth && styles.fullWidth,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
      {...rest}
    >
      {/* Keep the label in the layout while loading so the button doesn't change size. */}
      <View style={[styles.content, loading && styles.hidden]}>
        {icon && <Icon name={icon} size={20} color={contentColor} />}
        <Text variant="label" color={content} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {loading && <ActivityIndicator color={contentColor} style={styles.spinner} />}
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  ({
    base: {
      minHeight: t.minTouchTarget,
      paddingHorizontal: t.spacing.xl,
      borderRadius: t.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'flex-start',
    },
    fullWidth: { alignSelf: 'stretch' },
    content: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    hidden: { opacity: 0 },
    spinner: { position: 'absolute' },
    pressed: { opacity: 0.8 },
    disabled: { opacity: 0.45 },
  }) as const;
