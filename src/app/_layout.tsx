import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

/**
 * Root layout: the first component Expo Router renders, wrapping every route.
 * App-wide providers (theme, TanStack Query, database) will be added here.
 */
export default function RootLayout() {
  return (
    <>
      <Stack />
      <StatusBar style="auto" />
    </>
  );
}
