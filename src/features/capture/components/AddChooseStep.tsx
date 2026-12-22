import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import type { SpotSummary } from '@/features/spots/spot.schema';
import type { Coordinates } from '@/lib/geo';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, Text } from '@/ui';

import { sheetSpotMeta, type SheetSpot } from '../addSheetSpots';
import type { NewSpotPick } from '../captureDraftStore';
import { CameraOffNotice } from './CameraOffNotice';
import { NewSpotMap } from './NewSpotMap';
import { SpotPhoto } from './SpotPhoto';
import { VisitedSpotsModal } from './VisitedSpotsModal';

export type AddChooseStepProps = {
  /** Opened from a spot's "Add another visit": the spot is fixed and the picker is hidden. */
  locked: boolean;
  /** The fixed spot, once it has loaded. */
  lockedSpot: SpotSummary | null;
  spots: readonly SheetSpot[];
  /** The highlighted spot, or `new` for "New spot". */
  selected: string | 'new' | null;
  onSelectSpot: (spotId: string) => void;
  onSelectNewSpot: () => void;
  /** The new spot's pin; the map shows while "New spot" is picked. */
  newSpot: NewSpotPick;
  onPlaceNewSpot: (location: Coordinates, name: string | null) => void;
  onTakePhoto: () => void;
  onPickPhoto: () => void;
  pickingPhoto: boolean;
  galleryError: string | null;
  /** Set after the user refused the camera. */
  cameraOff: { canAskAgain: boolean } | null;
};

/** The add drawer before the photo: where you ate, then the camera or the gallery. */
export function AddChooseStep({
  locked,
  lockedSpot,
  spots,
  selected,
  onSelectSpot,
  onSelectNewSpot,
  newSpot,
  onPlaceNewSpot,
  onTakePhoto,
  onPickPhoto,
  pickingPhoto,
  galleryError,
  cameraOff,
}: AddChooseStepProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [choosingVisited, setChoosingVisited] = useState(false);
  const selectedSpot = spots.find((spot) => spot.id === selected) ?? null;

  return (
    <View style={styles.root}>
      <ScrollView style={styles.scroller} contentContainerStyle={styles.content}>
        <Text variant="headline" role="heading">
          {locked ? 'Add a visit' : 'Add a meal'}
        </Text>

        {locked ? (
          lockedSpot ? (
            <View style={styles.lockedRow}>
              <SpotPhoto spotId={lockedSpot.id} size={44} />
              <View style={styles.fill}>
                <Text variant="heading" numberOfLines={1}>
                  {lockedSpot.name}
                </Text>
                <Text variant="caption" color="textMuted">
                  This will be visit {lockedSpot.visitCount + 1}
                </Text>
              </View>
              <Icon name="check" size={22} color={theme.colors.primary} />
            </View>
          ) : null
        ) : (
          <View style={styles.section}>
            <Text variant="labelMedium">Where did you eat?</Text>
            {spots.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.spotScroller}
              >
                <View
                  role="radiogroup"
                  aria-label="Your spots, nearest first"
                  style={styles.spotRow}
                >
                  {spots.map((spot) => (
                    <SpotCard
                      key={spot.id}
                      spot={spot}
                      selected={selected === spot.id}
                      onPress={() => onSelectSpot(spot.id)}
                    />
                  ))}
                </View>
              </ScrollView>
            ) : null}
            <Pressable
              role="button"
              aria-label="Choose a visited spot"
              aria-disabled={spots.length === 0}
              disabled={spots.length === 0}
              onPress={() => setChoosingVisited(true)}
              style={({ pressed }) => [
                styles.newSpot,
                spots.length === 0 && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.mapIcon}>
                <Icon name="storefront" size={22} color={theme.colors.primary} />
              </View>
              <View style={styles.fill}>
                <Text variant="heading">Choose a visited spot</Text>
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {spots.length === 0
                    ? 'Your spots show up here after your first meal'
                    : selectedSpot
                      ? `Picked: ${selectedSpot.name}`
                      : 'Search all the spots in your journal'}
                </Text>
              </View>
              <Icon name="chevron-right" size={22} color={theme.colors.textMuted} />
            </Pressable>
            <Pressable
              role="radio"
              aria-checked={selected === 'new'}
              aria-label="New spot, pin on map, starts at your location"
              onPress={onSelectNewSpot}
              style={[styles.newSpot, selected === 'new' && styles.selected]}
            >
              <View style={styles.mapIcon}>
                <Icon name="add-location-alt" size={22} color={theme.colors.primary} />
              </View>
              <View style={styles.fill}>
                <Text variant="heading">New spot · pin on map</Text>
                <Text variant="caption" color="textMuted">
                  Starts at your location
                </Text>
              </View>
              {selected === 'new' ? (
                <Icon name="check" size={22} color={theme.colors.primary} />
              ) : null}
            </Pressable>
            {selected === 'new' ? (
              <NewSpotMap
                pin={newSpot.pin}
                placed={newSpot.placed}
                placeName={newSpot.name}
                spots={spots}
                onPlace={onPlaceNewSpot}
                onSelectSpot={onSelectSpot}
              />
            ) : null}
            <VisitedSpotsModal
              visible={choosingVisited}
              spots={spots}
              selectedId={selectedSpot?.id ?? null}
              onSelect={onSelectSpot}
              onClose={() => setChoosingVisited(false)}
            />
          </View>
        )}
      </ScrollView>

      <View style={styles.sources}>
        <Pressable
          role="button"
          aria-label="Take a photo"
          onPress={onTakePhoto}
          style={({ pressed }) => [styles.source, styles.camera, pressed && styles.pressed]}
        >
          <View style={[styles.sourceIcon, styles.cameraIcon]}>
            <Icon name="photo-camera" size={24} color={theme.colors.onPrimary} />
          </View>
          <View>
            <Text variant="heading" color="onPrimary">
              Take a photo
            </Text>
            <Text variant="caption" color="onPrimary">
              Uses your location
            </Text>
          </View>
        </Pressable>
        <Pressable
          role="button"
          aria-label="Choose from gallery"
          aria-busy={pickingPhoto}
          disabled={pickingPhoto}
          onPress={onPickPhoto}
          style={({ pressed }) => [styles.source, styles.gallery, pressed && styles.pressed]}
        >
          <View style={[styles.sourceIcon, styles.galleryIcon]}>
            <Icon name="photo-library" size={24} color={theme.colors.primary} />
          </View>
          <View>
            <Text variant="heading">From gallery</Text>
            <Text variant="caption" color="textMuted">
              From your photos
            </Text>
          </View>
        </Pressable>
      </View>
      {cameraOff ? <CameraOffNotice canAskAgain={cameraOff.canAskAgain} /> : null}
      {galleryError ? (
        <Text variant="caption" color="danger" role="alert">
          {galleryError}
        </Text>
      ) : null}
    </View>
  );
}

