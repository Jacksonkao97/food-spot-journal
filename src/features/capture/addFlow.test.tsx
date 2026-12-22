import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, userEvent, waitFor, within } from '@testing-library/react-native';
import type { PermissionResponse } from 'expo';
import { launchImageLibraryAsync, type ImagePickerResult } from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Linking, Text } from 'react-native';
import * as maps from 'react-native-maps';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import { deletePhoto, storePhoto } from '@/features/photos/photoStorage';
import { lookupAddress } from '@/features/spots/addressLookup';
import type { Coordinates } from '@/lib/geo';

import { AddSheetScreen } from './AddSheetScreen';
import { CaptureLayout } from './CaptureLayout';
import { CaptureLocationScreen } from './CaptureLocationScreen';
import { CaptureScreen } from './CaptureScreen';
import { formatTakenAt } from './captureFormat';
import { useCaptureDraftStore } from './captureDraftStore';
import { getDeviceLocation } from './deviceLocation';

type Permission = Pick<PermissionResponse, 'granted' | 'canAskAgain' | 'status'>;

const granted: Permission = { granted: true, canAskAgain: true, status: 'granted' as never };
const undetermined: Permission = {
  granted: false,
  canAskAgain: true,
  status: 'undetermined' as never,
};
const blocked: Permission = { granted: false, canAskAgain: false, status: 'denied' as never };

/** What each permission currently is, and what a request turns it into. */
const mockPermissions = {
  camera: { current: granted, afterRequest: granted },
  location: { current: granted, afterRequest: granted },
};
const mockRequestCamera = jest.fn();
const mockRequestLocation = jest.fn();
const mockTakePictureAsync = jest.fn();
let mockCameraMountError: string | null = null;

/**
 * Stands in for expo's permission hooks. It is a hook, but jest.mock factories
 * may only reference names starting with `mock`, hence the name.
 */
/* eslint-disable react-hooks/rules-of-hooks */
function mockPermissionHook(kind: keyof typeof mockPermissions, onRequest?: () => void) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useCallback, useState } = require('react') as typeof import('react');
  const [status, setStatus] = useState(mockPermissions[kind].current);
  const request = useCallback(async () => {
    onRequest?.();
    setStatus(mockPermissions[kind].afterRequest);
    return mockPermissions[kind].afterRequest;
  }, [kind, onRequest]);
  const get = useCallback(async () => mockPermissions[kind].current, [kind]);
  return [status, request, get] as const;
}
/* eslint-enable react-hooks/rules-of-hooks */

type MockCameraProps = {
  ref?: React.Ref<unknown>;
  facing: string;
  flash: string;
  onCameraReady?: () => void;
  onMountError?: (e: { message: string }) => void;
};

jest.mock('expo-camera', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useEffect, useImperativeHandle } = require('react') as typeof import('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View: MockView } = require('react-native') as typeof import('react-native');
  return {
    useCameraPermissions: () => mockPermissionHook('camera', mockRequestCamera),
    CameraView: function MockCameraView({
      ref,
      facing,
      flash,
      onCameraReady,
      onMountError,
    }: MockCameraProps) {
      useImperativeHandle(ref, () => ({ takePictureAsync: mockTakePictureAsync }));
      useEffect(() => {
        if (mockCameraMountError) onMountError?.({ message: mockCameraMountError });
        else onCameraReady?.();
      }, [onCameraReady, onMountError]);
      return <MockView testID="camera-preview" aria-label={`${facing} camera, flash ${flash}`} />;
    },
  };
});

jest.mock('expo-location', () => ({
  useForegroundPermissions: () => mockPermissionHook('location', mockRequestLocation),
}));

jest.mock('./deviceLocation', () => ({ getDeviceLocation: jest.fn() }));

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

jest.mock('@/features/photos/photoStorage', () => ({
  storePhoto: jest.fn(),
  deletePhoto: jest.fn(),
  photoUri: (localPath: string) => `file:///documents/${localPath}`,
}));
jest.mock('@/features/spots/addressLookup', () => ({ lookupAddress: jest.fn() }));

// Jest uses __mocks__/react-native-maps.tsx automatically; it adds this mock.
const { mockAnimateToRegion } = maps as unknown as { mockAnimateToRegion: jest.Mock };
const mockedStorePhoto = jest.mocked(storePhoto);
const mockedDeletePhoto = jest.mocked(deletePhoto);
const mockedLookupAddress = jest.mocked(lookupAddress);

const mockedGetDeviceLocation = jest.mocked(getDeviceLocation);
const mockedLaunchImageLibrary = jest.mocked(launchImageLibraryAsync);

function SpotProbe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Text>Spot {id}</Text>;
}

const routes = {
  _layout: () => <Stack />,
  index: () => <Text>Home</Text>,
  'capture/_layout': CaptureLayout,
  'capture/index': AddSheetScreen,
  'capture/camera': CaptureScreen,
  'capture/location': CaptureLocationScreen,
  'spot/[id]': SpotProbe,
};

