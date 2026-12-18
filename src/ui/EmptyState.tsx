import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';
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
    <View style={styles.root}>
      <View style={styles.badge}>
        <Icon name={icon} size={56} color={theme.colors.primary} />
      </View>
      <Text variant="title" align="center" role="heading">
        {title}
      </Text>
      {message ? (
        <Text color="textMuted" align="center" style={styles.message}>
          {message}
        </Text>
      ) : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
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
    // Breeze "Start Journal": a framed tile where the design puts its illustration.
    badge: {
      width: 144,
      height: 144,
      borderRadius: t.radius.xl,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: t.spacing.md,
    },
    message: { maxWidth: 320 },
    action: { marginTop: t.spacing.md, alignSelf: 'stretch', alignItems: 'center' },
  }) as const;
