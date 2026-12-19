import { act, renderHook } from '@testing-library/react-native';
import { Appearance } from 'react-native';

import { useAppearanceStore } from './appearance';
import { darkTheme, lightTheme } from './theme';
import { useTheme } from './useTheme';

describe('appearance', () => {
  afterEach(async () => {
    await act(() => useAppearanceStore.getState().setPreference('system'));
    jest.restoreAllMocks();
  });

  it('uses the light theme when Light is picked, whatever the phone uses', async () => {
    jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('dark');
    const { result } = await renderHook(() => useTheme());

    await act(() => useAppearanceStore.getState().setPreference('light'));

    expect(result.current).toBe(lightTheme);
  });

  it('uses the dark theme when Dark is picked', async () => {
    const { result } = await renderHook(() => useTheme());

    await act(() => useAppearanceStore.getState().setPreference('dark'));

    expect(result.current).toBe(darkTheme);
  });

  it('overrides the native colour scheme too, and hands it back to the phone for System', async () => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme');

    useAppearanceStore.getState().setPreference('dark');
    useAppearanceStore.getState().setPreference('system');

    expect(setColorScheme.mock.calls).toEqual([['dark'], ['auto']]);
  });
});
