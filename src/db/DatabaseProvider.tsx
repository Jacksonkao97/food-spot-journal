import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';
import { EmptyState, Screen, Text } from '@/ui';

import { db } from './client';
import migrations from './migrations/migrations';

/**
 * Applies pending migrations on app start, then renders the app.
 * Nothing that reads the database renders before the schema is up to date.
 */
export function DatabaseProvider({ children }: { children: ReactNode }) {
  const { success, error } = useMigrations(db, migrations);
  const theme = useTheme();

  if (error) {
    return (
      <Screen edges={['top', 'bottom', 'left', 'right']}>
        <EmptyState
          icon="error-outline"
          title="Couldn't open your journal"
          message="The database update failed. Close and reopen the app; if it keeps happening, reinstalling fixes it but clears saved meals."
          action={
            <Text variant="caption" color="textMuted" align="center" selectable>
              {error.message}
            </Text>
          }
        />
      </Screen>
    );
  }

  if (!success) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  return children;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