function SpotCard({
  spot,
  selected,
  onPress,
}: {
  spot: SheetSpot;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useThemedStyles(makeStyles);
  const meta = sheetSpotMeta(spot);
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={`${spot.name}, ${meta}`}
      onPress={onPress}
      style={[styles.spotCard, selected && styles.selected]}
    >
      <SpotPhoto spotId={spot.id} size={40} />
      <View style={styles.fill}>
        <Text variant="labelMedium" numberOfLines={1}>
          {spot.name}
        </Text>
        <Text variant="labelSmall" color={selected ? 'primary' : 'textMuted'} numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </Pressable>
  );
}

const makeStyles = (t: Theme) =>
  ({
    // The photo buttons stay in view on a short phone; what's above them scrolls.
    root: { flexShrink: 1, gap: t.spacing.lg, paddingTop: t.spacing.xs },
    // As wide as the sheet, so the row of spots can scroll to its edges.
    scroller: { flexGrow: 0, marginHorizontal: -t.spacing.lg },
    content: { gap: t.spacing.lg, paddingHorizontal: t.spacing.lg },
    fill: { flex: 1, minWidth: 0 },
    section: { gap: t.spacing.sm + 2 },
    spotScroller: { marginHorizontal: -t.spacing.lg },
    spotRow: { flexDirection: 'row', gap: t.spacing.sm, paddingHorizontal: t.spacing.lg },
    spotCard: {
      width: 176,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
      padding: t.spacing.sm,
      borderRadius: t.radius.lg + 2,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    selected: { borderWidth: 2, borderColor: t.colors.primary },
    newSpot: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      padding: t.spacing.sm,
      paddingRight: t.spacing.md,
      borderRadius: t.radius.lg + 2,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    mapIcon: {
      width: 56,
      height: 44,
      borderRadius: t.radius.md,
      backgroundColor: t.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    lockedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      padding: t.spacing.sm + 2,
      paddingRight: t.spacing.md,
      borderRadius: t.radius.lg + 2,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    sources: { flexDirection: 'row', gap: t.spacing.sm + 2 },
    source: {
      flex: 1,
      height: 116,
      padding: t.spacing.md + 2,
      borderRadius: t.radius.xl + 2,
      justifyContent: 'space-between',
    },
    camera: { backgroundColor: t.colors.primary },
    gallery: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.border },
    sourceIcon: {
      width: 44,
      height: 44,
      borderRadius: t.radius.md + 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cameraIcon: { backgroundColor: t.colors.primaryRaised },
    galleryIcon: { backgroundColor: t.colors.primarySoft },
    pressed: { opacity: 0.85 },
    disabled: { opacity: 0.45 },
  }) as const;
