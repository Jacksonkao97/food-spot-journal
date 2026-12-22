import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getDeviceLocation } from '@/features/capture/deviceLocation';
import type { Coordinates } from '@/lib/geo';
import { fromLatLng, regionAround, toLatLng, WORLD_REGION } from '@/lib/mapRegion';
import { mapAppearance, useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Icon, Text } from '@/ui';

import { placeFromPoi } from '../poi';

/** How long to wait for the phone's location before leaving the map on the world view. */
const CENTRE_ON_ME_TIMEOUT_MS = 5000;

export type LocationPickerMapProps = {
  /** Where the pin starts, or `null` to start without one. */
  initial: Coordinates | null;
  /** `placeName` is the store the user tapped to place the pin, if they did. */
  onConfirm: (location: Coordinates, placeName: string | null) => void;
  confirmLabel?: string;
  /** The pin's name, for screen readers. */
  pinTitle?: string;
};

/**
 * A full-size map for placing a pin: drag it, tap the map or tap a store on it to
 * move it, then confirm. With no starting pin, the map centres on the phone when it can.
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
  const [placeName, setPlaceName] = useState<string | null>(null);
  const placePin = (coords: Coordinates, name: string | null = null) => {
    pinPlaced.current = true;
    setPin(coords);
    setPlaceName(name);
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
        onPoiClick={(e) => {
          const place = placeFromPoi(e);
          placePin(place.location, place.name);
        }}
        toolbarEnabled={false}
        {...mapAppearance(theme)}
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
      <View style={styles.hint} pointerEvents="none">
        <Icon name="pan-tool" size={16} color={theme.colors.textMuted} />
        <Text variant="labelMedium" role="status">
          {pin ? 'Drag the pin or tap the map to move it.' : 'Tap the map to place the pin.'}
        </Text>
      </View>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.panel}>
        <View style={styles.selected}>
          <Text variant="labelSmall" color="textMuted">
            Selected Location
          </Text>
          <Text variant="heading" tabular>
            {placeName ?? (pin ? `${pin.lat.toFixed(4)}, ${pin.lng.toFixed(4)}` : 'No pin yet')}
          </Text>
        </View>
        <Button
          label={confirmLabel}
          icon="check"
          fullWidth
          disabled={!pin}
          onPress={() => pin && onConfirm(pin, placeName)}
        />
      </SafeAreaView>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { flex: 1, backgroundColor: t.colors.background },
    map: { flex: 1 },
    // Breeze floating hint pill over the map.
    hint: {
      position: 'absolute',
      top: t.spacing.lg,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.sm,
      borderRadius: t.radius.pill,
      backgroundColor: t.colors.surfaceMuted,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    // Bottom sheet with the chosen coordinates.
    panel: {
      marginTop: -t.radius.xl,
      padding: t.spacing.lg,
      gap: t.spacing.lg,
      backgroundColor: t.colors.surface,
      borderTopLeftRadius: t.radius.xl,
      borderTopRightRadius: t.radius.xl,
      borderTopWidth: 1,
      borderColor: t.colors.border,
    },
    selected: { gap: t.spacing.xs },
  }) as const;
