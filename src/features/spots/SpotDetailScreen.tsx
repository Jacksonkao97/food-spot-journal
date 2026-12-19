import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCurrentLocation } from '@/features/capture/hooks/useCurrentLocation';
import { EntryCard } from '@/features/entries/components/EntryCard';
import type { EntryWithDetails } from '@/features/entries/entry.schema';
import { useSpotEntries } from '@/features/entries/hooks/useEntries';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import {
  Button,
  Card,
  confirmDestructive,
  EmptyState,
  Icon,
  IconButton,
  Menu,
  Screen,
  showSnackbar,
  Text,
} from '@/ui';

import { SpotHeader } from './components/SpotHeader';
import { useDeleteSpot, useSpot } from './hooks/useSpots';
import type { SpotSummary } from './spot.schema';
import { formatVisitCount } from './spotFormat';

/**
 * A spot's page: its photos, name and stats, every meal you've had there (newest first),
 * and at the bottom "Map" (the Map tab with this spot picked) and "Add another visit"
 * (the add drawer with this spot fixed). The ⋯ menu edits, shares or deletes the spot.
 */
export function SpotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const spot = useSpot(id);
  const visits = useSpotEntries(id);
  const here = useCurrentLocation();

  const renderItem = useCallback(
    ({ item }: { item: EntryWithDetails }) => (
      <View style={styles.item}>
        <EntryCard
          entry={item}
          variant="spot"
          onPress={() => router.push({ pathname: '/entry/[id]', params: { id: item.id } })}
        />
      </View>
    ),
    [router, styles.item],
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (spot.isError || visits.isError) {
    return (
      <Screen>
        <BackButton onPress={back} />
        <EmptyState
          icon="error-outline"
          title="Couldn't load this spot"
          message="Something went wrong reading your meals. Try closing and reopening the app."
        />
      </Screen>
    );
  }

  // Reading the local database takes a moment at most, so there's no spinner.
  if (spot.data === undefined || visits.data === undefined) {
    return <Screen padded={false}>{null}</Screen>;
  }

  if (spot.data === null) {
    return (
      <Screen>
        <BackButton onPress={back} />
        <EmptyState icon="storefront" title="Spot not found" message="It may have been deleted." />
      </Screen>
    );
  }

  const spotId = spot.data.id;
  return (
    <View style={styles.root}>
      <FlatList
        data={visits.data}
        keyExtractor={(entry) => entry.id}
        renderItem={renderItem}
        ListHeaderComponent={<SpotHeader spot={spot.data} visits={visits.data} here={here} />}
        ListHeaderComponentStyle={styles.header}
        ListEmptyComponent={<NoVisits />}
        contentContainerStyle={styles.content}
      />

      <View style={[styles.topBar, { top: insets.top + 12 }]} pointerEvents="box-none">
        <BackButton onPress={back} />
        <SpotMenu spot={spot.data} onDeleted={back} />
      </View>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
        <Button
          label="Map"
          icon="place"
          variant="secondary"
          onPress={() => router.navigate({ pathname: '/map', params: { spotId } })}
        />
        <View style={styles.fill}>
          <Button
            label="Add another visit"
            icon="add"
            fullWidth
            onPress={() => router.push({ pathname: '/capture', params: { spotId } })}
          />
        </View>
      </View>
    </View>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <IconButton
      icon="arrow-back"
      aria-label="Back"
      variant="tonal"
      style={styles.roundButton}
      onPress={onPress}
    />
  );
}

function SpotMenu({ spot, onDeleted }: { spot: SpotSummary; onDeleted: () => void }) {
  const router = useRouter();
  const styles = useThemedStyles(makeStyles);
  const remove = useDeleteSpot();
  const [open, setOpen] = useState(false);

  const share = () =>
    void Share.share({
      message: spot.address ? `${spot.name}, ${spot.address}` : spot.name,
    }).catch(() => undefined);

  const onDelete = () =>
    confirmDestructive({
      title: `Delete ${spot.name}?`,
      message:
        spot.visitCount === 0
          ? 'It will be removed from your map.'
          : `It will be removed from your map, along with its ${formatVisitCount(spot.visitCount)}.`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        // Leave first, so the page doesn't flash "Spot not found" on the way out.
        onDeleted();
        remove.mutateAsync(spot.id).then(
          ({ undo }) =>
            showSnackbar({
              message: `${spot.name} deleted`,
              action: {
                label: 'Undo',
                onPress: () =>
                  void undo().catch(() => showSnackbar({ message: "Couldn't bring it back." })),
              },
            }),
          () => showSnackbar({ message: "Couldn't delete this spot. Please try again." }),
        );
      },
    });

  return (
    <>
      <IconButton
        icon="more-horiz"
        aria-label="More actions"
        variant="tonal"
        style={styles.roundButton}
        onPress={() => setOpen(true)}
      />
      <Menu
        visible={open}
        onClose={() => setOpen(false)}
        aria-label="Spot actions"
        items={[
          {
            label: 'Edit spot',
            icon: 'edit',
            onPress: () => router.push({ pathname: '/spot/[id]/edit', params: { id: spot.id } }),
          },
          { label: 'Share spot', icon: 'share', onPress: share },
          { label: 'Delete spot', icon: 'delete-outline', onPress: onDelete, destructive: true },
        ]}
      />
    </>
  );
}

/** A spot whose visits were all deleted (or moved to another spot). */
function NoVisits() {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card style={styles.empty}>
      <Icon name="no-meals" size={32} color={theme.colors.textMuted} />
      <Text variant="heading">No visits here yet</Text>
      <Text color="textMuted" align="center">
        Add one with the button below, or delete this spot from the ⋯ menu.
      </Text>
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { flex: 1, backgroundColor: t.colors.background },
    fill: { flex: 1 },
    content: { paddingBottom: 120 },
    header: { marginBottom: t.spacing.sm },
    item: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.sm },
    empty: {
      alignItems: 'center',
      gap: t.spacing.sm,
      padding: t.spacing.xl,
      marginHorizontal: t.spacing.lg,
    },
    topBar: {
      position: 'absolute',
      left: t.spacing.lg,
      right: t.spacing.lg,
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    roundButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: t.colors.surface },
    bottomBar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      flexDirection: 'row',
      gap: t.spacing.sm + 2,
      paddingTop: t.spacing.md,
      paddingHorizontal: t.spacing.lg,
      backgroundColor: t.colors.background,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
    },
  }) as const;
