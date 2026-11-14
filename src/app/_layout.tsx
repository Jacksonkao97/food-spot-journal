import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';

import { DatabaseProvider } from '@/db';
import { toNavigationTheme, useTheme } from '@/theme';

/**
 * Root layout: the first component Expo Router renders, wrapping every route.
 * App-wide providers live here: theme and database (TanStack Query joins in #7).
 */
export default function RootLayout() {
  const theme = useTheme();
  const navigationTheme = useMemo(() => toNavigationTheme(theme), [theme]);

  return (
    <ThemeProvider value={navigationTheme}>
      <DatabaseProvider>
        <Stack screenOptions={{ contentStyle: { backgroundColor: theme.colors.background } }} />
      </DatabaseProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
