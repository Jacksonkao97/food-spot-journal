import { Appearance } from 'react-native';
import { create } from 'zustand';

/** What the user picked under You → Appearance. `system` follows the phone. */
export type AppearancePreference = 'system' | 'light' | 'dark';

export const APPEARANCE_PREFERENCES: readonly { value: AppearancePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function isAppearancePreference(value: unknown): value is AppearancePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

type AppearanceState = {
  preference: AppearancePreference;
  setPreference: (preference: AppearancePreference) => void;
};

/**
 * The app-wide appearance choice. `useTheme` reads it; setting it also overrides the
 * colour scheme natively, so alerts, the keyboard and Apple Maps follow the app too.
 * Saved between launches by `useAppearancePersistence` (in the root layout).
 */
export const useAppearanceStore = create<AppearanceState>()((set) => ({
  preference: 'system',
  setPreference: (preference) => {
    set({ preference });
    Appearance.setColorScheme(preference === 'system' ? 'auto' : preference);
  },
}));
