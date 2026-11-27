import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, Text } from '@/ui';

export type TabBarProps = BottomTabBarProps & {
  /** Opens the capture flow. */
  onCapturePress: () => void;
};

const CAPTURE_SIZE = 64;

/**
 * Bottom tab bar with a raised capture button in the middle.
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
  const captureSlot = Math.ceil(state.routes.length / 2);

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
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
            <Fragment key={route.key}>
              {index === captureSlot && <CaptureButton onPress={onCapturePress} />}
              <Pressable
                role="tab"
                aria-label={options?.tabBarAccessibilityLabel ?? label}
                aria-selected={focused}
                testID={options?.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={onLongPress}
                style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
              >
                {options?.tabBarIcon?.({ focused, color, size: 24 })}
                <Text variant="caption" style={[styles.label, { color }]}>
                  {label}
                </Text>
              </Pressable>
            </Fragment>
          );
        })}
      </View>
    </View>
  );
}

function CaptureButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.captureSlot}>
      <Pressable
        role="button"
        aria-label="Capture a meal"
        onPress={onPress}
        style={({ pressed }) => [styles.capture, pressed && styles.capturePressed]}
      >
        <Icon name="photo-camera" size={30} color={theme.colors.onPrimary} />
      </Pressable>
    </View>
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
      paddingHorizontal: t.spacing.sm,
    },
    tab: {
      flex: 1,
      minHeight: 56,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.spacing.xs / 2,
      paddingVertical: t.spacing.sm,
    },
    label: { fontWeight: '600' },
    pressed: { opacity: 0.7 },
    captureSlot: {
      width: CAPTURE_SIZE + t.spacing.xl,
      alignSelf: 'stretch',
      alignItems: 'center',
    },
    capture: {
      position: 'absolute',
      // Lift the button so a third of it rises above the bar.
      top: -CAPTURE_SIZE / 3,
      width: CAPTURE_SIZE,
      height: CAPTURE_SIZE,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      // A ring in the bar colour separates the button from screen content behind it.
      borderWidth: 4,
      borderColor: t.colors.surface,
      elevation: 4,
      shadowColor: t.colors.shadow,
      shadowOpacity: 0.2,
      shadowRadius: 6,
      shadowOffset: { width: 0, height: 3 },
    },
    capturePressed: { transform: [{ scale: 0.94 }] },
  }) as const;
