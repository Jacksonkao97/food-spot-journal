import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';
import { Button, Card, IconButton, RatingStars, Screen, Text } from '@/ui';

/**
 * Placeholder home screen that previews the UI primitives in light and dark mode.
 * Replaced by the Map and Journal tabs in issue #8.
 */
export function HomeScreen() {
  const [rating, setRating] = useState(4);
  const [saving, setSaving] = useState(false);

  const fakeSave = () => {
    setSaving(true);
    setTimeout(() => setSaving(false), 1500);
  };

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Food Spot Journal' }} />

      <View style={styles.intro}>
        <Text variant="display">Food Spot Journal</Text>
        <Text color="textMuted">
          UI kit preview. Features coming soon. Switch your phone to dark mode to see the dark
          theme.
        </Text>
      </View>

      <Card>
        <Text variant="caption" color="textMuted">
          Card · display rating
        </Text>
        <Text variant="heading">Tonkotsu ramen</Text>
        <Text color="textMuted">Ramen Spot · 3 visits</Text>
        <RatingStars value={4.5} />
      </Card>

      <Card>
        <Text variant="caption" color="textMuted">
          Rating picker
        </Text>
        <RatingStars value={rating} onChange={setRating} aria-label="Your rating" />
        <Text variant="label">You picked {rating} of 5</Text>
      </Card>

      <Card>
        <Text variant="caption" color="textMuted">
          Buttons
        </Text>
        <Button label="Capture a meal" icon="photo-camera" fullWidth />
        <Button label="Save" variant="secondary" loading={saving} onPress={fakeSave} fullWidth />
        <Button label="Cancel" variant="ghost" fullWidth />
        <Button label="Delete entry" variant="danger" icon="delete-outline" fullWidth />
        <Button label="Disabled" disabled fullWidth />
      </Card>

      <Card>
        <Text variant="caption" color="textMuted">
          Icon buttons
        </Text>
        <View style={styles.row}>
          <IconButton icon="settings" aria-label="Settings" />
          <IconButton icon="my-location" variant="tonal" aria-label="Centre on me" />
          <IconButton icon="add" variant="filled" aria-label="Add" />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
});
