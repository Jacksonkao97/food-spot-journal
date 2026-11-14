import type { ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { useThemedStyles, type Theme } from '@/theme';

export type ScreenProps = {
  children: ReactNode;
  /** Wrap the content in a ScrollView. */
  scroll?: boolean;
  /** Standard screen padding. Defaults to true. */
  padded?: boolean;
  /**
   * Safe-area edges to inset. The default skips `top` and `bottom` because the
   * stack header and tab bar already handle those; add them on screens without one.
   */
  edges?: Edge[];
  contentStyle?: StyleProp<ViewStyle>;
};

/** Root container for every screen: themed background, safe area and padding. */
export function Screen({
  children,
  scroll = false,
  padded = true,
  edges = ['left', 'right'],
  contentStyle,
}: ScreenProps) {
  const styles = useThemedStyles(makeStyles);
  const inner = [styles.content, padded && styles.padded, contentStyle];

  return (
    <SafeAreaView edges={edges} style={styles.root}>
      {scroll ? (
        <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.fill, inner]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { flex: 1, backgroundColor: t.colors.background },
    fill: { flex: 1 },
    content: { gap: t.spacing.lg },
    padded: { padding: t.spacing.lg },
  }) as const;
