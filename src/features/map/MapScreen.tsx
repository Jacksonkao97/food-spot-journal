import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import MapView from 'react-native-maps';

import { useSpots } from '@/features/spots/hooks/useSpots';
import { formatVisitCount } from '@/features/spots/spotFormat';
import type { SpotSummary } from '@/features/spots/spot.schema';
import {
  fromLatLng,
  regionAround,
  regionForPoints,
  WORLD_REGION,
  type Region,
} from '@/lib/mapRegion';
import { mapAppearance, useTheme, useThemedStyles, type Theme } from '@/theme';
import { ADD_VISIT_CLEARANCE } from '@/features/navigation/TabBar';
import { Button, Card, EmptyState, Icon, IconButton, Screen, Text } from '@/ui';

import { ClusterMarker } from './components/ClusterMarker';
import { SpotMarker } from './components/SpotMarker';
import { SpotPreviewCard } from './components/SpotPreviewCard';
import { useSpotMarkers } from './hooks/useSpotMarkers';
import { hasLocationPermission, locateMe } from './locateMe';

/** The Map tab, and the app's home screen: every spot as a marker, clustered when zoomed out. */
export function MapScreen() {
  const spots = useSpots();

  if (spots.isError) {
    return (
      <Screen>
        <EmptyState
          icon="error-outline"
          title="Couldn't load your spots"
          message="Something went wrong reading your journal."
          action={<Button label="Try again" fullWidth onPress={() => void spots.refetch()} />}
        />
      </Screen>
    );
  }

  // Local SQLite answers in milliseconds; wait so the map can open on the spots.
  if (!spots.data) return <Screen>{null}</Screen>;

  return <SpotMap spots={spots.data} />;
}

type Notice = { message: string; openSettings?: boolean };

function SpotMap({ spots }: { spots: SpotSummary[] }) {
  const router = useRouter();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const mapRef = useRef<MapView>(null);

  const [initialRegion] = useState<Region>(() => regionForPoints(spots) ?? WORLD_REGION);
  const [region, setRegion] = useState(initialRegion);
  const { markers, index } = useSpotMarkers(spots, region);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Looked up on every render so the card shows fresh figures, and closes if the spot is deleted.
  const selected = spots.find((s) => s.id === selectedId) ?? null;

  const [showsUser, setShowsUser] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const animateTo = (target: Region) => mapRef.current?.animateToRegion(target);

  // Show the blue dot if location is already allowed. Never asks on its own.
  useEffect(() => {
    let cancelled = false;
    void hasLocationPermission().then((granted) => {
      if (!cancelled) setShowsUser(granted);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The first spot was just saved while the map sat on the world view: fly to it.
  const hadSpots = useRef(spots.length > 0);
  useEffect(() => {
    if (hadSpots.current || spots.length === 0) return;
    hadSpots.current = true;
    const target = regionForPoints(spots);
    if (target) animateTo(target);
  }, [spots]);

  const centreOnMe = async () => {
    setLocating(true);
    setNotice(null);
    const result = await locateMe();
    setLocating(false);

    if (result.status === 'found') {
      setShowsUser(true);
      animateTo(regionAround(result.location));
    } else if (result.status === 'denied') {
      setNotice(
        result.canAskAgain
          ? { message: 'Allow location access to centre the map on you.' }
          : { message: 'Location access is off for Food Spot Journal.', openSettings: true },
      );
    } else {
      setNotice({ message: "Couldn't find your location. Check that location is turned on." });
    }
  };

  return (
    <View style={styles.root}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        onRegionChangeComplete={setRegion}
        onPress={(e) => {
          // iOS also reports marker taps here.
          if (e.nativeEvent.action !== 'marker-press') setSelectedId(null);
        }}
        showsUserLocation={showsUser}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        {...mapAppearance(theme)}
        aria-label="Map of your food spots"
      >
        {markers.map((marker) =>
          marker.kind === 'cluster' ? (
            <ClusterMarker
              key={marker.key}
              coordinate={marker.coordinate}
              count={marker.count}
              onPress={() =>
                animateTo(index.expansionRegion(marker.clusterId, fromLatLng(marker.coordinate)))
              }
            />
          ) : (
            <SpotMarker
              key={marker.key}
              identifier={marker.spot.id}
              coordinate={marker.coordinate}
              selected={marker.spot.id === selectedId}
              onPress={() => setSelectedId(marker.spot.id)}
              aria-label={`${marker.spot.name}, ${formatVisitCount(marker.spot.visitCount)}`}
            />
          ),
        )}
      </MapView>

      <View style={styles.top} pointerEvents="box-none">
        {spots.length === 0 ? (
          <Card>
            <Text variant="heading" role="heading">
              No spots yet
            </Text>
            <Text color="textMuted">
              Tap Add Visit to log your first meal. Every spot you try shows up here as a pin.
            </Text>
          </Card>
        ) : null}
        {notice ? (
          <View style={styles.notice}>
            <Icon name="location-off" size={18} color={theme.colors.warning} />
            <Text role="alert" variant="caption" style={styles.noticeText}>
              {notice.message}
            </Text>
            {notice.openSettings ? (
              <Button
                label="Settings"
                variant="ghost"
                size="compact"
                onPress={() => void Linking.openSettings()}
              />
            ) : null}
            <IconButton icon="close" aria-label="Dismiss" onPress={() => setNotice(null)} />
          </View>
        ) : null}
      </View>

      <View style={styles.bottom} pointerEvents="box-none">
        <IconButton
          icon="my-location"
          aria-label="Centre on me"
          aria-busy={locating}
          disabled={locating}
          onPress={() => void centreOnMe()}
          variant="outlined"
          style={styles.centreButton}
        />
        {selected ? (
          <SpotPreviewCard
            spot={selected}
            onOpen={() => router.push({ pathname: '/spot/[id]', params: { id: selected.id } })}
            onClose={() => setSelectedId(null)}
          />
        ) : null}
      </View>
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { flex: 1, backgroundColor: t.colors.background },
    top: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      padding: t.spacing.lg,
      gap: t.spacing.sm,
    },
    // Breeze notice pill over the map.
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
      paddingLeft: t.spacing.lg,
      paddingRight: t.spacing.xs,
      borderRadius: t.radius.xl,
      backgroundColor: t.colors.surfaceMuted,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    noticeText: { flex: 1 },
    bottom: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: t.spacing.lg,
      // Clear the floating "Add Visit" button above the tab bar.
      paddingBottom: ADD_VISIT_CLEARANCE + t.spacing.sm,
      gap: t.spacing.md,
    },
    centreButton: {
      alignSelf: 'flex-end',
      width: 44,
      height: 44,
      elevation: 3,
      shadowColor: t.colors.shadow,
      shadowOpacity: 0.15,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
  }) as const;
