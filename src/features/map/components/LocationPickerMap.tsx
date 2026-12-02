import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getDeviceLocation } from '@/features/capture/deviceLocation';
import type { Coordinates } from '@/lib/geo';
import { fromLatLng, regionAround, toLatLng, WORLD_REGION } from '@/lib/mapRegion';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Text } from '@/ui';

/** How long to wait for the phone's location before leaving the map on the world view. */
const CENTRE_ON_ME_TIMEOUT_MS = 5000;

export type LocationPickerMapProps = {
  /** Where the pin starts, or `null` to start without one. */
  initial: Coordinates | null;
  onConfirm: (location: Coordinates) => void;
  confirmLabel?: string;
  /** The pin's name, for screen readers. */
  pinTitle?: string;
};

/**
 * A full-size map for placing a pin: drag it or tap the map to move it, then
 * confirm. With no starting pin, the map centres on the phone when it can.
 * Used by the capture flow's location screen and the edit screens.
 */
export function LocationPickerMap({
  initial,
  onConfirm,
  confirmLabel = 'Use this location',
  pinTitle = 'Meal location',
}: LocationPickerMapProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const mapRef = useRef<MapView>(null);

  const [start] = useState(initial);
  const [pin, setPin] = useState<Coordinates | null>(start);
  const pinPlaced = useRef(start !== null);
  const placePin = (coords: Coordinates) => {
    pinPlaced.current = true;
    setPin(coords);
  };

  // Nothing known yet: centre on the phone if it can tell us where it is.
  useEffect(() => {
    if (start) return;
    let cancelled = false;
    void getDeviceLocation({ timeoutMs: CENTRE_ON_ME_TIMEOUT_MS }).then((coords) => {
      // Don't yank the map away from a pin the user has already dropped.
      if (cancelled || !coords || pinPlaced.current) return;
      mapRef.current?.animateToRegion(regionAround(coords));
    });
    return () => {
      cancelled = true;
    };
  }, [start]);

  return (
    <View style={styles.root}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={start ? regionAround(start) : WORLD_REGION}
        onPress={(e) => placePin(fromLatLng(e.nativeEvent.coordinate))}
        toolbarEnabled={false}
        userInterfaceStyle={theme.scheme === 'dark' ? 'dark' : 'light'}
        aria-label={`Map. Tap to place the ${pinTitle.toLowerCase()} pin.`}
      >
        {pin ? (
          <Marker
            coordinate={toLatLng(pin)}
            draggable
            onDragEnd={(e) => placePin(fromLatLng(e.nativeEvent.coordinate))}
            pinColor={theme.colors.primary}
            title={pinTitle}
          />
        ) : null}
      </MapView>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.panel}>
        <Text color="textMuted" role="status">
          {pin ? 'Drag the pin or tap the map to move it.' : 'Tap the map to place the pin.'}
        </Text>
        <Button
          label={confirmLabel}
          icon="check"
          fullWidth
          disabled={!pin}
          onPress={() => pin && onConfirm(pin)}
        />
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { flex: 1, backgroundColor: t.colors.background },
    map: { flex: 1 },
    panel: {
      padding: t.spacing.lg,
      gap: t.spacing.md,
      backgroundColor: t.colors.background,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
    },
  }) as const;