const photo = { uri: 'file:///cache/meal.jpg', width: 3000, height: 4000, format: 'jpg' };
const stored = { localPath: 'photos/stored.jpg', width: 1600, height: 1200 };
const taipei: Coordinates = { lat: 25.033964, lng: 121.564468 };
const shibuya: Coordinates = { lat: 35.661777, lng: 139.704051 };
/** About 20 m north of `shibuya`. */
const nextDoor: Coordinates = { lat: 35.661957, lng: 139.704051 };
const farAway: Coordinates = { lat: 35.689487, lng: 139.691706 };

/** What the picker returns for a photo; `exif` is in iOS shape (jest-expo runs as iOS). */
function picked(exif: Record<string, unknown> | null, uri = 'file:///cache/picked.jpg') {
  return {
    canceled: false,
    assets: [{ uri, width: 4032, height: 3024, exif }],
  } as ImagePickerResult;
}
function exifAt({ lat, lng }: Coordinates) {
  return {
    GPSLatitude: Math.abs(lat),
    GPSLatitudeRef: lat >= 0 ? 'N' : 'S',
    GPSLongitude: Math.abs(lng),
    GPSLongitudeRef: lng >= 0 ? 'E' : 'W',
    DateTimeOriginal: '2026:11:20 19:42:10',
    OffsetTimeOriginal: '+09:00',
  };
}
const takenAt = new Date('2026-11-20T10:42:10Z');

let repos: TestRepositories;

function DataProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient({ gcTime: Infinity })}>
      <RepositoryProvider repositories={repos}>{children}</RepositoryProvider>
    </QueryClientProvider>
  );
}

/** Opens the add drawer over the home screen (or `from`), as the + button does. */
async function openDrawer(url = '/capture', from = '/') {
  const result = await renderRouter(routes, { initialUrl: from, wrapper: DataProviders });
  await act(async () => router.push(url));
  await screen.findByRole('heading', { name: /^Add a (meal|visit)$/ });
  return { ...result, user: userEvent.setup() };
}

/** Opens the camera from the drawer. */
async function openCamera(url = '/capture') {
  const result = await openDrawer(url);
  await result.user.press(screen.getByRole('button', { name: 'Take a photo' }));
  return result;
}

/** Picks a photo from the gallery in the drawer; the drawer grows into the meal form. */
async function pickPhoto(at: Coordinates | null, url = '/capture', from = '/') {
  mockedLaunchImageLibrary.mockResolvedValue(picked(at ? exifAt(at) : null));
  const result = await openDrawer(url, from);
  await result.user.press(screen.getByRole('button', { name: 'Choose from gallery' }));
  await screen.findByLabelText('Dish');
  return result;
}

/** A location lookup the test resolves by hand, to see the `locating` state. */
function deferredLocation() {
  let resolve!: (coords: Coordinates | null) => void;
  mockedGetDeviceLocation.mockReturnValue(new Promise((r) => (resolve = r)));
  return (coords: Coordinates | null) => act(async () => resolve(coords));
}

const save = () => screen.getByRole('button', { name: 'Save to journal' });

async function fillMeal(user: ReturnType<typeof userEvent.setup>, notes?: string) {
  await user.type(screen.getByLabelText('Dish'), 'Tonkotsu ramen');
  await user.press(screen.getByRole('radio', { name: '4 stars' }));
  if (notes) await user.type(screen.getByLabelText('Notes'), notes);
}

beforeEach(() => {
  jest.clearAllMocks();
  repos = createTestRepositories();
  mockPermissions.camera = { current: granted, afterRequest: granted };
  mockPermissions.location = { current: granted, afterRequest: granted };
  mockCameraMountError = null;
  mockTakePictureAsync.mockResolvedValue(photo);
  mockedGetDeviceLocation.mockResolvedValue(taipei);
  mockedLaunchImageLibrary.mockResolvedValue(picked(exifAt(shibuya)));
  mockedStorePhoto.mockResolvedValue(stored);
  mockedDeletePhoto.mockReturnValue(true);
  mockedLookupAddress.mockResolvedValue('1-22-7 Jinnan, Shibuya');
  useCaptureDraftStore.getState().reset();
});

afterEach(() => repos.close());

