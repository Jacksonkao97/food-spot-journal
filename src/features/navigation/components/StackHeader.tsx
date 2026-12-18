import type { NativeStackHeaderProps } from 'expo-router';

import { useTheme } from '@/theme';
import { AppBar } from '@/ui';

/**
 * Breeze app bar for every stack screen, passed as the stack's `header`.
 * Screens keep using `title` and `headerRight` options, so `Stack.Screen` inside a screen still works.
 */
export function StackHeader({ options, route, back, navigation }: NativeStackHeaderProps) {
  const theme = useTheme();
  const title = typeof options.headerTitle === 'string' ? options.headerTitle : options.title;

  return (
    <AppBar
      title={title ?? route.name}
      onBack={back ? () => navigation.goBack() : undefined}
      actions={options.headerRight?.({ canGoBack: Boolean(back), tintColor: theme.colors.text })}
      insetTop={options.presentation !== 'modal' && options.presentation !== 'formSheet'}
    />
  );
}
