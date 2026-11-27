import { renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { useCapturePermissions } from './useCapturePermissions';

const mockGetCamera = jest.fn();
const mockGetLocation = jest.fn();

jest.mock('expo-camera', () => ({
  useCameraPermissions: () => [null, jest.fn(), mockGetCamera],
}));
jest.mock('expo-location', () => ({
  useForegroundPermissions: () => [null, jest.fn(), mockGetLocation],
}));

describe('useCapturePermissions', () => {
  let emit: (state: AppStateStatus) => void;
  const remove = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
      emit = listener as (state: AppStateStatus) => void;
      return { remove };
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('re-reads both permissions when the app comes back from Settings', async () => {
    await renderHook(() => useCapturePermissions());

    emit('background');
    expect(mockGetCamera).not.toHaveBeenCalled();

    emit('active');
    expect(mockGetCamera).toHaveBeenCalledTimes(1);
    expect(mockGetLocation).toHaveBeenCalledTimes(1);
  });

  it('stops listening on unmount', async () => {
    const { unmount } = await renderHook(() => useCapturePermissions());

    await unmount();

    expect(remove).toHaveBeenCalled();
  });
});
