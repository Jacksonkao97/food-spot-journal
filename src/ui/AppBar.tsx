import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemedStyles, type Theme } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

export type AppBarProps = {
  title: string;
  /**
   * `large` is the tab-root bar: a big Unbounded title and no back button ("Passport", "Journal").
   * `regular` is for pushed screens: round back button and a smaller title ("Spot Details").
   */
  size?: 'large' | 'regular';
  /** Shows the round back button. */
  onBack?: () => void;
  /** Label of the back button. Defaults to "Back". */
  backLabel?: string;
  /** Trailing controls, such as `IconButton`s. */
  actions?: ReactNode;
  /** Pad for the status bar. Off when the bar sits under a native header or inside a modal. */
  insetTop?: boolean;
};

/** The sticky top bar: title, optional back button and actions, with a bottom hairline. */
export function AppBar({
  title,
  size = 'regular',
  onBack,
  backLabel = 'Back',
  actions,
  insetTop = true,
}: AppBarProps) {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const large = size === 'large';

  return (
    <View style={[styles.bar, large && styles.large, insetTop && { paddingTop: insets.top + 8 }]}>
      <View style={styles.leading}>
        {onBack ? (
          <IconButton
            icon="arrow-back"
            aria-label={backLabel}
            variant="outlined"
            onPress={onBack}
          />
        ) : null}
        <Text
          variant={large ? 'display' : 'headline'}
          role="heading"
          numberOfLines={1}
          style={styles.title}
        >
          {title}
        </Text>
      </View>
      {actions ? (
        <View style={[styles.actions, large && styles.largeActions]}>{actions}</View>
      ) : null}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: t.spacing.md,
      minHeight: 60,
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.sm,
      paddingBottom: t.spacing.sm,
      backgroundColor: t.colors.background,
      borderBottomWidth: 1,
      borderBottomColor: t.colors.border,
    },
    large: { paddingBottom: t.spacing.md, borderBottomWidth: 0 },
    leading: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, flexShrink: 1 },
    title: { flexShrink: 1 },
    actions: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    // Controls taller than the title reach into the bar's padding instead of making the bar
    // taller, so the title sits at the same height on every tab.
    largeActions: { marginVertical: -t.spacing.sm },
  }) as const;
