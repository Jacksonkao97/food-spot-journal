import { Modal, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Coordinates } from '@/lib/geo';
import { useThemedStyles, type Theme } from '@/theme';
import { IconButton, Text } from '@/ui';

import { LocationPickerMap } from './LocationPickerMap';

export type LocationPickerModalProps = {
  visible: boolean;
  title: string;
  initial: Coordinates | null;
  onConfirm: (location: Coordinates) => void;
  onClose: () => void;
  /** The pin's name, for screen readers. */
  pinTitle?: string;
};

/**
 * `LocationPickerMap` in a full-screen modal with a close button, for screens
 * that edit a location in place (editing a meal or a spot). Confirming hands
 * the pin back and closes.
 */
export function LocationPickerModal({
  visible,
  title,
  initial,
  onConfirm,
  onClose,
  pinTitle,
}: LocationPickerModalProps) {
  const styles = useThemedStyles(makeStyles);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.header}>
        <View style={styles.row}>
          <IconButton icon="close" aria-label="Close map" variant="outlined" onPress={onClose} />
          <Text variant="headline" role="heading" numberOfLines={1} style={styles.title}>
            {title}
          </Text>
        </View>
      </SafeAreaView>
      {visible ? (
        <LocationPickerMap
          initial={initial}
          pinTitle={pinTitle}
          onConfirm={(location) => {
            onConfirm(location);
            onClose();
          }}
        />
      ) : null}
    </Modal>
  );
}

const makeStyles = (t: Theme) =>
  ({
    header: {
      backgroundColor: t.colors.background,
      borderBottomWidth: 1,
      borderBottomColor: t.colors.border,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      minHeight: 60,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.sm,
    },
    title: { flexShrink: 1 },
  }) as const;
