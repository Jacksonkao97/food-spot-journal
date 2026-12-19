import type { ReactNode } from 'react';
import Animated from 'react-native-reanimated';

import { useTheme, useThemedStyles, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { layoutMotion } from './motion';
import { Text } from './Text';

export type EmptyStateProps = {
  icon: IconName;
  title: string;
  message?: string;
  /** Optional call to action, usually a `Button`. */
  action?: ReactNode;
};

/** Centred icon, title and message for screens with nothing to show yet. */
export function EmptyState({ icon, title, message, action }: EmptyStateProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Animated.View entering={layoutMotion.fadeIn} style={styles.root}>
      <Animated.View style={styles.badge}>
        <Icon name={icon} size={56} color={theme.colors.primary} />
      </Animated.View>
      <Text variant="title" align="center" role="heading">
        {title}
      </Text>
      {message ? (
        <Text color="textMuted" align="center" style={styles.message}>
          {message}
        </Text>
      ) : null}
      {action ? <Animated.View style={styles.action}>{action}</Animated.View> : null}
    </Animated.View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.spacing.md,
      paddingHorizontal: t.spacing.xl,
    },
    // The icon sits straight on the screen background, like the text below it: no tile.
    badge: { marginBottom: t.spacing.sm },
    message: { maxWidth: 320 },
    action: { marginTop: t.spacing.md, alignSelf: 'stretch', alignItems: 'center' },
  }) as const;
