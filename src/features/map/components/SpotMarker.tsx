import { View } from 'react-native';
import { Marker } from 'react-native-maps';

import type { LatLng } from '@/lib/mapRegion';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon } from '@/ui';

export type SpotMarkerProps = {
  identifier: string;
  coordinate: LatLng;
  selected: boolean;
  onPress: () => void;
  'aria-label': string;
};

const SIZE = 32;

/** Breeze spot pin: a round primary marker with a restaurant icon, ringed so it reads on any tile. */
export function SpotMarker({
  identifier,
  coordinate,
  selected,
  onPress,
  'aria-label': label,
}: SpotMarkerProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Marker
      identifier={identifier}
      coordinate={coordinate}
      anchor={{ x: 0.5, y: 0.5 }}
      onPress={onPress}
      stopPropagation
      aria-label={label}
    >
      <View style={[styles.pin, selected && styles.selected]}>
        <Icon name="restaurant" size={selected ? 20 : 16} color={theme.colors.onPrimary} />
      </View>
    </Marker>
  );
}

const makeStyles = (t: Theme) =>
  ({
    pin: {
      width: SIZE,
      height: SIZE,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.primary,
      borderWidth: 2,
      borderColor: t.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // The open spot grows and takes a text-coloured ring.
    selected: { width: SIZE + 10, height: SIZE + 10, borderColor: t.colors.text },
  }) as const;
