import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Coordinates } from '@/lib/geo';
import { fromLatLng, regionAround, toLatLng, WORLD_REGION } from '@/lib/mapRegion';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, EmptyState, Screen, Text } from '@/ui';

import { getDraftLocation, useCaptureDraftStore, type CaptureDraft } from './captureDraftStore';
import { getDeviceLocation } from './deviceLocation';
import { useTargetSpot } from './hooks/useTargetSpot';

/** How long to wait for the phone's location before leaving the map on the world view. */
const CENTRE_ON_ME_TIMEOUT_MS = 5000;

/**
 * Full-screen map for fixing or adding the meal's location. The user drags the
 * pin or taps the map to move it, then confirms. The pin becomes the draft's
 * manual location, which wins over EXIF and device locations.
 */
export function CaptureLocationScreen() {
  const router = useRouter();
  const draft = useCaptureDraftStore((s) => s.draft);

  if (!draft) {
    return (
      <Screen>
        <EmptyState
          icon="photo-camera"
          title="No photo yet"
          message="Take a photo of your meal to start a new entry."
          action={<Button label="Go back" fullWidth onPress={() => router.back()} />}
        />
      </Screen>
    );
  }

  return <LocationPicker draft={draft} />;
}

function LocationPicker({ draft }: { draft: CaptureDraft }) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const setManualLocation = useCaptureDraftStore((s) => s.setManualLocation);
  const targetSpot = useTargetSpot();
  const mapRef = useRef<MapView>(null);

  const [initial] = useState<Coordinates | null>(() => {
    const location = getDraftLocation(draft, targetSpot);
    return location.status === 'found' ? location.location : null;
  });
  const [pin, setPin] = useState<Coordinates | null>(initial);
  const pinPlaced = useRef(initial !== null);
  const placePin = (coords: Coordinates) => {
    pinPlaced.current = true;
    setPin(coords);
  };

  // Nothing known yet: centre on the phone if it can tell us where it is.
  useEffect(() => {
    if (initial) return;
    let cancelled = false;
    void getDeviceLocation({ timeoutMs: CENTRE_ON_ME_TIMEOUT_MS }).then((coords) => {
      // Don't yank the map away from a pin the user has already dropped.
      if (cancelled || !coords || pinPlaced.current) return;
      mapRef.current?.animateToRegion(regionAround(coords));
    });
    return () => {
      cancelled = true;
    };
  }, [initial]);

  const confirm = () => {
    if (!pin) return;
    setManualLocation(draft.id, pin);
    router.back();
  };

  return (
    <View style={styles.root}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={initial ? regionAround(initial) : WORLD_REGION}
        onPress={(e) => placePin(fromLatLng(e.nativeEvent.coordinate))}
        toolbarEnabled={false}
        userInterfaceStyle={theme.scheme === 'dark' ? 'dark' : 'light'}
        aria-label="Map. Tap where you ate to place the pin."
      >
        {pin ? (
          <Marker
            coordinate={toLatLng(pin)}
            draggable
            onDragEnd={(e) => placePin(fromLatLng(e.nativeEvent.coordinate))}
            pinColor={theme.colors.primary}
            title="Meal location"
          />
        ) : null}
      </MapView>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.panel}>
        <Text color="textMuted" role="status">
          {pin ? 'Drag the pin or tap the map to move it.' : 'Tap the map where you ate.'}
        </Text>
        <Button
          label="Use this location"
          icon="check"
          fullWidth
          disabled={!pin}
          onPress={confirm}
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
