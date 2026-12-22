import { View } from 'react-native';

import { StaticMap } from '@/features/map/components/StaticMap';
import type { CaptureLocationSource } from '@/lib/captureLocation';
import { useTheme, useThemedStyles, type Theme } from '@/theme';
import { Button, Card, Icon, Text } from '@/ui';

import type { DraftLocation } from '../captureDraftStore';

const sourceLabel: Record<CaptureLocationSource, string> = {
  manual: 'Pin you placed',
  exif: 'Location from photo',
  device: 'Where you took the photo',
  spot: "The spot's location",
  here: 'Where you are now',
};

export type LocationSectionProps = {
  location: DraftLocation;
  /** Validation message, shown when saving without a location. */
  error?: string;
  /** Opens the map to place or move the pin. */
  onEdit: () => void;
  /** Overrides the caption under a found location, which otherwise says where it came from. */
  label?: string;
};

/**
 * Where the meal was eaten: a small map preview with the pin, or a prompt to
 * place one when no location is known yet.
 */
export function LocationSection({ location, error, onEdit, label }: LocationSectionProps) {
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <Card style={[styles.card, error ? styles.invalid : null]}>
      {location.status === 'found' ? (
        <View style={styles.map}>
          <StaticMap coordinates={location.location} height={120} />
        </View>
      ) : null}
      <View style={styles.row}>
        <Icon
          name={location.status === 'found' ? 'location-on' : 'location-off'}
          size={22}
          color={
            error
              ? theme.colors.danger
              : location.status === 'found'
                ? theme.colors.primary
                : theme.colors.warning
          }
        />
        <View style={styles.rowText}>
          <Text variant="label">
            {location.status === 'found'
              ? (label ?? sourceLabel[location.location.source])
              : location.status === 'locating'
                ? 'Finding your location…'
                : 'No location yet'}
          </Text>
          {location.status === 'found' ? (
            <Text variant="caption" color="textMuted" tabular>
              {`${location.location.lat.toFixed(4)}, ${location.location.lng.toFixed(4)}`}
            </Text>
          ) : (
            <Text variant="caption" color="textMuted">
              Pinpoint the exact location of the food spot
            </Text>
          )}
        </View>
        <Button
          label={location.status === 'found' ? 'Adjust pin' : 'Place pin'}
          variant={location.status === 'found' ? 'secondary' : 'primary'}
          size="compact"
          onPress={onEdit}
        />
      </View>
      {error ? (
        <Text variant="caption" color="danger" role="alert">
          {error}
        </Text>
      ) : null}
    </Card>
  );
}

const makeStyles = (t: Theme) =>
  ({
    card: { gap: t.spacing.md },
    invalid: { borderColor: t.colors.danger },
    map: { borderRadius: t.radius.md, overflow: 'hidden' },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
    rowText: { flex: 1, gap: 2 },
  }) as const;
