import { Image } from 'expo-image';
import { View } from 'react-native';

import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon } from '@/ui';

import { photoUri } from '../photoStorage';

export type PhotoThumbnailProps = {
  /** The stored photo's relative path, or null to show a placeholder. */
  localPath: string | null;
  /** Width and height in dp. */
  size: number;
  /** Describes the photo for screen readers. */
  'aria-label': string;
};

/** A square, rounded photo from app storage, or a plate icon when there is none. */
export function PhotoThumbnail({ localPath, size, 'aria-label': label }: PhotoThumbnailProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const box = { width: size, height: size };

  if (!localPath) {
    return (
      <View style={[styles.photo, styles.placeholder, box]}>
        <Icon name="restaurant" size={Math.round(size * 0.4)} color={theme.colors.textMuted} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: photoUri(localPath) }}
      style={[styles.photo, box]}
      contentFit="cover"
      accessibilityLabel={label}
    />
  );
}

const makeStyles = (t: Theme) =>
  ({
    photo: { borderRadius: t.radius.md },
    placeholder: {
      backgroundColor: t.colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
  }) as const;
