import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { StackHeader } from '@/features/navigation/components/StackHeader';
import { useTheme } from '@/theme';

import { useCaptureDraftStore } from './captureDraftStore';

/**
 * Stack for the full-screen capture flow: camera → review → details (→ location pin).
 * The camera draws its own controls; later screens get a header with a back button.
 * Leaving the flow throws the draft and the target spot away.
 */
export function CaptureLayout() {
  const theme = useTheme();
  const reset = useCaptureDraftStore((s) => s.reset);

  useEffect(() => reset, [reset]);

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: theme.colors.background },
        header: (props) => <StackHeader {...props} />,
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="review" options={{ title: 'Review Photo' }} />
      <Stack.Screen name="details" options={{ title: 'Log New Spot' }} />
      <Stack.Screen name="location" options={{ title: 'Place Pin' }} />
    </Stack>
  );
}
