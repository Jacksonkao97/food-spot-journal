import { type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, useThemedStyles, type ColorToken, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ChipProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  /** Selected filter: primary-soft fill with a primary outline. */
  selected?: boolean;
  icon?: IconName;
  iconColor?: ColorToken;
  style?: StyleProp<ViewStyle>;
};

/** Breeze filter chip: a pill that toggles. */
export function Chip({
  label,
  selected = false,
  icon,
  iconColor,
  disabled,
  style,
  ...rest
}: ChipProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const content: ColorToken = selected ? 'onPrimarySoft' : 'textMuted';

  return (
    <PressableScale
      role="button"
      aria-label={label}
      aria-pressed={selected}
      aria-disabled={disabled ?? undefined}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        selected && styles.selected,
        pressed && styles.pressed,
        style,
      ]}
      {...rest}
    >
      {icon ? <Icon name={icon} size={18} color={theme.colors[iconColor ?? content]} /> : null}
      <Text variant="labelMedium" color={content} numberOfLines={1} style={styles.label}>
        {label}
      </Text>
    </PressableScale>
  );
}

const makeStyles = (t: Theme) =>
  ({
    base: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 36,
      paddingHorizontal: t.spacing.lg,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    label: { flexShrink: 1 },
    selected: { backgroundColor: t.colors.primarySoft, borderColor: t.colors.primary },
    pressed: { opacity: 0.75 },
  }) as const;
