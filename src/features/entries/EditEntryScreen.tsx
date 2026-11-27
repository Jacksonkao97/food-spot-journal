import { useLocalSearchParams } from 'expo-router';

import { EmptyState, Screen } from '@/ui';

/** Placeholder for editing an entry, built in issue #16 with the details form from issue #12. */
export function EditEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <Screen>
      <EmptyState
        icon="edit"
        title="Editing coming soon"
        message={`You'll be able to change entry ${id} here.`}
      />
    </Screen>
  );
}
