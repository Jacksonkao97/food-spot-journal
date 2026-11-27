import { ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';

import { DataProvider } from '@/data/DataProvider';
import { DatabaseProvider } from '@/db';
import { toNavigationTheme, useTheme } from '@/theme';

import { RootStack } from './RootStack';

/**
 * Root layout: the first component Expo Router renders, wrapping every route.
 * App-wide providers: theme, database (runs migrations first), then TanStack Query + repositories.
 */
export function RootLayout() {
  const theme = useTheme();
  const navigationTheme = useMemo(() => toNavigationTheme(theme), [theme]);

  return (
    <ThemeProvider value={navigationTheme}>
      <DatabaseProvider>
        <DataProvider>
          <RootStack />
        </DataProvider>
      </DatabaseProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
