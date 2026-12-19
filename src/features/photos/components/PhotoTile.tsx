import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, PressableScale, Text } from '@/ui';

import { photoUri } from '../photoStorage';

export type PhotoTileProps = {
  /** The stored photo's relative path, or null for a plate placeholder. */
  localPath: string | null;
  title: string;
  subtitle: string;
  /** The star rating chip in the top left. */
  rating?: number;
  /** A coral badge in the top right, such as "New spot" or "Visit ×3". */
  badge?: string;
  height: number;
  onPress: () => void;
  'aria-label': string;
  style?: StyleProp<ViewStyle>;
};

/** A meal photo with its rating, an optional badge and the dish and spot across the bottom. */
export function PhotoTile({
  localPath,
  title,
  subtitle,
  rating,
  badge,
  height,
  onPress,
  'aria-label': label,
  style,
}: PhotoTileProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <PressableScale
      role="button"
      pressedScale={0.98}
      aria-label={label}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { height }, pressed && styles.pressed, style]}
    >
      {localPath ? (
        <Image source={{ uri: photoUri(localPath) }} style={styles.photo} contentFit="cover" />
      ) : (
        <View style={[styles.photo, styles.placeholder]}>
          <Icon name="restaurant" size={36} color={theme.colors.textMuted} />
        </View>
      )}
      {rating !== undefined ? (
        <View style={[styles.chip, styles.rating]}>
          <Text variant="labelSmall" tabular>
            ★ {rating}
          </Text>
        </View>
      ) : null}
      {badge ? (
        <View style={[styles.chip, styles.badge]}>
          <Text variant="labelSmall" color="onAccent">
            {badge}
          </Text>
        </View>
      ) : null}
      <View style={styles.caption}>
        <Text variant="heading" color="onCamera" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" color="onCamera" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
    </PressableScale>
  );
}

const makeStyles = (t: Theme) =>
  ({
    tile: { borderRadius: t.radius.xl, overflow: 'hidden', backgroundColor: t.colors.surfaceMuted },
    pressed: { opacity: 0.85 },
    photo: { ...StyleSheetFill },
    placeholder: { alignItems: 'center', justifyContent: 'center' },
    chip: {
      position: 'absolute',
      top: t.spacing.sm + 2,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: t.radius.pill,
    },
    rating: { left: t.spacing.sm + 2, backgroundColor: t.colors.surface },
    badge: { right: t.spacing.sm + 2, backgroundColor: t.colors.accent },
    caption: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: t.spacing.md,
      paddingTop: t.spacing.sm,
      paddingBottom: t.spacing.md,
      backgroundColor: t.colors.photoScrim,
    },
  }) as const;

const StyleSheetFill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
