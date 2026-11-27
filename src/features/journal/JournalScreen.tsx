import { EmptyState, Screen } from '@/ui';

/** Placeholder for the Journal tab, built in issue #14. */
export function JournalScreen() {
  return (
    <Screen>
      <EmptyState
        icon="menu-book"
        title="Your journal"
        message="Your meals will appear here, newest first."
      />
    </Screen>
  );
}
