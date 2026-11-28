import { View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import type { CaptureLocationSource } from '@/lib/captureLocation';
import { regionAround, toLatLng } from '@/lib/mapRegion';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Card, Icon, Text } from '@/ui';

import type { DraftLocation } from '../captureDraftStore';

const sourceLabel: Record<CaptureLocationSource, string> = {
  manual: 'Pin you placed',
  exif: 'Location from photo',
  device: 'Where you took the photo',
};

export type LocationSectionProps = {
  location: DraftLocation;
  /** Validation message, shown when saving without a location. */
  error?: string;
  /** Opens the map to place or move the pin. */
  onEdit: () => void;
};

/**
 * Where the meal was eaten: a small map preview with the pin, or a prompt to
 * place one when no location is known yet.
 */
export function LocationSection({ location, error, onEdit }: LocationSectionProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Card padded={false}>
      {location.status === 'found' ? (
        // A picture of the spot only: it doesn't move, and taps go to the button below.
        <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
          <MapView
            style={styles.map}
            region={regionAround(location.location)}
            liteMode
            scrollEnabled={false}
            zoomEnabled={false}
            rotateEnabled={false}
            pitchEnabled={false}
            toolbarEnabled={false}
            userInterfaceStyle={theme.scheme === 'dark' ? 'dark' : 'light'}
          >
            <Marker coordinate={toLatLng(location.location)} />
          </MapView>
        </View>
      ) : null}
      <View style={styles.body}>
        <View style={styles.row}>
          <Icon
            name={location.status === 'found' ? 'location-on' : 'location-off'}
            size={20}
            color={error ? theme.colors.danger : theme.colors.textMuted}
          />
          <Text color="textMuted" style={styles.rowText}>
            {location.status === 'found'
              ? sourceLabel[location.location.source]
              : location.status === 'locating'
                ? 'Finding your location…'
                : 'No location yet'}
          </Text>
        </View>
        {error ? (
          <Text variant="caption" color="danger" role="alert">
            {error}
          </Text>
        ) : null}
        <Button
          label={location.status === 'found' ? 'Adjust pin' : 'Place pin'}
          icon={location.status === 'found' ? 'edit-location-alt' : 'add-location-alt'}
          variant="secondary"
          onPress={onEdit}
        />
      </View>
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  ({
    map: { height: 140, backgroundColor: t.colors.surfaceMuted },
    body: { padding: t.spacing.lg, gap: t.spacing.sm },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    rowText: { flex: 1 },
  }) as const;
