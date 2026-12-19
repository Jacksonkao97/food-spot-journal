import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemedStyles, type Theme } from '@/theme';

export type BottomSheetProps = {
  children: ReactNode;
  /** Called when the scrim or the handle is tapped, or the sheet is dragged down. */
  onClose: () => void;
  /** Accessible name of the sheet ("Add a meal"). */
  'aria-label': string;
  /** Grow the sheet to just under the status bar, for forms. */
  expanded?: boolean;
};

/** Drag further than this (dp) and let go to close the sheet. */
const CLOSE_DISTANCE = 96;

/**
 * A sheet over a dimmed screen. Swipe it down, tap outside it or tap its handle to close;
 * Android's back gesture closes it too, through the route it lives on.
 */
export function BottomSheet({
  children,
  onClose,
  'aria-label': label,
  expanded = false,
}: BottomSheetProps) {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const [drag] = useState(() => new Animated.Value(0));
  const [enter] = useState(() => new Animated.Value(1));
  const [translateY] = useState(() =>
    Animated.add(drag, enter.interpolate({ inputRange: [0, 1], outputRange: [0, 600] })),
  );

  useEffect(() => {
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) enter.setValue(0);
      else Animated.timing(enter, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    });
    return () => {
      cancelled = true;
    };
  }, [enter]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_DISTANCE || g.vy > 1.2) onClose();
          else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [drag, onClose],
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable
        aria-label="Close"
        role="button"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, styles.scrim]}
      />
      <Animated.View
        role="dialog"
        aria-label={label}
        style={[
          styles.sheet,
          expanded && { top: insets.top + 16, maxHeight: '100%' },
          { paddingBottom: insets.bottom + 16, transform: [{ translateY }] },
        ]}
      >
        <View {...pan.panHandlers} style={styles.handleArea}>
          <Pressable
            role="button"
            aria-label="Drag down or tap to close"
            onPress={onClose}
            hitSlop={12}
            style={styles.handleButton}
          >
            <View style={styles.handle} />
          </Pressable>
        </View>
        {children}
      </Animated.View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    scrim: { backgroundColor: t.colors.sheetScrim },
    sheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      maxHeight: '96%',
      paddingHorizontal: t.spacing.lg,
      borderTopLeftRadius: t.radius.xxl,
      borderTopRightRadius: t.radius.xxl,
      backgroundColor: t.colors.background,
      elevation: 16,
      shadowColor: t.colors.shadow,
      shadowOpacity: 0.25,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: -8 },
    },
    handleArea: { alignItems: 'center', paddingTop: t.spacing.sm, paddingBottom: t.spacing.xs },
    handleButton: { width: 56, height: 20, alignItems: 'center', justifyContent: 'center' },
    handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: t.colors.starEmpty },
  }) as const;
