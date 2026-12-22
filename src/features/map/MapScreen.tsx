import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import MapView from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCurrentLocation } from '@/features/capture/hooks/useCurrentLocation';
import { useSpots } from '@/features/spots/hooks/useSpots';
import { formatVisitCount } from '@/features/spots/spotFormat';
import type { SpotSummary } from '@/features/spots/spot.schema';
import { filterSpots, MAP_FILTERS, searchSpots, type MapFilter } from '@/features/spots/spotSearch';
import {
  fromLatLng,
  regionAround,
  regionForPoints,
  WORLD_REGION,
  type Region,
} from '@/lib/mapRegion';
import { fontFamilies, mapAppearance, useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Card, EmptyState, Icon, IconButton, Screen, Text } from '@/ui';

import { ClusterMarker } from './components/ClusterMarker';
import { SpotMarker } from './components/SpotMarker';
import { SpotPreviewCard } from './components/SpotPreviewCard';
import { useSpotMarkers } from './hooks/useSpotMarkers';
import { hasLocationPermission, locateMe } from './locateMe';

/**
 * The Map tab: every spot as a photo pin, clustered when zoomed out, with search and filter
 * chips on top. It opens on where the phone is, or on the spots when that isn't known.
 * Opened as `/map?spotId=…` (a spot page's Map button), that spot is picked.
 */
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
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const { spotId } = useLocalSearchParams<{ spotId?: string }>();
  const here = useCurrentLocation();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<MapFilter>('all');
  const shown = useMemo(
    () => searchSpots(filterSpots(spots, filter, new Date()), query),
    [spots, filter, query],
  );

  const [initialRegion] = useState<Region>(() => {
    const target = spotId ? spots.find((s) => s.id === spotId) : undefined;
    const start = target ?? here;
    return start ? regionAround(start) : (regionForPoints(spots) ?? WORLD_REGION);
  });
  const [region, setRegion] = useState(initialRegion);
  const { markers, index } = useSpotMarkers(shown, region);

  const [selectedId, setSelectedId] = useState<string | null>(spotId ?? null);
  // Looked up on every render so the card shows fresh figures, and closes if the spot is deleted.
  const selected = spots.find((s) => s.id === selectedId) ?? null;

  // A spot page's Map button: pick that spot and fly to it, even when the tab was already open.
  const [handledSpotId, setHandledSpotId] = useState(spotId);
  if (spotId && spotId !== handledSpotId) {
    setHandledSpotId(spotId);
    setSelectedId(spotId);
    setFilter('all');
    setQuery('');
  }
  const flyTo = spotId ? spots.find((s) => s.id === spotId) : undefined;
  const flyLat = flyTo?.lat;
  const flyLng = flyTo?.lng;

  const openDirections = (spot: SpotSummary) => {
    const destination = `${spot.lat},${spot.lng}`;
    const url =
      Platform.OS === 'ios'
        ? `https://maps.apple.com/?daddr=${destination}`
        : `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
    void Linking.openURL(url).catch(() => undefined);
  };

  const [showsUser, setShowsUser] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  // True once the map is somewhere on purpose, so a late location fix doesn't move it away.
  const placed = useRef(Boolean(spotId) || here !== null);
  const animateTo = (target: Region) => {
    placed.current = true;
    mapRef.current?.animateToRegion(target);
  };
  const selectSpot = (id: string) => {
    placed.current = true;
    setSelectedId(id);
  };

  useEffect(() => {
    if (flyLat === undefined || flyLng === undefined) return;
    animateTo(regionAround({ lat: flyLat, lng: flyLng }));
  }, [spotId, flyLat, flyLng]);

  // The map opened before the phone's location was known: go there when it arrives.
  useEffect(() => {
    if (!here || placed.current) return;
    animateTo(regionAround(here));
  }, [here]);

  // Show the blue dot if location is already allowed. The app asks when it opens, not here.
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
        onPanDrag={() => {
          placed.current = true;
        }}
        onPress={(e) => {
          // iOS also reports marker taps here.
          if (e.nativeEvent.action !== 'marker-press') setSelectedId(null);
        }}
        showsUserLocation={showsUser || here !== null}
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
              spot={marker.spot}
              coordinate={marker.coordinate}
              selected={marker.spot.id === selectedId}
              onPress={() => selectSpot(marker.spot.id)}
              aria-label={`${marker.spot.name}, ${formatVisitCount(marker.spot.visitCount)}`}
            />
          ),
        )}
      </MapView>

      <View style={[styles.top, { paddingTop: insets.top + 12 }]} pointerEvents="box-none">
        <View style={styles.searchRow}>
          <View style={styles.search}>
            <Icon name="search" size={20} color={theme.colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Find a spot or a street"
              placeholderTextColor={theme.colors.textMuted}
              aria-label="Find a spot or a street"
              returnKeyType="search"
              style={styles.searchInput}
            />
            {query ? (
              <IconButton icon="close" aria-label="Clear search" onPress={() => setQuery('')} />
            ) : null}
          </View>
          <IconButton
            icon="my-location"
            aria-label="Centre on me"
            aria-busy={locating}
            disabled={locating}
            onPress={() => void centreOnMe()}
            style={styles.roundButton}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          keyboardShouldPersistTaps="handled"
        >
          {MAP_FILTERS.map((chip) => {
            const on = chip.value === filter;
            return (
              <Pressable
                key={chip.value}
                role="button"
                aria-selected={on}
                aria-label={chip.label}
                onPress={() => setFilter(chip.value)}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text variant="labelMedium" color={on ? 'onInverseSurface' : 'text'}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {spots.length === 0 ? (
          <Card>
            <Text variant="heading" role="heading">
              No spots yet
            </Text>
            <Text color="textMuted">
              Tap + to add your first meal. Every spot you try shows up here as a pin.
            </Text>
          </Card>
        ) : shown.length === 0 ? (
          <View style={styles.notice}>
            <Icon name="search-off" size={18} color={theme.colors.textMuted} />
            <Text role="alert" variant="caption" style={styles.noticeText}>
              No spots match. Try another name or filter.
            </Text>
          </View>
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
        {selected ? (
          <SpotPreviewCard
            spot={selected}
            here={here}
            onDirections={() => openDirections(selected)}
            onOpen={() => router.push({ pathname: '/spot/[id]', params: { id: selected.id } })}
            onClose={() => setSelectedId(null)}
          />
        ) : null}
      </View>
    </View>
  );
}

const SHADOW = {
  elevation: 3,
  shadowOpacity: 0.08,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 4 },
};

const makeStyles = (t: Theme) =>
  ({
    root: { flex: 1, backgroundColor: t.colors.background },
    top: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      paddingHorizontal: t.spacing.lg,
      gap: t.spacing.sm + 2,
    },
    searchRow: { flexDirection: 'row', gap: t.spacing.sm },
    search: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm + 2,
      height: 48,
      paddingLeft: t.spacing.lg,
      paddingRight: t.spacing.xs,
      borderRadius: 24,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      shadowColor: t.colors.shadow,
      ...SHADOW,
    },
    searchInput: {
      flex: 1,
      minHeight: 44,
      color: t.colors.text,
      fontFamily: fontFamilies['400'],
      fontSize: 15,
    },
    roundButton: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
      shadowColor: t.colors.shadow,
      ...SHADOW,
    },
    chips: { gap: 6 },
    chip: {
      height: 34,
      paddingHorizontal: t.spacing.md,
      borderRadius: 17,
      justifyContent: 'center',
      backgroundColor: t.colors.surface,
      borderWidth: 1,
      borderColor: t.colors.border,
    },
    chipOn: { backgroundColor: t.colors.inverseSurface, borderColor: t.colors.inverseSurface },
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
      minHeight: 44,
      paddingLeft: t.spacing.lg,
      paddingRight: t.spacing.xs,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.surface,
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
      paddingBottom: t.spacing.lg,
      gap: t.spacing.md,
    },
  }) as const;
