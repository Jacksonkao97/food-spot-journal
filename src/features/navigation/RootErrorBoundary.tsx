import type { ErrorBoundaryProps } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useThemedStyles, type Theme } from '@/theme';
import { Button, EmptyState, Screen, Text } from '@/ui';

/**
 * Shown instead of the whole app when a screen throws while rendering. Expo
 * Router renders it in place of the root layout (so without the database or
 * query providers); "Try again" renders the app afresh.
 */
export function RootErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const styles = useThemedStyles(makeStyles);
  const [showDetails, setShowDetails] = useState(false);

  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <EmptyState
        icon="error-outline"
        title="Something went wrong"
        message="The app hit a problem it couldn't recover from. Your meals are safe on your phone."
        action={
          <View style={styles.actions}>
            <Button label="Try again" icon="refresh" fullWidth onPress={() => void retry()} />
            <Button
              label={showDetails ? 'Hide details' : 'Show details'}
              variant="ghost"
              fullWidth
              onPress={() => setShowDetails((shown) => !shown)}
            />
            {showDetails ? (
              <Text variant="caption" color="textMuted" selectable>
                {error.message}
              </Text>
            ) : null}
          </View>
        }
      />
    </Screen>
  );
}

const makeStyles = (t: Theme) => ({ actions: { gap: t.spacing.sm } }) as const;
