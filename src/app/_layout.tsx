import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';

import { toNavigationTheme, useTheme } from '@/theme';

/**
 * Root layout: the first component Expo Router renders, wrapping every route.
 * App-wide providers (TanStack Query, database) will be added here.
 */
export default function RootLayout() {
  const theme = useTheme();
  const navigationTheme = useMemo(() => toNavigationTheme(theme), [theme]);

  return (
    <ThemeProvider value={navigationTheme}>
      <Stack screenOptions={{ contentStyle: { backgroundColor: theme.colors.background } }} />
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