describe('the add drawer', () => {
  it('lists your spots nearest first and highlights one within 50 m', async () => {
    mockedGetDeviceLocation.mockResolvedValue(shibuya);
    repos.spots.create({ name: 'Far Away Curry', ...farAway });
    repos.spots.create({ name: 'Next Door Gyoza', ...nextDoor });
    repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    await openDrawer();

    const group = await screen.findByLabelText('Your spots, nearest first');
    await waitFor(() =>
      expect(
        within(group)
          .getAllByRole('radio')
          .map((r) => r.props.accessibilityLabel),
      ).toEqual([
        'Ichiran Shibuya, 0 m · 0 visits',
        'Next Door Gyoza, 20 m · 0 visits',
        expect.stringMatching(/^Far Away Curry, 3\.\d km · 0 visits$/),
      ]),
    );
    expect(screen.getByRole('radio', { name: /^Ichiran Shibuya/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^New spot/ })).not.toBeChecked();
  });

  it('adds the meal to the spot picked before the photo', async () => {
    repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    const gyoza = repos.spots.create({ name: 'Next Door Gyoza', ...nextDoor });
    mockedLaunchImageLibrary.mockResolvedValue(picked(exifAt(shibuya)));
    const { user, getPathname } = await openDrawer();

    await user.press(await screen.findByRole('radio', { name: /^Next Door Gyoza/ }));
    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));
    await fillMeal(user);
    await user.press(save());

    await waitFor(() => expect(getPathname()).toBe(`/spot/${gyoza.id}`));
    expect(repos.entries.listBySpot(gyoza.id)).toHaveLength(1);
  });

  it('starts a new spot when "New spot" is picked, even with one nearby', async () => {
    repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    const { user } = await openDrawer();

    await user.press(await screen.findByRole('radio', { name: /^New spot/ }));
    expect(screen.getByRole('radio', { name: /^New spot/ })).toBeChecked();
    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(await screen.findByLabelText('Spot Name')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: /^New spot/ })).toBeChecked();
  });

  it('closes with a tap outside and throws the draft away', async () => {
    const { user, getPathname } = await pickPhoto(shibuya);
    expect(useCaptureDraftStore.getState().draft).not.toBeNull();

    await user.press(screen.getByRole('button', { name: 'Close' }));

    expect(getPathname()).toBe('/');
    expect(useCaptureDraftStore.getState().draft).toBeNull();
  });

  it('closes from its handle too', async () => {
    const { user, getPathname } = await openDrawer();

    await user.press(screen.getByRole('button', { name: 'Drag down or tap to close' }));

    expect(getPathname()).toBe('/');
  });
});

describe('a new spot on the small map', () => {
  const chooseNewSpot = async (user: ReturnType<typeof userEvent.setup>) =>
    user.press(await screen.findByRole('radio', { name: /^New spot/ }));
  const pick = (user: ReturnType<typeof userEvent.setup>) =>
    user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

  it('opens with a pin where the phone is, and uses it for a photo without a location', async () => {
    mockedLaunchImageLibrary.mockResolvedValue(picked(null));
    const { user } = await openDrawer();
    expect(screen.queryByTestId('map-view')).not.toBeOnTheScreen();

    await chooseNewSpot(user);
    expect(await screen.findByText('Pin at your location')).toBeOnTheScreen();
    expect(screen.getByLabelText(`New spot at ${taipei.lat}, ${taipei.lng}`)).toBeOnTheScreen();

    await pick(user);
    await screen.findByLabelText('Dish');
    expect(useCaptureDraftStore.getState().draft?.manualLocation).toEqual(taipei);
  });

  it('moves the pin by dragging it', async () => {
    const { user } = await openDrawer();
    await chooseNewSpot(user);

    await fireEvent(await screen.findByLabelText(/^New spot at/), 'dragEnd', {
      nativeEvent: { coordinate: { latitude: shibuya.lat, longitude: shibuya.lng } },
    });

    expect(screen.getByText('Pin you placed')).toBeOnTheScreen();
    expect(screen.getByLabelText(`New spot at ${shibuya.lat}, ${shibuya.lng}`)).toBeOnTheScreen();
  });

  it('places the pin with a tap when the location is unknown', async () => {
    mockedGetDeviceLocation.mockResolvedValue(null);
    const { user } = await openDrawer();
    await chooseNewSpot(user);
    expect(screen.getByText('No pin yet')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('map-view'), {
      nativeEvent: { coordinate: { latitude: shibuya.lat, longitude: shibuya.lng } },
    });

    expect(useCaptureDraftStore.getState().newSpot).toEqual({
      pin: shibuya,
      placed: true,
      name: null,
    });
  });

  it('uses the place and name of a store tapped on the map', async () => {
    mockedLaunchImageLibrary.mockResolvedValue(picked(null));
    const { user, getPathname } = await openDrawer();
    await chooseNewSpot(user);

    await fireEvent(screen.getByTestId('map-view'), 'poiClick', {
      nativeEvent: {
        name: 'Ichiran\nShibuya',
        placeId: 'abc',
        coordinate: { latitude: shibuya.lat, longitude: shibuya.lng },
      },
    });
    expect(screen.getByText('Ichiran Shibuya')).toBeOnTheScreen();

    await pick(user);
    expect(await screen.findByLabelText('Spot Name')).toHaveDisplayValue('Ichiran Shibuya');
    await fillMeal(user);
    await user.press(save());

    await waitFor(() => expect(getPathname()).toMatch(/^\/spot\//));
    expect(repos.spots.list()).toEqual([
      expect.objectContaining({ name: 'Ichiran Shibuya', ...shibuya }),
    ]);
  });

  it('picks one of your own spots tapped on the map', async () => {
    const spot = repos.spots.create({ name: 'Far Away Curry', ...farAway });
    const { user } = await openDrawer();
    await chooseNewSpot(user);

    await fireEvent.press(await screen.findByLabelText('Pick Far Away Curry'));

    expect(screen.getByRole('radio', { name: /^Far Away Curry/ })).toBeChecked();
    expect(screen.queryByTestId('map-view')).not.toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().targetSpotId).toBe(spot.id);
  });
});

describe('choosing a visited spot', () => {
  const open = (user: ReturnType<typeof userEvent.setup>) =>
    user.press(screen.getByRole('button', { name: 'Choose a visited spot' }));

  it('is off until there are spots', async () => {
    await openDrawer();
    expect(screen.getByRole('button', { name: 'Choose a visited spot' })).toBeDisabled();
  });

  it('searches the list and picks a spot before the photo', async () => {
    repos.spots.create({ name: 'Far Away Curry', ...farAway });
    const gyoza = repos.spots.create({ name: 'Next Door Gyoza', ...nextDoor });
    const { user } = await openDrawer();
    await screen.findByRole('radio', { name: /^Next Door Gyoza/ });

    await open(user);
    await user.type(screen.getByLabelText('Search your spots'), 'gyoza');
    expect(screen.queryByRole('button', { name: /^Choose Far Away/ })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: /^Choose Next Door Gyoza/ }));

    expect(screen.queryByLabelText('Search your spots')).not.toBeOnTheScreen();
    expect(screen.getByText('Picked: Next Door Gyoza')).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().targetSpotId).toBe(gyoza.id);
  });

  it('picks a spot after the photo, which then gives the location', async () => {
    const curry = repos.spots.create({ name: 'Far Away Curry', ...farAway });
    const { user, getPathname } = await pickPhoto(null);
    expect(screen.getByText('No location from this photo')).toBeOnTheScreen();

    await open(user);
    await user.press(screen.getByRole('button', { name: /^Choose Far Away Curry/ }));
    expect(await screen.findByText("Using the spot's location")).toBeOnTheScreen();

    await fillMeal(user);
    await user.press(save());
    await waitFor(() => expect(getPathname()).toBe(`/spot/${curry.id}`));
    expect(repos.entries.listBySpot(curry.id)).toEqual([expect.objectContaining(farAway)]);
  });
});

