import { useLocalSearchParams } from 'expo-router';

import { EmptyState, Screen } from '@/ui';

/** Placeholder for a spot's detail screen, built in issue #15. */
export function SpotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <Screen>
      <EmptyState
        icon="storefront"
        title="Spot details coming soon"
        message={`Spot ${id}: its name, location and every meal you've had there.`}
      />
    </Screen>
  );
}
