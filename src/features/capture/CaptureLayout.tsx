import { Stack, useRouter } from 'expo-router';

import { useTheme } from '@/theme';
import { IconButton } from '@/ui';

/**
 * Stack for the full-screen capture flow: camera → review → details.
 * The first screen closes the modal; later screens get a back button.
 */
export function CaptureLayout() {
  const theme = useTheme();
  const router = useRouter();

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: theme.colors.background },
        headerBackButtonDisplayMode: 'minimal',
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: 'New entry',
          headerLeft: () => (
            <IconButton icon="close" aria-label="Close" onPress={() => router.back()} />
          ),
        }}
      />
    </Stack>
  );
}
