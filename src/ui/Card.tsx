import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useThemedStyles, type Theme } from '@/theme';

import { PressableScale } from './PressableScale';

export type CardProps = {
  children: ReactNode;
  /** Makes the whole card a button. */
  onPress?: () => void;
  /** Accessible name when the card is pressable. */
  'aria-label'?: string;
  /** Inner padding. Defaults to true; turn off for edge-to-edge photos. */
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** A raised surface that groups related content: Breeze's rounded card with a hairline. */
export function Card({ children, onPress, padded = true, style, ...rest }: CardProps) {
  const styles = useThemedStyles(makeStyles);
  const cardStyle = [styles.card, padded && styles.padded, style];

  if (!onPress) {
    return <View style={cardStyle}>{children}</View>;
  }

  return (
    <PressableScale
      role="button"
      // Cards are big, so they shrink less than buttons do.
      pressedScale={0.98}
      onPress={onPress}
      style={({ pressed }) => [cardStyle, pressed && styles.pressed]}
      {...rest}
    >
      {children}
    </PressableScale>
  );
}

const makeStyles = (t: Theme) =>
  ({
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.xl,
      borderWidth: 1,
      borderColor: t.colors.border,
      overflow: 'hidden',
    },
    padded: { padding: t.spacing.lg, gap: t.spacing.sm },
    pressed: { opacity: 0.85 },
  }) as const;
