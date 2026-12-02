import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

/**
 * The app's top-level stack: the tabs at the bottom, with detail screens pushed
 * over them and the capture flow as a full-screen modal.
 */
export function RootStack() {
  const theme = useTheme();

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: theme.colors.background },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="capture"
        options={{ presentation: 'fullScreenModal', headerShown: false }}
      />
      <Stack.Screen name="spot/[id]/index" options={{ title: 'Spot' }} />
      <Stack.Screen name="spot/[id]/edit" options={{ title: 'Edit spot' }} />
      <Stack.Screen name="entry/[id]/index" options={{ title: 'Entry' }} />
      <Stack.Screen name="entry/[id]/edit" options={{ title: 'Edit entry' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
    </Stack>
  );
}
