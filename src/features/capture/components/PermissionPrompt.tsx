import { View } from 'react-native';

import { useThemedStyles, type Theme } from '@/theme';
import { Button, EmptyState, IconButton, Screen, Text, type IconName } from '@/ui';

export type PermissionPromptProps = {
  onClose: () => void;
  icon: IconName;
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
  /** An optional way forward that doesn't need the permission. */
  secondaryAction?: { label: string; icon?: IconName; onPress: () => void; loading?: boolean };
  /** Shown under the actions when the secondary action fails. */
  error?: string | null;
};

/**
 * Full-screen explanation with one action, for asking or for a permission
 * turned off in Settings, plus an optional alternative that works without it.
 */
export function PermissionPrompt({
  onClose,
  icon,
  title,
  message,
  actionLabel,
  onAction,
  secondaryAction,
  error,
}: PermissionPromptProps) {
  const styles = useThemedStyles(makeStyles);

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.topBar}>
        <IconButton icon="close" aria-label="Close" onPress={onClose} />
      </View>
      <EmptyState
        icon={icon}
        title={title}
        message={message}
        action={
          <View style={styles.actions}>
            <Button label={actionLabel} fullWidth onPress={onAction} />
            {secondaryAction ? (
              <Button
                label={secondaryAction.label}
                icon={secondaryAction.icon}
                variant="secondary"
                fullWidth
                loading={secondaryAction.loading}
                onPress={secondaryAction.onPress}
              />
            ) : null}
            {error ? (
              <Text color="danger" align="center" role="alert">
                {error}
              </Text>
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}

const makeStyles = (t: Theme) =>
  ({
    topBar: { flexDirection: 'row', marginLeft: -t.spacing.sm },
    actions: { alignSelf: 'stretch', gap: t.spacing.md },
  }) as const;
