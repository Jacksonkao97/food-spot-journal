import { EmptyState, Screen } from '@/ui';

/** Placeholder for app settings. */
export function SettingsScreen() {
  return (
    <Screen>
      <EmptyState icon="settings" title="Settings" message="Nothing to configure yet." />
    </Screen>
  );
}
