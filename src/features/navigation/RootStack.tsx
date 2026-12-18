import { Stack } from 'expo-router';

import { useTheme } from '@/theme';

import { StackHeader } from './components/StackHeader';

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
        header: (props) => <StackHeader {...props} />,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="capture"
        options={{ presentation: 'fullScreenModal', headerShown: false }}
      />
      <Stack.Screen name="spot/[id]/index" options={{ title: 'Spot Details' }} />
      <Stack.Screen name="spot/[id]/edit" options={{ title: 'Edit Spot' }} />
      <Stack.Screen name="entry/[id]/index" options={{ title: 'Meal Details' }} />
      <Stack.Screen name="entry/[id]/edit" options={{ title: 'Edit Meal' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
    </Stack>
  );
}
