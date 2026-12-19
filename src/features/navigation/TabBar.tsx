import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, Text } from '@/ui';

export type TabBarProps = BottomTabBarProps & {
  /** Opens the "Add a meal" drawer. */
  onAddPress: () => void;
};

/** How far the raised add button pokes above the bar; scrolling content needs no extra room. */
export const ADD_BUTTON_OVERHANG = 22;

/**
 * Food Passport bottom tab bar: two tabs, the tilted cobalt add button, two tabs.
 * Passed to `<Tabs tabBar>`; tab titles and icons come from each screen's options.
 */
export function TabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
  onAddPress,
}: TabBarProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const middle = Math.ceil(state.routes.length / 2);

  const tabs = state.routes.map((route, index) => {
    const { options } = descriptors[route.key] ?? {};
    const focused = index === state.index;
    const label = options?.title ?? route.name;
    const color = focused ? theme.colors.primary : theme.colors.textMuted;

    const onPress = () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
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
        <Text variant="labelSmall" style={[{ color }, focused && styles.focusedLabel]}>
          {label}
        </Text>
      </Pressable>
    );
  });

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      <View role="tablist" style={styles.row}>
        {tabs.slice(0, middle)}
        <View style={styles.addSlot}>
          <AddButton onPress={onAddPress} />
        </View>
        {tabs.slice(middle)}
      </View>
    </View>
  );
}

/** The raised, slightly tilted add button in the middle of the bar. */
function AddButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Pressable
      role="button"
      aria-label="Add a meal"
      onPress={onPress}
      style={({ pressed }) => [styles.add, pressed && styles.addPressed]}
    >
      <Icon name="add" size={30} color={theme.colors.onPrimary} />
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
    row: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: t.spacing.sm },
    tab: {
      flex: 1,
      minHeight: 60,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.spacing.xs,
      paddingVertical: t.spacing.sm,
    },
    focusedLabel: { fontWeight: '700' },
    pressed: { opacity: 0.7 },
    addSlot: { flex: 1, alignItems: 'center' },
    add: {
      width: 60,
      height: 60,
      marginTop: -ADD_BUTTON_OVERHANG,
      borderRadius: t.radius.xl,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.colors.primary,
      transform: [{ rotate: '-6deg' }],
      elevation: 6,
      shadowColor: t.colors.primary,
      shadowOpacity: 0.35,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 8 },
    },
    addPressed: { transform: [{ rotate: '-6deg' }, { scale: 0.94 }] },
  }) as const;
