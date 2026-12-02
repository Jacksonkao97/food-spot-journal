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
    <Card padded={false}>
      {location.status === 'found' ? (
        <StaticMap coordinates={location.location} height={140} />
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
              ? (label ?? sourceLabel[location.location.source])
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
    body: { padding: t.spacing.lg, gap: t.spacing.sm },
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    rowText: { flex: 1 },
  }) as const;
