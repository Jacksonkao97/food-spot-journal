import { ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { DataProvider } from '@/data/DataProvider';
import { DatabaseProvider } from '@/db';
import { useAppearancePersistence } from '@/features/profile/appearanceStorage';
import { toNavigationTheme, useAppFonts, useTheme } from '@/theme';
import { SnackbarHost } from '@/ui';

import { RootStack } from './RootStack';

/**
 * Root layout: the first component Expo Router renders, wrapping every route.
 * Waits for the DM Sans and Unbounded fonts, then app-wide providers: theme, database (runs migrations first), then TanStack Query + repositories.
 * The snackbar host sits over every screen, so a message can outlive the screen that showed it.
 */
export function RootLayout() {
  useAppearancePersistence();
  const theme = useTheme();
  const navigationTheme = useMemo(() => toNavigationTheme(theme), [theme]);
  const fontsReady = useAppFonts();

  if (!fontsReady) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <ThemeProvider value={navigationTheme}>
      <DatabaseProvider>
        <DataProvider>
          <RootStack />
        </DataProvider>
      </DatabaseProvider>
      <SnackbarHost />
      <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

/** Expo Router shows this instead of the app when any screen throws while rendering. */
export { RootErrorBoundary as ErrorBoundary } from './RootErrorBoundary';
