import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { searchSpots } from '@/features/spots/spotSearch';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Icon, IconButton, Text, TextField } from '@/ui';

import { sheetSpotMeta, type SheetSpot } from '../addSheetSpots';
import { SpotPhoto } from './SpotPhoto';

export type VisitedSpotsModalProps = {
  visible: boolean;
  spots: readonly SheetSpot[];
  /** The spot already picked, marked in the list. */
  selectedId: string | null;
  onSelect: (spotId: string) => void;
  onClose: () => void;
};

/** Every spot in the journal, with a search field, to add the meal to one of them. */
export function VisitedSpotsModal({ visible, onClose, ...list }: VisitedSpotsModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? <VisitedSpots onClose={onClose} {...list} /> : null}
    </Modal>
  );
}

function VisitedSpots({
  spots,
  selectedId,
  onSelect,
  onClose,
}: Omit<VisitedSpotsModalProps, 'visible'>) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [query, setQuery] = useState('');
  const shown = useMemo(() => searchSpots(spots, query), [spots, query]);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <IconButton icon="close" aria-label="Close spots" variant="outlined" onPress={onClose} />
        <Text variant="headline" role="heading">
          Your spots
        </Text>
      </View>
      <View style={styles.search}>
        <TextField
          label="Search your spots"
          value={query}
          onChangeText={setQuery}
          placeholder="Name or street"
          returnKeyType="search"
        />
      </View>
      <FlatList
        data={shown}
        keyExtractor={(spot) => spot.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text color="textMuted" align="center" role="status">
            No spots match. Try another name.
          </Text>
        }
        renderItem={({ item: spot }) => (
          <Pressable
            role="button"
            aria-label={`Choose ${spot.name}, ${sheetSpotMeta(spot)}`}
            aria-selected={spot.id === selectedId}
            onPress={() => {
              onSelect(spot.id);
              onClose();
            }}
            style={({ pressed }) => [
              styles.row,
              spot.id === selectedId && styles.selected,
              pressed && styles.pressed,
            ]}
          >
            <SpotPhoto spotId={spot.id} size={48} />
            <View style={styles.text}>
              <Text variant="heading" numberOfLines={1}>
                {spot.name}
              </Text>
              {spot.address ? (
                <Text variant="caption" color="textMuted" numberOfLines={1}>
                  {spot.address}
                </Text>
              ) : null}
              <Text variant="caption" color="textMuted" numberOfLines={1}>
                {sheetSpotMeta(spot)}
              </Text>
            </View>
            {spot.id === selectedId ? (
              <Icon name="check" size={22} color={theme.colors.primary} />
            ) : null}
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const makeStyles = (t: Theme) =>
  ({
    root: { flex: 1, backgroundColor: t.colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      minHeight: 60,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.sm,
    },
    search: { paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.md },
    list: { gap: t.spacing.sm, paddingHorizontal: t.spacing.lg, paddingBottom: t.spacing.lg },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      minHeight: 68,
      padding: t.spacing.sm + 2,
      paddingRight: t.spacing.md,
      borderRadius: t.radius.lg + 2,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
    selected: { borderWidth: 2, borderColor: t.colors.primary },
    text: { flex: 1, minWidth: 0 },
    pressed: { opacity: 0.6 },
  }) as const;
