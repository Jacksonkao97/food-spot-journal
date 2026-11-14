import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';
import { Screen, Text } from '@/ui';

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
        <Text variant="title">Couldn&apos;t open your journal</Text>
        <Text color="textMuted">
          The database update failed. Restart the app; if it keeps happening, reinstalling will fix
          it but clears saved entries.
        </Text>
        <Text variant="caption" color="textMuted" selectable>
          {error.message}
        </Text>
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
