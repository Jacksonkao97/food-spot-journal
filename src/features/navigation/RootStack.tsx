import { Stack } from 'expo-router';

import { useLocationOnOpen } from '@/features/map/hooks/useLocationOnOpen';
import { useTheme } from '@/theme';

import { StackHeader } from './components/StackHeader';

/**
 * The app's top-level stack: the tabs at the bottom, with detail screens pushed
 * over them and the add flow as a see-through modal, so its drawer sits over the screen
 * it was opened from. Asks for location permission when the app opens.
 */
export function RootStack() {
  const theme = useTheme();
  useLocationOnOpen();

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
        options={{
          presentation: 'transparentModal',
          animation: 'fade',
          headerShown: false,
          contentStyle: { backgroundColor: 'transparent' },
        }}
      />
      <Stack.Screen name="spot/[id]/index" options={{ headerShown: false }} />
      <Stack.Screen name="spot/[id]/edit" options={{ title: 'Edit Spot' }} />
      <Stack.Screen name="entry/[id]/index" options={{ title: 'Meal Details' }} />
      <Stack.Screen name="entry/[id]/edit" options={{ title: 'Edit Meal' }} />
    </Stack>
  );
}
