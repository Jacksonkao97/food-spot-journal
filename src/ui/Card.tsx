import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { useThemedStyles, type Theme } from '@/theme';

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
    <Pressable
      role="button"
      onPress={onPress}
      style={({ pressed }) => [cardStyle, pressed && styles.pressed]}
      {...rest}
    >
      {children}
    </Pressable>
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
