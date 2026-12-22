import * as Location from 'expo-location';

import { getDeviceLocation } from '@/features/capture/deviceLocation';

import { askForLocation, hasLocationPermission, locateMe } from './locateMe';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
}));
jest.mock('@/features/capture/deviceLocation', () => ({ getDeviceLocation: jest.fn() }));

const getPermission = jest.mocked(Location.getForegroundPermissionsAsync);
const requestPermission = jest.mocked(Location.requestForegroundPermissionsAsync);
const mockedGetDeviceLocation = jest.mocked(getDeviceLocation);

const taipei = { lat: 25.033, lng: 121.5654 };

function permission(granted: boolean, canAskAgain = true): Location.LocationPermissionResponse {
  return {
    granted,
    canAskAgain,
    expires: 'never',
    status: granted ? 'granted' : 'denied',
  } as Location.LocationPermissionResponse;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockedGetDeviceLocation.mockResolvedValue(taipei);
});

describe('locateMe', () => {
  it('returns the location when permission is already on, without asking', async () => {
    getPermission.mockResolvedValue(permission(true));

    await expect(locateMe()).resolves.toEqual({ status: 'found', location: taipei });
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('asks for permission when the user has not answered yet', async () => {
    getPermission.mockResolvedValue(permission(false));
    requestPermission.mockResolvedValue(permission(true));

    await expect(locateMe()).resolves.toEqual({ status: 'found', location: taipei });
    expect(requestPermission).toHaveBeenCalledTimes(1);
  });

  it('reports a refusal', async () => {
    getPermission.mockResolvedValue(permission(false));
    requestPermission.mockResolvedValue(permission(false, true));

    await expect(locateMe()).resolves.toEqual({ status: 'denied', canAskAgain: true });
    expect(mockedGetDeviceLocation).not.toHaveBeenCalled();
  });

  it('does not ask again once the user said no for good', async () => {
    getPermission.mockResolvedValue(permission(false, false));

    await expect(locateMe()).resolves.toEqual({ status: 'denied', canAskAgain: false });
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('reports no fix when the phone cannot find itself', async () => {
    getPermission.mockResolvedValue(permission(true));
    mockedGetDeviceLocation.mockResolvedValue(null);

    await expect(locateMe()).resolves.toEqual({ status: 'unavailable' });
  });

  it('never throws', async () => {
    getPermission.mockRejectedValue(new Error('no location module'));

    await expect(locateMe()).resolves.toEqual({ status: 'unavailable' });
  });
});

describe('askForLocation', () => {
  it('asks when location is off, including after an earlier "Only this time"', async () => {
    getPermission.mockResolvedValue(permission(false));
    requestPermission.mockResolvedValue(permission(true));

    await expect(askForLocation()).resolves.toBe(true);
    expect(requestPermission).toHaveBeenCalledTimes(1);
  });

  it('does not ask when location is on or blocked', async () => {
    getPermission.mockResolvedValue(permission(true));
    await expect(askForLocation()).resolves.toBe(true);

    getPermission.mockResolvedValue(permission(false, false));
    await expect(askForLocation()).resolves.toBe(false);

    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('never throws', async () => {
    getPermission.mockRejectedValue(new Error('no location module'));
    await expect(askForLocation()).resolves.toBe(false);
  });
});

describe('hasLocationPermission', () => {
  it('reads the permission without asking', async () => {
    getPermission.mockResolvedValue(permission(true));
    await expect(hasLocationPermission()).resolves.toBe(true);

    getPermission.mockResolvedValue(permission(false));
    await expect(hasLocationPermission()).resolves.toBe(false);
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('treats an error as no permission', async () => {
    getPermission.mockRejectedValue(new Error('no location module'));
    await expect(hasLocationPermission()).resolves.toBe(false);
  });
});
