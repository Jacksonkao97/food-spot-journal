import Storage from 'expo-sqlite/kv-store';
import { useLayoutEffect } from 'react';

import { isAppearancePreference, useAppearanceStore, type AppearancePreference } from '@/theme';

const KEY = 'appearance';

/** The saved appearance choice, or null when there is none (or it can't be read). */
export function readStoredAppearance(): AppearancePreference | null {
  try {
    const value = Storage.getItemSync(KEY);
    return isAppearancePreference(value) ? value : null;
  } catch {
    return null;
  }
}

/** Saves the appearance choice. Never throws: a failed write only costs the next launch. */
export function storeAppearance(preference: AppearancePreference): void {
  try {
    Storage.setItemSync(KEY, preference);
  } catch {
    // Keep the choice for this session.
  }
}

/**
 * Restores the saved appearance before the first paint, then saves every change.
 * Call once, in the root layout.
 */
export function useAppearancePersistence(): void {
  useLayoutEffect(() => {
    const stored = readStoredAppearance();
    if (stored && stored !== useAppearanceStore.getState().preference) {
      useAppearanceStore.getState().setPreference(stored);
    }
    return useAppearanceStore.subscribe((state, previous) => {
      if (state.preference !== previous.preference) storeAppearance(state.preference);
    });
  }, []);
}
