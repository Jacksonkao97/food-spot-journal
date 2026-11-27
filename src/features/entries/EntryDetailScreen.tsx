import { useLocalSearchParams } from 'expo-router';

import { EmptyState, Screen } from '@/ui';

/** Placeholder for an entry's detail screen, built in issue #15. */
export function EntryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <Screen>
      <EmptyState
        icon="restaurant"
        title="Entry details coming soon"
        message={`Entry ${id}: the photo, dish, rating and notes.`}
      />
    </Screen>
  );
}