describe('camera permission', () => {
  const denied: Permission = { granted: false, canAskAgain: true, status: 'denied' as never };
  const takePhoto = () => screen.getByRole('button', { name: 'Take a photo' });

  it('asks before opening the camera, and opens it once allowed', async () => {
    mockPermissions.camera = { current: undetermined, afterRequest: granted };
    const { user, getPathname } = await openDrawer();

    await user.press(takePhoto());

    expect(mockRequestCamera).toHaveBeenCalledTimes(1);
    expect(getPathname()).toBe('/capture/camera');
  });

  it('stays on the drawer when the camera is refused', async () => {
    mockPermissions.camera = { current: undetermined, afterRequest: denied };
    const { user, getPathname } = await openDrawer();

    await user.press(takePhoto());

    expect(getPathname()).toBe('/capture');
    expect(screen.getByRole('alert')).toHaveTextContent(/^Allow the camera to take a photo here/);
    expect(screen.queryByRole('button', { name: 'Open settings' })).not.toBeOnTheScreen();

    await user.press(takePhoto());
    expect(mockRequestCamera).toHaveBeenCalledTimes(2);
  });

  it('sends the user to Settings once the camera is blocked', async () => {
    mockPermissions.camera = { current: blocked, afterRequest: blocked };
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const { user, getPathname } = await openDrawer();

    await user.press(takePhoto());

    expect(getPathname()).toBe('/capture');
    expect(screen.getByRole('alert')).toHaveTextContent(/^Camera access is off/);
    await user.press(screen.getByRole('button', { name: 'Open settings' }));
    expect(openSettings).toHaveBeenCalled();
  });

  it('explains the camera when its screen is opened without permission', async () => {
    mockPermissions.camera = { current: undetermined, afterRequest: granted };
    const { user } = await openDrawer();
    await act(async () => router.push('/capture/camera'));

    expect(screen.getByRole('heading', { name: 'Snap your meal' })).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Allow camera' }));

    expect(screen.getByTestId('camera-preview')).toBeOnTheScreen();
  });
});

