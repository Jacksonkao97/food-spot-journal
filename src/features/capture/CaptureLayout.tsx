import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { useTheme } from '@/theme';

import { useCaptureDraftStore } from './captureDraftStore';

/**
 * Stack for the full-screen capture flow: camera → review → details.
 * The camera draws its own controls; later screens get a header with a back button.
 * Leaving the flow throws the draft away.
 */
export function CaptureLayout() {
  const theme = useTheme();
  const clearDraft = useCaptureDraftStore((s) => s.clearDraft);

  useEffect(() => clearDraft, [clearDraft]);

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: theme.colors.background },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="review" options={{ title: 'Review photo' }} />
    </Stack>
  );
}
