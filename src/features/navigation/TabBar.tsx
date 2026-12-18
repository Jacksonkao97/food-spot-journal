import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, Text } from '@/ui';

export type TabBarProps = BottomTabBarProps & {
  /** Opens the capture flow. */
  onCapturePress: () => void;
};

/** Height of the floating "Add Visit" button; screens leave this much room above the bar. */
export const ADD_VISIT_CLEARANCE = 72;

/**
 * Breeze bottom tab bar, with the floating "Add Visit" pill above its right end.
 * Passed to `<Tabs tabBar>`; tab titles and icons come from each screen's options.
 */
export function TabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  onCapturePress,
}: TabBarProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      <AddVisitButton onPress={onCapturePress} />
      <View role="tablist" style={styles.row}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key] ?? {};
          const focused = index === state.index;
          const label = options?.title ?? route.name;
          const color = focused ? theme.colors.primary : theme.colors.textMuted;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const onLongPress = () => emitter.emit({ type: 'tabLongPress', target: route.key });

          return (
            <Pressable
              key={route.key}
              role="tab"
              aria-label={options?.tabBarAccessibilityLabel ?? label}
              aria-selected={focused}
              testID={options?.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            >
              {options?.tabBarIcon?.({ focused, color, size: 24 })}
              <Text variant="labelSmall" style={{ color }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Breeze's floating primary pill. Its accessible name matches the visible "Add Visit". */
function AddVisitButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Pressable
      role="button"
      aria-label="Add Visit"
      onPress={onPress}
      style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
    >
      <Icon name="add" size={20} color={theme.colors.onPrimary} />
      <Text variant="label" color="onPrimary">
        Add Visit
      </Text>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  ({
    bar: {
      backgroundColor: t.colors.surface,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: t.spacing.xl,
    },
    tab: {
      flex: 1,
      minHeight: 56,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.spacing.xs,
      paddingVertical: t.spacing.sm,
    },
    pressed: { opacity: 0.7 },
    fab: {
      position: 'absolute',
      right: t.spacing.lg,
      bottom: '100%',
      marginBottom: t.spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
      minHeight: t.minTouchTarget,
      paddingHorizontal: 20,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.primary,
      elevation: 6,
      shadowColor: t.colors.shadow,
      shadowOpacity: 0.3,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 4 },
    },
    fabPressed: { transform: [{ scale: 0.96 }] },
  }) as const;