describe('location permission', () => {
  it('asks for location once the camera is on', async () => {
    mockPermissions.location = { current: undetermined, afterRequest: granted };
    await openCamera();

    expect(mockRequestLocation).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Location is off/ })).not.toBeOnTheScreen();
  });

  it('keeps the camera usable without location and offers to ask again', async () => {
    const denied: Permission = { granted: false, canAskAgain: true, status: 'denied' as never };
    mockPermissions.location = { current: denied, afterRequest: granted };
    const { user } = await openCamera();

    expect(mockRequestLocation).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled();

    await user.press(screen.getByRole('button', { name: /Location is off/ }));

    expect(mockRequestLocation).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Location is off/ })).not.toBeOnTheScreen();
  });

  it('links to Settings when location is blocked', async () => {
    mockPermissions.location = { current: blocked, afterRequest: blocked };
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const { user } = await openCamera();

    await user.press(screen.getByRole('button', { name: /Location is off/ }));

    expect(openSettings).toHaveBeenCalled();
    expect(mockRequestLocation).not.toHaveBeenCalled();
  });
});

describe('viewfinder controls', () => {
  it('cycles the flash between off, auto and on', async () => {
    const { user } = await openCamera();
    const preview = () => screen.getByTestId('camera-preview');

    expect(preview()).toHaveAccessibleName('back camera, flash off');

    await user.press(screen.getByRole('button', { name: 'Flash off' }));
    expect(preview()).toHaveAccessibleName('back camera, flash auto');

    await user.press(screen.getByRole('button', { name: 'Flash auto' }));
    expect(preview()).toHaveAccessibleName('back camera, flash on');

    await user.press(screen.getByRole('button', { name: 'Flash on' }));
    expect(preview()).toHaveAccessibleName('back camera, flash off');
  });

  it('flips to the front camera, which has no flash', async () => {
    const { user } = await openCamera();
    await user.press(screen.getByRole('button', { name: 'Flash off' }));

    await user.press(screen.getByRole('button', { name: 'Switch to front camera' }));

    expect(screen.getByTestId('camera-preview')).toHaveAccessibleName('front camera, flash off');
    expect(screen.queryByRole('button', { name: /^Flash/ })).not.toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Switch to back camera' }));

    expect(screen.getByTestId('camera-preview')).toHaveAccessibleName('back camera, flash auto');
  });

  it('explains when the camera fails to start', async () => {
    mockCameraMountError = 'Camera is in use by another app.';
    await openCamera();

    expect(screen.getByRole('heading', { name: 'Camera unavailable' })).toBeOnTheScreen();
    expect(screen.getByText('Camera is in use by another app.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeDisabled();
  });

  it('goes back to the drawer when closed', async () => {
    const { user, getPathname } = await openCamera();

    await user.press(screen.getByRole('button', { name: 'Close' }));

    expect(getPathname()).toBe('/capture');
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeOnTheScreen();
  });
});

describe('taking a photo', () => {
  it('puts the photo and capture-time location in the draft and returns to the drawer', async () => {
    const { user, getPathname } = await openCamera();
    const resolveLocation = deferredLocation();

    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(mockTakePictureAsync).toHaveBeenCalledWith({ quality: 0.9 });
    expect(getPathname()).toBe('/capture');
    expect(await screen.findByLabelText('Photo you just took')).toBeOnTheScreen();
    expect(screen.getByText('Finding your location…')).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft).toMatchObject({
      source: 'camera',
      photo: { uri: photo.uri, width: 3000, height: 4000 },
      capturedAt: expect.any(Date),
      deviceLocation: { status: 'locating' },
    });

    await resolveLocation(taipei);

    expect(screen.getByText('Location tagged')).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft?.deviceLocation).toEqual({
      status: 'found',
      coords: taipei,
    });
  });

  it('says so when no location could be found', async () => {
    const { user } = await openCamera();
    mockedGetDeviceLocation.mockResolvedValue(null);

    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(await screen.findByText('No location found')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Place pin' })).toBeOnTheScreen();
  });

  it('shows an error and stays on the camera when the photo fails', async () => {
    mockTakePictureAsync.mockRejectedValue(new Error('capture failed'));
    const { user, getPathname } = await openCamera();

    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(getPathname()).toBe('/capture/camera');
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't take the photo. Try again.");
    expect(useCaptureDraftStore.getState().draft).toBeNull();
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled();
  });

  it('retakes: keeps the photo and what was typed until there is a new photo', async () => {
    const { user, getPathname } = await openCamera();
    await user.press(screen.getByRole('button', { name: 'Take photo' }));
    await user.type(await screen.findByLabelText('Dish'), 'Gyoza');
    const first = useCaptureDraftStore.getState().draft!.id;

    await user.press(screen.getByRole('button', { name: 'Retake' }));
    expect(getPathname()).toBe('/capture/camera');
    await user.press(screen.getByRole('button', { name: 'Close' }));

    expect(useCaptureDraftStore.getState().draft?.id).toBe(first);

    await user.press(screen.getByRole('button', { name: 'Retake' }));
    mockTakePictureAsync.mockResolvedValue({ ...photo, uri: 'file:///cache/second.jpg' });
    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(getPathname()).toBe('/capture');
    expect(useCaptureDraftStore.getState().draft?.photo.uri).toBe('file:///cache/second.jpg');
    expect(screen.getByLabelText('Dish')).toHaveDisplayValue('Gyoza');
  });
});

describe('adding another visit to a spot', () => {
  it('fixes the spot and says which visit this is', async () => {
    const spot = repos.spots.create({ name: 'Din Tai Fung', ...taipei });
    await openDrawer(`/capture?spotId=${spot.id}`);

    expect(screen.getByRole('heading', { name: 'Add a visit' })).toBeOnTheScreen();
    expect(await screen.findByText('Din Tai Fung')).toBeOnTheScreen();
    expect(screen.getByText('This will be visit 1')).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: /^New spot/ })).not.toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().targetSpotId).toBe(spot.id);
  });

  it('picks the spot over a nearer one and goes back to it after saving', async () => {
    repos.spots.create({ name: 'Next Door Gyoza', ...nextDoor });
    const target = repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    const { user, getPathname } = await pickPhoto(
      farAway,
      `/capture?spotId=${target.id}`,
      `/spot/${target.id}`,
    );

    expect(await screen.findByText(/^Ichiran Shibuya/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Change spot' })).not.toBeOnTheScreen();

    await fillMeal(user);
    await user.press(save());

    await waitFor(() => expect(getPathname()).toBe(`/spot/${target.id}`));
    // The entry keeps where the photo was taken.
    expect(repos.entries.listBySpot(target.id)).toEqual([expect.objectContaining(farAway)]);
    expect(useCaptureDraftStore.getState().targetSpotId).toBeNull();
  });

  it("uses the spot's location when the photo has none", async () => {
    const target = repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    const { user } = await pickPhoto(null, `/capture?spotId=${target.id}`, `/spot/${target.id}`);

    expect(await screen.findByText("Using the spot's location")).toBeOnTheScreen();

    await fillMeal(user);
    await user.press(save());

    await waitFor(() =>
      expect(repos.entries.listBySpot(target.id)).toEqual([
        expect.objectContaining({ dishName: 'Tonkotsu ramen', ...shibuya }),
      ]),
    );
  });
});

