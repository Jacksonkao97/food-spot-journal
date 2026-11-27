import { View } from 'react-native';

import { useThemedStyles, type Theme } from '@/theme';
import { Button, EmptyState, IconButton, Screen, type IconName } from '@/ui';

export type PermissionPromptProps = {
  onClose: () => void;
  icon: IconName;
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
};

/** Full-screen explanation with one action, for asking or for a permission turned off in Settings. */
export function PermissionPrompt({
  onClose,
  icon,
  title,
  message,
  actionLabel,
  onAction,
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
        action={<Button label={actionLabel} fullWidth onPress={onAction} />}
      />
    </Screen>
  );
}

const makeStyles = (t: Theme) =>
  ({
    topBar: { flexDirection: 'row', marginLeft: -t.spacing.sm },
  }) as const;
