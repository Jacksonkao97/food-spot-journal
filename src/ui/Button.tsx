import {
  ActivityIndicator,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/** `compact` is the small pill used inside cards and rows ("Use GPS", "Move Pin"). */
export type ButtonSize = 'regular' | 'compact';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Leading icon. */
  icon?: IconName;
  /** Shows a spinner and blocks presses while an action runs. */
  loading?: boolean;
  /** Stretch to the parent's width. */
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

const variantColors: Record<
  ButtonVariant,
  { background: ColorToken | null; content: ColorToken; icon?: ColorToken; outlined?: boolean }
> = {
  primary: { background: 'primary', content: 'onPrimary' },
  // White button with a hairline, as on the spot page's "Map".
  secondary: { background: 'surface', content: 'text', outlined: true },
  ghost: { background: null, content: 'primary' },
  danger: { background: 'danger', content: 'onDanger' },
};

/** Food Passport button: a rounded rectangle, or a pill when compact. */
export function Button({
  label,
  variant = 'primary',
  size = 'regular',
  icon,
  loading = false,
  disabled = false,
  fullWidth = false,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { background, content, icon: iconToken, outlined } = variantColors[variant];
  const contentColor = theme.colors[content];
  const isDisabled = disabled || loading;
  const compact = size === 'compact';

  return (
    <PressableScale
      role="button"
      aria-label={label}
      aria-disabled={isDisabled}
      aria-busy={loading}
      disabled={isDisabled}
      hitSlop={compact ? 6 : undefined}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        background && { backgroundColor: theme.colors[background] },
        outlined && styles.outlined,
        fullWidth && styles.fullWidth,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
      {...rest}
    >
      {/* Keep the label in the layout while loading so the button doesn't change size. */}
      <View style={[styles.content, loading && styles.hidden]}>
        {icon && (
          <Icon name={icon} size={compact ? 18 : 20} color={theme.colors[iconToken ?? content]} />
        )}
        <Text variant={compact ? 'labelMedium' : 'label'} color={content} numberOfLines={1}>
          {label}
        </Text>
      </View>
      {loading && <ActivityIndicator color={contentColor} style={styles.spinner} />}
    </PressableScale>
  );
}

const makeStyles = (t: Theme) =>
  ({
    base: {
      minHeight: 52,
      paddingHorizontal: t.spacing.lg,
      borderRadius: t.radius.lg + 2,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'flex-start',
    },
    compact: { minHeight: 36, paddingHorizontal: t.spacing.lg, borderRadius: t.radius.pill },
    outlined: { borderWidth: 1, borderColor: t.colors.border },
    fullWidth: { alignSelf: 'stretch' },
    content: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    hidden: { opacity: 0 },
    spinner: { position: 'absolute' },
    pressed: { opacity: 0.8 },
    disabled: { opacity: 0.45 },
  }) as const;
