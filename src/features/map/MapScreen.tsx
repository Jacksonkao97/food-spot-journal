import { EmptyState, Screen } from '@/ui';

/** Placeholder for the Map tab, built in issue #13. */
export function MapScreen() {
  return (
    <Screen>
      <EmptyState
        icon="map"
        title="Your food map"
        message="Every spot you've tried will show up here. Tap the camera button to log your first meal."
      />
    </Screen>
  );
}