describe('choosing from the gallery', () => {
  it('reads the location and date taken from the photo', async () => {
    await pickPhoto(shibuya);

    expect(mockedLaunchImageLibrary).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'], exif: true, quality: 1 }),
    );
    expect(screen.getByLabelText('Photo you picked')).toBeOnTheScreen();
    expect(screen.getByText('Location from photo')).toBeOnTheScreen();
    expect(screen.getByText(formatTakenAt(takenAt))).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft).toMatchObject({
      source: 'gallery',
      photo: { uri: 'file:///cache/picked.jpg', width: 4032, height: 3024 },
      capturedAt: takenAt,
      exifLocation: { lat: shibuya.lat, lng: shibuya.lng },
      deviceLocation: null,
    });
  });

  it('asks for a pin when the photo has no location', async () => {
    const before = Date.now();
    await pickPhoto(null);

    expect(screen.getByText('No location from this photo')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Place pin' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Open settings' })).not.toBeOnTheScreen();
    const draft = useCaptureDraftStore.getState().draft;
    expect(draft?.exifLocation).toBeNull();
    expect(draft?.capturedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('stays on the drawer when the picker is cancelled', async () => {
    mockedLaunchImageLibrary.mockResolvedValue({ canceled: true, assets: null });
    const { user } = await openDrawer();

    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(useCaptureDraftStore.getState().draft).toBeNull();
    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeOnTheScreen();
  });

  it('shows an error when the photo cannot be opened', async () => {
    mockedLaunchImageLibrary.mockRejectedValue(new Error('picker failed'));
    const { user } = await openDrawer();

    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't open that photo. Try another one.",
    );
  });

  it('chooses another photo, and keeps the old one when that is cancelled or fails', async () => {
    const { user } = await pickPhoto(shibuya);

    mockedLaunchImageLibrary.mockResolvedValue({ canceled: true, assets: null });
    await user.press(screen.getByRole('button', { name: 'Choose another' }));
    expect(useCaptureDraftStore.getState().draft?.photo.uri).toBe('file:///cache/picked.jpg');

    mockedLaunchImageLibrary.mockRejectedValue(new Error('picker failed'));
    await user.press(screen.getByRole('button', { name: 'Choose another' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't open that photo. Try another one.",
    );
    expect(useCaptureDraftStore.getState().draft?.photo.uri).toBe('file:///cache/picked.jpg');

    mockedLaunchImageLibrary.mockResolvedValue(picked(null, 'file:///cache/other.jpg'));
    await user.press(screen.getByRole('button', { name: 'Choose another' }));
    expect(useCaptureDraftStore.getState().draft?.photo.uri).toBe('file:///cache/other.jpg');
    expect(screen.getByText('No location from this photo')).toBeOnTheScreen();
  });
});

