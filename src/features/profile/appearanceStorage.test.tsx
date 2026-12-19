import Storage from 'expo-sqlite/kv-store';
import { act, renderHook } from '@testing-library/react-native';

import { useAppearanceStore } from '@/theme';

import { readStoredAppearance, useAppearancePersistence } from './appearanceStorage';

describe('appearance storage', () => {
  afterEach(async () => {
    await act(() => useAppearanceStore.getState().setPreference('system'));
    Storage.clearSync();
  });

  it('restores the saved choice on launch', async () => {
    Storage.setItemSync('appearance', 'dark');

    await renderHook(() => useAppearancePersistence());

    expect(useAppearanceStore.getState().preference).toBe('dark');
  });

  it('saves every new choice', async () => {
    await renderHook(() => useAppearancePersistence());

    await act(() => useAppearanceStore.getState().setPreference('light'));

    expect(readStoredAppearance()).toBe('light');
  });

  it('ignores a saved value it does not know', async () => {
    Storage.setItemSync('appearance', 'sepia');

    await renderHook(() => useAppearancePersistence());

    expect(useAppearanceStore.getState().preference).toBe('system');
  });
});
