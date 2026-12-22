import { Linking, View } from 'react-native';

import { useThemedStyles, type Theme } from '@/theme';
import { Button, Text } from '@/ui';

export type CameraOffNoticeProps = {
  /** False once the user refused for good, so only Settings can turn the camera on. */
  canAskAgain: boolean;
};

/** Shown in the add drawer after the user refused the camera, instead of opening it. */
export function CameraOffNotice({ canAskAgain }: CameraOffNoticeProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Text variant="caption" color="danger" role="alert" style={styles.text}>
        {canAskAgain
          ? 'Allow the camera to take a photo here, or pick one from your gallery.'
          : 'Camera access is off. Turn it on in Settings, or pick a photo from your gallery.'}
      </Text>
      {canAskAgain ? null : (
        <Button
          label="Open settings"
          variant="ghost"
          size="compact"
          onPress={() => void Linking.openSettings()}
        />
      )}
    </View>
  );
}

const makeStyles = (t: Theme) =>
  ({
    row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    text: { flex: 1 },
  }) as const;
