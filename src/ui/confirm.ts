import { Alert } from 'react-native';

export type ConfirmDestructiveOptions = {
  title: string;
  message: string;
  /** The destructive button's label, such as "Delete". */
  confirmLabel: string;
  onConfirm: () => void;
};

/** Asks before a destructive action with the platform's own dialog: Cancel, or the red confirm button. */
export function confirmDestructive({
  title,
  message,
  confirmLabel,
  onConfirm,
}: ConfirmDestructiveOptions) {
  Alert.alert(
    title,
    message,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: confirmLabel, style: 'destructive', onPress: onConfirm },
    ],
    { cancelable: true },
  );
}