describe('the meal form', () => {
  it('turns Save on once the dish and the rating are filled in', async () => {
    const { user } = await pickPhoto(shibuya);

    expect(save()).toBeDisabled();
    expect(screen.getByText('Add a dish name and a rating to save')).toBeOnTheScreen();

    await user.type(screen.getByLabelText('Dish'), 'Tonkotsu ramen');
    expect(save()).toBeDisabled();

    await user.press(screen.getByRole('radio', { name: '4 stars' }));
    expect(screen.getByText('Really good')).toBeOnTheScreen();
    expect(save()).toBeEnabled();
    expect(screen.queryByText('Add a dish name and a rating to save')).not.toBeOnTheScreen();
  });

  it('lists what else is missing on Save and saves nothing', async () => {
    const { user } = await pickPhoto(null);

    await fillMeal(user);
    await user.press(save());

    expect(await screen.findByText('Place a pin where you ate')).toBeOnTheScreen();
    expect(screen.getByText('Give the spot a name')).toBeOnTheScreen();
    expect(mockedStorePhoto).not.toHaveBeenCalled();
  });

  it('starts a new spot, with the address filled in, when nothing is nearby', async () => {
    await pickPhoto(shibuya);

    expect(screen.getByLabelText('Spot Name')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Spot')).not.toBeOnTheScreen();
    expect(await screen.findByDisplayValue('1-22-7 Jinnan, Shibuya')).toBeOnTheScreen();
    expect(mockedLookupAddress).toHaveBeenCalledWith(shibuya);
  });

  it('picks the nearest spot within 50 m, and offers the others on Change', async () => {
    repos.spots.create({ name: 'Far Away Curry', ...farAway });
    repos.spots.create({ name: 'Next Door Gyoza', ...nextDoor });
    repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    mockedGetDeviceLocation.mockResolvedValue(null);
    const { user } = await pickPhoto(shibuya);

    expect(await screen.findByText(/^Ichiran Shibuya/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Spot Name')).not.toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Change spot' }));

    const options = within(screen.getByLabelText('Spot')).getAllByRole('radio');
    expect(options.map((o) => o.props.accessibilityLabel)).toEqual([
      'Ichiran Shibuya, 0 m away · 0 visits',
      'Next Door Gyoza, 20 m away · 0 visits',
      "New spot, Somewhere you haven't logged yet",
    ]);
    expect(screen.getByRole('radio', { name: /Ichiran Shibuya/ })).toBeChecked();

    await user.press(screen.getByRole('radio', { name: /^New spot/ }));
    expect(screen.getByLabelText('Spot Name')).toBeOnTheScreen();
  });

  it("doesn't replace an address the user typed", async () => {
    let resolveAddress!: (address: string | null) => void;
    mockedLookupAddress.mockReturnValue(new Promise((r) => (resolveAddress = r)));
    const { user } = await pickPhoto(shibuya);

    await user.type(screen.getByLabelText('Address'), 'Basement floor');
    await act(async () => resolveAddress('1-22-7 Jinnan, Shibuya'));

    expect(screen.getByLabelText('Address')).toHaveDisplayValue('Basement floor');
  });
});

describe('saving', () => {
  it('creates the spot, entry and photo, then opens the spot', async () => {
    const { user, getPathname } = await pickPhoto(shibuya);
    await screen.findByDisplayValue('1-22-7 Jinnan, Shibuya');

    await user.type(screen.getByLabelText('Spot Name'), 'Ichiran Shibuya');
    await fillMeal(user, 'Extra firm noodles');
    await user.press(save());

    await waitFor(() => expect(repos.spots.list()).toHaveLength(1));
    const [spot] = repos.spots.list();
    expect(spot).toMatchObject({
      name: 'Ichiran Shibuya',
      address: '1-22-7 Jinnan, Shibuya',
      ...shibuya,
      visitCount: 1,
    });
    expect(repos.entries.listTimeline()).toEqual([
      expect.objectContaining({
        dishName: 'Tonkotsu ramen',
        rating: 4,
        notes: 'Extra firm noodles',
        visitedAt: takenAt,
        ...shibuya,
        photo: expect.objectContaining(stored),
      }),
    ]);
    expect(mockedStorePhoto).toHaveBeenCalledWith('file:///cache/picked.jpg', expect.any(Function));
    await waitFor(() => expect(getPathname()).toBe(`/spot/${spot!.id}`));
    expect(screen.getByText(`Spot ${spot!.id}`)).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft).toBeNull();
  });

  it('adds the visit to the suggested spot', async () => {
    const spot = repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    const { user, getPathname } = await pickPhoto(nextDoor);
    expect(await screen.findByText(/^Ichiran Shibuya/)).toBeOnTheScreen();

    await fillMeal(user);
    await user.press(save());

    await waitFor(() => expect(getPathname()).toBe(`/spot/${spot.id}`));
    expect(repos.spots.list()).toEqual([expect.objectContaining({ id: spot.id, visitCount: 1 })]);
    // The entry keeps where this meal was eaten; the spot keeps its own pin.
    expect(repos.entries.listBySpot(spot.id)).toEqual([expect.objectContaining(nextDoor)]);
  });

  it('says so and stays on the form when saving fails', async () => {
    mockedStorePhoto.mockRejectedValue(new Error('disk full'));
    const { user, getPathname } = await pickPhoto(shibuya);

    await user.type(screen.getByLabelText('Spot Name'), 'Ichiran Shibuya');
    await fillMeal(user);
    await user.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save this meal. Please try again.",
    );
    expect(getPathname()).toBe('/capture');
    expect(repos.spots.list()).toEqual([]);
  });
});

