import { View } from 'react-native';

import { useThemedStyles, type ColorToken, type Theme } from '@/theme';

import { Text } from './Text';

export type BadgeProps = {
  label: string;
  /** Text colour. Breeze tints badges with an accent ("Top Rated" in sage). */
  color?: ColorToken;
};

/** A small pill label, usually over a photo corner. */
export function Badge({ label, color = 'text' }: BadgeProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.badge}>
      <Text variant="labelSmall" color={color} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    badge: {
      alignSelf: 'flex-start',
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.background,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
  }) as const;
