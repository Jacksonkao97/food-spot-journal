import { ActivityIndicator, Pressable, View } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';

const SIZE = 76;

type ShutterButtonProps = {
  onPress: () => void;
  disabled: boolean;
  /** Shows a spinner while the photo is being taken. */
  busy: boolean;
};

/** The big round shutter: a white ring around a white disc. */
export function ShutterButton({ onPress, disabled, busy }: ShutterButtonProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const isDisabled = disabled || busy;

  return (
    <Pressable
      role="button"
      aria-label="Take photo"
      aria-disabled={isDisabled}
      aria-busy={busy}
      disabled={isDisabled}
      onPress={onPress}
      style={[styles.ring, isDisabled && styles.disabled]}
    >
      {({ pressed }) => (
        <View style={[styles.disc, pressed && styles.discPressed]}>
          {busy && <ActivityIndicator color={theme.colors.camera} />}
        </View>
      )}
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  ({
    ring: {
      width: SIZE,
      height: SIZE,
      borderRadius: t.radius.pill,
      borderWidth: 4,
      borderColor: t.colors.onCamera,
      alignItems: 'center',
      justifyContent: 'center',
    },
    disc: {
      width: SIZE - 16,
      height: SIZE - 16,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.onCamera,
      alignItems: 'center',
      justifyContent: 'center',
    },
    discPressed: { transform: [{ scale: 0.9 }] },
    disabled: { opacity: 0.45 },
  }) as const;
