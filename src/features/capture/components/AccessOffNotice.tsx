import { Linking, View } from 'react-native';

import { useThemedStyles, type Theme } from '@/theme';
import { Button, Text } from '@/ui';

export type AccessOffNoticeProps = {
  /** What the user refused. */
  what: 'camera' | 'photos';
  /** False once the user refused for good, so only Settings can turn it on. */
  canAskAgain: boolean;
};

const messages = {
  camera: {
    ask: 'Allow the camera to take a photo here, or pick one from your gallery.',
    blocked: 'Camera access is off. Turn it on in Settings, or pick a photo from your gallery.',
  },
  photos: {
    ask: 'Allow access to your photos to pick one here. It also shows where the photo was taken.',
    blocked: 'Photo access is off. Turn it on in Settings, or take a photo instead.',
  },
} as const;

export function accessOffMessage({ what, canAskAgain }: AccessOffNoticeProps): string {
  return messages[what][canAskAgain ? 'ask' : 'blocked'];
}

/** Shown in the add drawer after the user refused the camera or the gallery, which stays closed. */
export function AccessOffNotice({ what, canAskAgain }: AccessOffNoticeProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Text variant="caption" color="danger" role="alert" style={styles.text}>
        {accessOffMessage({ what, canAskAgain })}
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
