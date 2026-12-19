import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme, useThemedStyles, type Theme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type MenuItem = {
  label: string;
  icon: IconName;
  onPress: () => void;
  destructive?: boolean;
};

export type MenuProps = {
  visible: boolean;
  onClose: () => void;
  items: readonly MenuItem[];
  /** Accessible name of the menu ("Spot actions"). */
  'aria-label': string;
};

/**
 * A small menu in the top-right corner, under a ⋯ button. Tapping outside it or the back
 * gesture closes it; picking an item closes it first, then runs the item.
 */
export function Menu({ visible, onClose, items, 'aria-label': label }: MenuProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        role="button"
        aria-label="Close menu"
      />
      <View
        role="menu"
        aria-label={label}
        style={[styles.menu, { top: insets.top + theme.spacing.xl + theme.spacing.lg }]}
      >
        {items.map((item) => (
          <Pressable
            key={item.label}
            role="menuitem"
            aria-label={item.label}
            onPress={() => {
              onClose();
              item.onPress();
            }}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <Icon
              name={item.icon}
              size={20}
              color={item.destructive ? theme.colors.danger : theme.colors.text}
            />
            <Text variant="label" color={item.destructive ? 'danger' : 'text'}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

const makeStyles = (t: Theme) =>
  ({
    menu: {
      position: 'absolute',
      right: t.spacing.lg,
      minWidth: 196,
      paddingVertical: t.spacing.xs,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      shadowColor: t.colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 8,
    },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      minHeight: t.minTouchTarget,
      paddingHorizontal: t.spacing.lg,
    },
    pressed: { backgroundColor: t.colors.surfaceMuted },
  }) as const;
