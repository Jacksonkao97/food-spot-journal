import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { StackHeader } from '@/features/navigation/components/StackHeader';
import { useTheme } from '@/theme';

import { useCaptureDraftStore } from './captureDraftStore';

/**
 * Stack for the add flow: the add drawer (over the screen it was opened from), with the
 * camera and the pin screen pushed on top of it. Leaving the flow throws the draft and the
 * target spot away.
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
      <Stack.Screen
        name="index"
        options={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}
      />
      <Stack.Screen name="camera" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="location" options={{ title: 'Place Pin' }} />
    </Stack>
  );
}
