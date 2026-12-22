import { Image } from 'expo-image';
import { View } from 'react-native';

import { useLatestSpotPhoto } from '@/features/entries/hooks/useEntries';
import { photoUri } from '@/features/photos/photoStorage';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon } from '@/ui';

/** A spot's latest meal as a small rounded square, or a shop icon when it has none. */
export function SpotPhoto({ spotId, size }: { spotId: string; size: number }) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { data: photo } = useLatestSpotPhoto(spotId);
  const box = { width: size, height: size };
  return photo ? (
    <Image
      source={{ uri: photoUri(photo.localPath) }}
      style={[styles.photo, box]}
      contentFit="cover"
    />
  ) : (
    <View style={[styles.photo, styles.placeholder, box]}>
      <Icon name="storefront" size={size * 0.5} color={theme.colors.textMuted} />
    </View>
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
