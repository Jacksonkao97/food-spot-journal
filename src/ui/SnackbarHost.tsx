import { useEffect } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemedStyles, type Theme } from '@/theme';

import { layoutMotion } from './motion';
import { PressableScale } from './PressableScale';
import { useSnackbarStore, type Snackbar } from './snackbarStore';
import { Text } from './Text';

/** Long enough to read the message and reach "Undo" (Material suggests 4 to 10 s). */
export const SNACKBAR_DURATION_MS = 6000;

/** Clears the tab bar, whose buttons are 56 high, so the snackbar never covers them. */
const TAB_BAR_CLEARANCE = 72;

/**
 * Draws the current snackbar over every screen. Rendered once, in the root
 * layout. It hides itself after `SNACKBAR_DURATION_MS`, or when its action is pressed.
 */
export function SnackbarHost() {
  const snackbar = useSnackbarStore((s) => s.current);
  const hide = useSnackbarStore((s) => s.hide);
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(makeStyles);

  const id = snackbar?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(() => hide(id), SNACKBAR_DURATION_MS);
    return () => clearTimeout(timer);
  }, [id, hide]);

  // The container stays mounted so a leaving snackbar can play its exit.
  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { bottom: insets.bottom + TAB_BAR_CLEARANCE }]}
    >
      {/* Keyed, so a new snackbar replaces the old one with its own entrance. */}
      {snackbar ? <SnackbarCard key={snackbar.id} snackbar={snackbar} onHide={hide} /> : null}
    </View>
  );
}

function SnackbarCard({ snackbar, onHide }: { snackbar: Snackbar; onHide: (id: number) => void }) {
  const styles = useThemedStyles(makeStyles);
  const { action } = snackbar;

  return (
    <Animated.View
      entering={layoutMotion.riseIn}
      exiting={layoutMotion.sinkOut}
      style={styles.snackbar}
    >
      <Text
        role="alert"
        accessibilityLiveRegion="polite"
        color="onInverseSurface"
        style={styles.message}
      >
        {snackbar.message}
      </Text>
      {action ? (
        <PressableScale
          role="button"
          aria-label={action.label}
          hitSlop={8}
          onPress={() => {
            onHide(snackbar.id);
            action.onPress();
          }}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text variant="label" color="inversePrimary">
            {action.label}
          </Text>
        </PressableScale>
      ) : null}
    </Animated.View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    container: { position: 'absolute', left: t.spacing.lg, right: t.spacing.lg },
    snackbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      minHeight: t.minTouchTarget,
      paddingLeft: t.spacing.lg,
      paddingRight: t.spacing.sm,
      paddingVertical: t.spacing.xs,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.inverseSurface,
      shadowColor: t.colors.shadow,
      shadowOpacity: 0.2,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 6,
    },
    message: { flex: 1, paddingVertical: t.spacing.sm },
    action: {
      minHeight: t.minTouchTarget,
      justifyContent: 'center',
      paddingHorizontal: t.spacing.sm,
    },
    pressed: { opacity: 0.7 },
  }) as const;