describe('fixing the location', () => {
  it('places a pin when the photo has no location', async () => {
    const { user, getPathname } = await pickPhoto(null);

    await user.press(screen.getByRole('button', { name: 'Place pin' }));
    expect(getPathname()).toBe('/capture/location');
    expect(screen.getByText('Tap the map to place the pin.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Use this location' })).toBeDisabled();

    await fireEvent.press(screen.getByTestId('map-view'), {
      nativeEvent: { coordinate: { latitude: shibuya.lat, longitude: shibuya.lng } },
    });
    await user.press(screen.getByRole('button', { name: 'Use this location' }));

    expect(getPathname()).toBe('/capture');
    expect(screen.getByText('Pin you placed')).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft?.manualLocation).toEqual(shibuya);
    expect(await screen.findByDisplayValue('1-22-7 Jinnan, Shibuya')).toBeOnTheScreen();
  });

  it('suggests the name of a store tapped on the map, unless one was typed', async () => {
    const { user } = await pickPhoto(null);
    const tapStore = async (name: string) => {
      await user.press(screen.getByRole('button', { name: /^(Place|Adjust) pin$/ }));
      await fireEvent(screen.getByTestId('map-view'), 'poiClick', {
        nativeEvent: {
          name,
          placeId: name,
          coordinate: { latitude: shibuya.lat, longitude: shibuya.lng },
        },
      });
      await user.press(screen.getByRole('button', { name: 'Use this location' }));
    };

    await tapStore('Ichiran');
    expect(screen.getByLabelText('Spot Name')).toHaveDisplayValue('Ichiran');

    await tapStore('Afuri');
    expect(screen.getByLabelText('Spot Name')).toHaveDisplayValue('Afuri');

    await user.type(screen.getByLabelText('Spot Name'), ' Ebisu');
    await tapStore('Ichiran');
    expect(screen.getByLabelText('Spot Name')).toHaveDisplayValue('Afuri Ebisu');
  });

  it('moves the pin by dragging it', async () => {
    const { user } = await pickPhoto(shibuya);

    await user.press(screen.getByRole('button', { name: 'Adjust pin' }));
    expect(
      screen.getByLabelText(`Meal location at ${shibuya.lat}, ${shibuya.lng}`),
    ).toBeOnTheScreen();

    await fireEvent(screen.getByLabelText(/^Meal location/), 'dragEnd', {
      nativeEvent: { coordinate: { latitude: nextDoor.lat, longitude: nextDoor.lng } },
    });
    await user.press(screen.getByRole('button', { name: 'Use this location' }));

    expect(useCaptureDraftStore.getState().draft?.manualLocation).toEqual(nextDoor);
    expect(screen.getByText('Pin you placed')).toBeOnTheScreen();
  });

  it('centres the map on the phone when nothing else is known', async () => {
    mockedGetDeviceLocation.mockResolvedValue(shibuya);
    const { user } = await pickPhoto(null);

    await user.press(screen.getByRole('button', { name: 'Place pin' }));

    await waitFor(() =>
      expect(mockAnimateToRegion).toHaveBeenCalledWith(
        expect.objectContaining({ latitude: shibuya.lat, longitude: shibuya.lng }),
      ),
    );
  });

  it('clears the missing location error once a pin is placed', async () => {
    const { user } = await pickPhoto(null);

    await fillMeal(user);
    await user.press(save());
    expect(await screen.findByText('Place a pin where you ate')).toBeOnTheScreen();

    await act(() =>
      useCaptureDraftStore
        .getState()
        .setManualLocation(useCaptureDraftStore.getState().draft!.id, shibuya),
    );

    await waitFor(() =>
      expect(screen.queryByText('Place a pin where you ate')).not.toBeOnTheScreen(),
    );
  });
});
