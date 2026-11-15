import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';

import { DataProvider } from '@/data/DataProvider';
import { DatabaseProvider } from '@/db';
import { toNavigationTheme, useTheme } from '@/theme';

/**
 * Root layout: the first component Expo Router renders, wrapping every route.
 * App-wide providers: theme, database (runs migrations first), then TanStack Query + repositories.
 */
export default function RootLayout() {
  const theme = useTheme();
  const navigationTheme = useMemo(() => toNavigationTheme(theme), [theme]);

  return (
    <ThemeProvider value={navigationTheme}>
      <DatabaseProvider>
        <DataProvider>
          <Stack screenOptions={{ contentStyle: { backgroundColor: theme.colors.background } }} />
        </DataProvider>
      </DatabaseProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
