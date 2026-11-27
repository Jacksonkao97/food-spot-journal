import * as Location from 'expo-location';

import { getDeviceLocation } from './deviceLocation';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
}));

const mocked = jest.mocked(Location);

function fix(latitude: number, longitude: number) {
  return { coords: { latitude, longitude }, timestamp: 0 } as Location.LocationObject;
}

describe('getDeviceLocation', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mocked.getForegroundPermissionsAsync.mockResolvedValue({
      granted: true,
    } as Location.LocationPermissionResponse);
  });

  it('returns a fresh fix as coordinates', async () => {
    mocked.getCurrentPositionAsync.mockResolvedValue(fix(25.033, 121.5654));

    await expect(getDeviceLocation()).resolves.toEqual({ lat: 25.033, lng: 121.5654 });
    expect(mocked.getCurrentPositionAsync).toHaveBeenCalledWith({ accuracy: 3 });
    expect(mocked.getLastKnownPositionAsync).not.toHaveBeenCalled();
  });

  it('returns null without asking for a fix when permission is off', async () => {
    mocked.getForegroundPermissionsAsync.mockResolvedValue({
      granted: false,
    } as Location.LocationPermissionResponse);

    await expect(getDeviceLocation()).resolves.toBeNull();
    expect(mocked.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  it('returns null when the permission check fails', async () => {
    mocked.getForegroundPermissionsAsync.mockRejectedValue(new Error('no module'));

    await expect(getDeviceLocation()).resolves.toBeNull();
  });

  it('falls back to a recent last known fix when the fresh one fails', async () => {
    mocked.getCurrentPositionAsync.mockRejectedValue(new Error('Location services are off'));
    mocked.getLastKnownPositionAsync.mockResolvedValue(fix(51.5, -0.12));

    await expect(getDeviceLocation()).resolves.toEqual({ lat: 51.5, lng: -0.12 });
    expect(mocked.getLastKnownPositionAsync).toHaveBeenCalledWith({
      maxAge: 300_000,
      requiredAccuracy: 200,
    });
  });

  it('falls back to the last known fix when the fresh one is too slow', async () => {
    mocked.getCurrentPositionAsync.mockReturnValue(new Promise(() => {}));
    mocked.getLastKnownPositionAsync.mockResolvedValue(fix(51.5, -0.12));

    await expect(getDeviceLocation({ timeoutMs: 5 })).resolves.toEqual({ lat: 51.5, lng: -0.12 });
  });

  it('returns null when there is no usable last known fix', async () => {
    mocked.getCurrentPositionAsync.mockRejectedValue(new Error('timeout'));
    mocked.getLastKnownPositionAsync.mockResolvedValue(null);

    await expect(getDeviceLocation()).resolves.toBeNull();
  });

  it('returns null when the last known lookup fails too', async () => {
    mocked.getCurrentPositionAsync.mockRejectedValue(new Error('timeout'));
    mocked.getLastKnownPositionAsync.mockRejectedValue(new Error('unavailable'));

    await expect(getDeviceLocation()).resolves.toBeNull();
  });
});
