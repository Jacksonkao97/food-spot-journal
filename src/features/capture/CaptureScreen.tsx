import { EmptyState, Screen } from '@/ui';

/** Placeholder for the in-app camera, built in issue #9. */
export function CaptureScreen() {
  return (
    <Screen>
      <EmptyState
        icon="photo-camera"
        title="Camera coming soon"
        message="This is where you'll snap a photo of your meal or pick one from your gallery."
      />
    </Screen>
  );
}
