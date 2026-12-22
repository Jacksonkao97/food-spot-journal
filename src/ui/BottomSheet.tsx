import { useFocusEffect } from 'expo-router';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Keyboard,
  PanResponder,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useThemedStyles, type Theme } from '@/theme';

export type BottomSheetHandle = {
  /** Slides the sheet down, then calls `onClose`. */
  close: () => void;
};

export type BottomSheetProps = {
  children: ReactNode;
  ref?: Ref<BottomSheetHandle>;
  /** Called once the sheet has slid away, to leave the route it lives on. */
  onClose: () => void;
  /** Accessible name of the sheet ("Add a meal"). */
  'aria-label': string;
  /** Grow the sheet to just under the status bar, for forms. */
  expanded?: boolean;
};

/** Drag further than this (dp) and let go to close the sheet. */
const CLOSE_DISTANCE = 96;

/** How long the sheet takes to slide in or out, in ms. */
const SLIDE_DURATION = 220;

/**
 * A sheet over a dimmed screen. Swipe it down, tap outside it, tap its handle or go back
 * (Android's back button or gesture) to close it: it slides down, then `onClose` runs.
 */
export function BottomSheet({
  children,
  ref,
  onClose,
  'aria-label': label,
  expanded = false,
}: BottomSheetProps) {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const [drag] = useState(() => new Animated.Value(0));
  const [enter] = useState(() => new Animated.Value(reducedMotion ? 0 : 1));
  // Apart from `drag`, so a finger still on the handle can't stop the sheet from leaving.
  const [exit] = useState(() => new Animated.Value(0));
  const [scrim] = useState(() => new Animated.Value(1));
  const [translateY] = useState(() =>
    Animated.add(
      Animated.add(drag, exit),
      enter.interpolate({ inputRange: [0, 1], outputRange: [0, 600] }),
    ),
  );
  const sheetHeight = useRef<number | null>(null);
  const [closing, setClosing] = useState(false);
  const close = useCallback(() => {
    Keyboard.dismiss();
    setClosing(true);
  }, []);
  const onClosed = useEffectEvent(onClose);

  useEffect(() => {
    if (reducedMotion) return;
    Animated.timing(enter, {
      toValue: 0,
      duration: SLIDE_DURATION,
      useNativeDriver: true,
    }).start();
  }, [enter, reducedMotion]);

  useEffect(() => {
    if (!closing) return;
    if (reducedMotion) {
      onClosed();
      return;
    }
    const timing = { duration: SLIDE_DURATION, useNativeDriver: true };
    const slide = Animated.parallel([
      Animated.timing(exit, {
        ...timing,
        toValue: sheetHeight.current ?? windowHeight,
        easing: Easing.out(Easing.quad),
      }),
      Animated.timing(scrim, { ...timing, toValue: 0 }),
    ]);
    // Not finished means the sheet was unmounted on the way: its route is already gone.
    slide.start(({ finished }) => {
      if (finished) onClosed();
    });
    return () => slide.stop();
  }, [closing, exit, reducedMotion, scrim, windowHeight]);

  useImperativeHandle(ref, () => ({ close }), [close]);

  // Back would drop the route at once, so the sheet takes it and leaves after sliding down.
  // Only while focused: with a screen on top (the camera), back belongs to that screen.
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => subscription.remove();
    }, [close]),
  );

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => drag.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_DISTANCE || g.vy > 1.2) close();
          else Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [close, drag],
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: scrim }]}>
        <Pressable
          aria-label="Close"
          role="button"
          onPress={close}
          style={[StyleSheet.absoluteFill, styles.scrim]}
        />
      </Animated.View>
      <Animated.View
        role="dialog"
        aria-label={label}
        onLayout={(event) => {
          sheetHeight.current = event.nativeEvent.layout.height;
        }}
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
            onPress={close}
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
