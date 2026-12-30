import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, userEvent, waitFor, within } from '@testing-library/react-native';
import type { PermissionResponse } from 'expo';
import { launchImageLibraryAsync, type ImagePickerResult } from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Animated, BackHandler, Linking, Text } from 'react-native';
import * as maps from 'react-native-maps';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import { deletePhoto, storePhoto } from '@/features/photos/photoStorage';
import { lookupAddress } from '@/features/spots/addressLookup';
import type { OpenPlace } from '@/features/spots/placeTile';
import { loadPlaceTile } from '@/features/spots/placeTileCache';
import { lookupPlaces, searchPlaces } from '@/features/spots/placeLookup';
import type { Coordinates } from '@/lib/geo';

import { AddSheetScreen } from './AddSheetScreen';
import { CaptureLayout } from './CaptureLayout';
import { CaptureScreen } from './CaptureScreen';
import { formatTakenAt } from './captureFormat';
import { useCaptureDraftStore } from './captureDraftStore';
import { getDeviceLocation } from './deviceLocation';
import { requestGalleryAccess } from './galleryPhoto';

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
  ratio?: string;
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
      ratio,
      onCameraReady,
      onMountError,
    }: MockCameraProps) {
      useImperativeHandle(ref, () => ({ takePictureAsync: mockTakePictureAsync }));
      useEffect(() => {
        if (mockCameraMountError) onMountError?.({ message: mockCameraMountError });
        else onCameraReady?.();
      }, [onCameraReady, onMountError]);
      return (
        <MockView
          testID="camera-preview"
          aria-label={`${facing} camera, flash ${flash}`}
          {...{ ratio }}
        />
      );
    },
  };
});

jest.mock('expo-location', () => ({
  useForegroundPermissions: () => mockPermissionHook('location', mockRequestLocation),
}));

jest.mock('./deviceLocation', () => ({ getDeviceLocation: jest.fn() }));

jest.mock('./galleryPhoto', () => ({
  ...jest.requireActual<typeof import('./galleryPhoto')>('./galleryPhoto'),
  requestGalleryAccess: jest.fn(),
}));

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

jest.mock('@/features/photos/photoStorage', () => ({
  storePhoto: jest.fn(),
  deletePhoto: jest.fn(),
  photoUri: (localPath: string) => `file:///documents/${localPath}`,
}));
jest.mock('@/features/spots/addressLookup', () => ({ lookupAddress: jest.fn() }));
jest.mock('@/features/spots/placeTileCache', () => ({ loadPlaceTile: jest.fn() }));
jest.mock('@/features/spots/placeLookup', () => ({
  lookupPlaces: jest.fn(),
  searchPlaces: jest.fn(),
}));

// Jest uses __mocks__/react-native-maps.tsx automatically; it adds this mock.
const { mockAnimateToRegion } = maps as unknown as { mockAnimateToRegion: jest.Mock };
const mockedStorePhoto = jest.mocked(storePhoto);
const mockedDeletePhoto = jest.mocked(deletePhoto);
const mockedLookupAddress = jest.mocked(lookupAddress);
const mockedLoadPlaceTile = jest.mocked(loadPlaceTile);
const mockedLookupPlaces = jest.mocked(lookupPlaces);
const mockedSearchPlaces = jest.mocked(searchPlaces);

const mockedGetDeviceLocation = jest.mocked(getDeviceLocation);
const mockedRequestGalleryAccess = jest.mocked(requestGalleryAccess);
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

/** Drags the drawer's map so that `to` ends up under the pin. */
async function dragMap(to: Coordinates) {
  await fireEvent(
    screen.getByTestId('map-view'),
    'regionChangeComplete',
    { latitude: to.lat, longitude: to.lng, latitudeDelta: 0.005, longitudeDelta: 0.005 },
    { isGesture: true },
  );
}

async function tapStore(name: string, at: Coordinates) {
  await fireEvent(screen.getByTestId('map-view'), 'poiClick', {
    nativeEvent: { name, placeId: name, coordinate: { latitude: at.lat, longitude: at.lng } },
  });
}

const manualLocation = () => useCaptureDraftStore.getState().draft?.manualLocation;

const save = () => screen.getByRole('button', { name: 'Save to journal' });

/** A food place from the map. */
const place = (name: string, at: Coordinates): OpenPlace => ({
  id: name,
  name,
  suggested: true,
  ...at,
});

/** Types a new spot's name, once the lookup is done with the field. */
async function typeName(user: ReturnType<typeof userEvent.setup>, name: string) {
  await waitFor(() => expect(screen.getByLabelText('Spot Name')).toBeEnabled());
  await user.type(screen.getByLabelText('Spot Name'), name);
}

async function fillMeal(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Dish'), 'Tonkotsu ramen');
  await user.press(screen.getByRole('radio', { name: '4 stars' }));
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
  mockedRequestGalleryAccess.mockResolvedValue({ granted: true });
  mockedStorePhoto.mockResolvedValue(stored);
  mockedDeletePhoto.mockReturnValue(true);
  mockedLookupAddress.mockResolvedValue('1-22-7 Jinnan, Shibuya');
  mockedLoadPlaceTile.mockResolvedValue([]);
  mockedLookupPlaces.mockResolvedValue([]);
  mockedSearchPlaces.mockResolvedValue([]);
  useCaptureDraftStore.getState().reset();
});

afterEach(() => repos.close());

describe('the add drawer', () => {
  it('only offers the camera and the gallery before there is a photo', async () => {
    repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    await openDrawer();

    expect(screen.getByRole('button', { name: 'Take a photo' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Choose from gallery' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio')).not.toBeOnTheScreen();
    expect(screen.queryByTestId('map-view')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Choose a visited spot' })).not.toBeOnTheScreen();
  });

  it('closes with a tap outside and throws the draft away', async () => {
    const { user, getPathname } = await pickPhoto(shibuya);
    expect(useCaptureDraftStore.getState().draft).not.toBeNull();

    await user.press(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => expect(getPathname()).toBe('/'));
    expect(useCaptureDraftStore.getState().draft).toBeNull();
  });

  it('closes from its handle too', async () => {
    const { user, getPathname } = await openDrawer();

    await user.press(screen.getByRole('button', { name: 'Drag down or tap to close' }));

    await waitFor(() => expect(getPathname()).toBe('/'));
  });
});

describe('closing the add drawer', () => {
  /** Android's back button: the newest live listener that takes it wins. Tests run as iOS. */
  function mockBackButton() {
    type Listener = Parameters<typeof BackHandler.addEventListener>[1];
    const listeners: Listener[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
      listeners.push(listener);
      return { remove: () => void listeners.splice(listeners.indexOf(listener), 1) };
    });
    return () =>
      act(async () => void [...listeners].reverse().some((listener) => listener({} as never)));
  }

  /** Holds the sheet's slide until the test finishes it. */
  function holdSlide() {
    type OnEnd = (result: { finished: boolean }) => void;
    let finish: OnEnd | undefined;
    const animation = {
      start: jest.fn((callback?: OnEnd) => (finish = callback)),
      stop: jest.fn(),
      reset: jest.fn(),
    };
    jest.spyOn(Animated, 'parallel').mockReturnValue(animation as never);
    return { animation, end: (finished: boolean) => act(async () => finish?.({ finished })) };
  }

  afterEach(() => jest.restoreAllMocks());

  it('slides down on back before it leaves', async () => {
    const pressBack = mockBackButton();
    const { getPathname } = await openDrawer();
    const slide = holdSlide();

    await pressBack();
    expect(getPathname()).toBe('/capture');
    // Pressing back again while it slides changes nothing.
    await pressBack();
    expect(slide.animation.start).toHaveBeenCalledTimes(1);

    await slide.end(true);
    expect(getPathname()).toBe('/');
  });

  it('does not go back twice when the drawer is gone before the slide ends', async () => {
    const pressBack = mockBackButton();
    const { getPathname } = await openDrawer();
    const slide = holdSlide();

    await pressBack();
    await slide.end(false);

    expect(getPathname()).toBe('/capture');
  });

  it('leaves back to the camera while the camera is open', async () => {
    const pressBack = mockBackButton();
    const { getPathname } = await openCamera();
    const slide = holdSlide();
    expect(getPathname()).toBe('/capture/camera');

    await pressBack();

    expect(slide.animation.start).not.toHaveBeenCalled();
  });
});

describe('choosing a visited spot', () => {
  const open = (user: ReturnType<typeof userEvent.setup>) =>
    user.press(screen.getByRole('button', { name: 'Choose a visited spot' }));

  it('is not offered until there are spots', async () => {
    await pickPhoto(shibuya);
    expect(screen.queryByRole('button', { name: 'Choose a visited spot' })).not.toBeOnTheScreen();
  });

  it('searches the list, and the picked spot gives the location', async () => {
    mockedGetDeviceLocation.mockResolvedValue(null);
    repos.spots.create({ name: 'Next Door Gyoza', ...nextDoor });
    const curry = repos.spots.create({ name: 'Far Away Curry', ...farAway });
    const { user, getPathname } = await pickPhoto(null);
    expect(screen.getByText('Drag the map to move the pin.')).toBeOnTheScreen();

    await open(user);
    await user.type(screen.getByLabelText('Search your spots'), 'curry');
    expect(screen.queryByRole('button', { name: /^Choose Next Door/ })).not.toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: /^Choose Far Away Curry/ }));

    expect(screen.queryByLabelText('Search your spots')).not.toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: 'Change spot' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Spot Name')).not.toBeOnTheScreen();

    await fillMeal(user);
    await user.press(save());
    await waitFor(() => expect(getPathname()).toBe(`/spot/${curry.id}`));
    expect(repos.entries.listBySpot(curry.id)).toEqual([expect.objectContaining(farAway)]);
  });

  it('goes back to a new spot after picking one', async () => {
    repos.spots.create({ name: 'Far Away Curry', ...farAway });
    const { user } = await pickPhoto(shibuya);
    await open(user);
    await user.press(screen.getByRole('button', { name: /^Choose Far Away Curry/ }));

    await user.press(await screen.findByRole('button', { name: 'Change spot' }));

    expect(screen.getByLabelText('Spot Name')).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().targetSpotId).toBeNull();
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
  it("shows the whole picture, in the photo's shape, instead of filling the screen", async () => {
    await openCamera();
    expect(await screen.findByTestId('camera-frame')).toHaveStyle({ aspectRatio: 3 / 4 });
    expect(screen.getByTestId('camera-preview')).toHaveProp('ratio', '4:3');
  });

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
    expect(screen.getByText('Finding places…')).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft).toMatchObject({
      source: 'camera',
      photo: { uri: photo.uri, width: 3000, height: 4000 },
      capturedAt: expect.any(Date),
      deviceLocation: { status: 'locating' },
    });

    await resolveLocation(taipei);

    expect(useCaptureDraftStore.getState().draft?.deviceLocation).toEqual({
      status: 'found',
      coords: taipei,
    });
  });

  it('leaves the pin and the name to the user when no location could be found', async () => {
    mockedGetDeviceLocation.mockResolvedValue(null);
    const { user } = await openCamera();

    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(await screen.findByText('Drag the map to move the pin.')).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByLabelText('Spot Name')).toBeEnabled());
    expect(mockedLoadPlaceTile).not.toHaveBeenCalled();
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
    expect(screen.getByText(formatTakenAt(takenAt))).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft).toMatchObject({
      source: 'gallery',
      photo: { uri: 'file:///cache/picked.jpg', width: 4032, height: 3024 },
      capturedAt: takenAt,
      exifLocation: { lat: shibuya.lat, lng: shibuya.lng },
      deviceLocation: null,
    });
  });

  it('starts the pin where the phone is when the photo has no location', async () => {
    const before = Date.now();
    await pickPhoto(null);

    await waitFor(() => expect(mockedLookupAddress).toHaveBeenCalledWith(taipei));
    expect(screen.queryByRole('button', { name: 'Open settings' })).not.toBeOnTheScreen();
    const draft = useCaptureDraftStore.getState().draft;
    expect(draft?.exifLocation).toBeNull();
    expect(draft?.capturedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('keeps the gallery closed until photo access is allowed', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    mockedRequestGalleryAccess.mockResolvedValue({ granted: false, canAskAgain: true });
    const { user } = await openDrawer();
    const gallery = () => screen.getByRole('button', { name: 'Choose from gallery' });

    await user.press(gallery());
    expect(screen.getByRole('alert')).toHaveTextContent(/^Allow access to your photos/);
    expect(screen.queryByRole('button', { name: 'Open settings' })).not.toBeOnTheScreen();

    mockedRequestGalleryAccess.mockResolvedValue({ granted: false, canAskAgain: false });
    await user.press(gallery());
    expect(screen.getByRole('alert')).toHaveTextContent(/^Photo access is off/);
    await user.press(screen.getByRole('button', { name: 'Open settings' }));
    expect(openSettings).toHaveBeenCalled();
    expect(mockedLaunchImageLibrary).not.toHaveBeenCalled();

    mockedRequestGalleryAccess.mockResolvedValue({ granted: true });
    await user.press(gallery());
    expect(await screen.findByLabelText('Photo you picked')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });

  it('says so on the camera too when photo access is refused', async () => {
    mockedRequestGalleryAccess.mockResolvedValue({ granted: false, canAskAgain: true });
    const { user, getPathname } = await openCamera();

    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(getPathname()).toBe('/capture/camera');
    expect(screen.getByRole('alert')).toHaveTextContent(/^Allow access to your photos/);
    expect(mockedLaunchImageLibrary).not.toHaveBeenCalled();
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
  });
});

describe('the meal form', () => {
  it('says what is missing on Save and saves nothing', async () => {
    mockedGetDeviceLocation.mockResolvedValue(null);
    const { user } = await pickPhoto(null);
    await waitFor(() => expect(screen.getByLabelText('Spot Name')).toBeEnabled());

    await user.press(save());

    expect(await screen.findByText('Place a pin where you ate')).toBeOnTheScreen();
    expect(screen.getByText('Give the spot a name')).toBeOnTheScreen();
    expect(screen.getByText('Pick a rating')).toBeOnTheScreen();
    expect(mockedStorePhoto).not.toHaveBeenCalled();

    await dragMap(shibuya);
    await waitFor(() =>
      expect(screen.queryByText('Place a pin where you ate')).not.toBeOnTheScreen(),
    );
  });

  it('saves without a dish name', async () => {
    mockedLoadPlaceTile.mockResolvedValue([place('Ichiran', shibuya)]);
    const { user } = await pickPhoto(shibuya);
    await user.press(await screen.findByRole('button', { name: /^Ichiran/ }));

    await user.press(screen.getByRole('radio', { name: '4 stars' }));
    expect(screen.getByText('Really good')).toBeOnTheScreen();
    await user.press(save());

    await waitFor(() =>
      expect(repos.entries.listTimeline()).toEqual([
        expect.objectContaining({ dishName: '', rating: 4 }),
      ]),
    );
  });

  it('starts a new spot when nothing is nearby', async () => {
    await pickPhoto(shibuya);

    expect(screen.getByLabelText('Spot Name')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Spot')).not.toBeOnTheScreen();
    await waitFor(() => expect(mockedLookupAddress).toHaveBeenCalledWith(shibuya));
  });

  it("offers the user's own spots nearby first, and can go back from one", async () => {
    repos.spots.create({ name: 'Far Away Curry', ...farAway });
    repos.spots.create({ name: 'Next Door Gyoza', ...nextDoor });
    mockedLoadPlaceTile.mockResolvedValue([place('Ichiran', shibuya)]);
    const { user } = await pickPhoto(shibuya);

    await screen.findByRole('button', { name: /^Ichiran/ });
    const chips = within(screen.getByLabelText('Places nearby')).getAllByRole('button');
    expect(chips.map((chip) => chip.props.accessibilityLabel)).toEqual([
      'Next Door Gyoza, 20 m away, visited',
      'Ichiran, 0 m away',
    ]);

    await user.press(chips[0]!);
    expect(await screen.findByText(/^Next Door Gyoza · 20 m/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Spot Name')).not.toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Change spot' }));
    expect(screen.getByLabelText('Spot Name')).toBeOnTheScreen();
    expect(await screen.findByRole('button', { name: /^Ichiran/ })).toBeOnTheScreen();
  });
});

describe('finding the spot name and address', () => {
  /** A places lookup the test resolves by hand. */
  function deferredPlaces() {
    let resolve!: (places: OpenPlace[]) => void;
    mockedLoadPlaceTile.mockReturnValue(new Promise((r) => (resolve = r)));
    return (...places: OpenPlace[]) => act(async () => resolve(places));
  }
  const name = () => screen.getByLabelText('Spot Name');
  const suggestion = (label: RegExp) => screen.queryByRole('button', { name: label });
  /** About 300 m south of `shibuya`. */
  const downTheRoad: Coordinates = { lat: 35.659077, lng: 139.704051 };

  it('covers the name field while it is looking, then offers what is nearby', async () => {
    const resolvePlaces = deferredPlaces();
    const { user } = await pickPhoto(shibuya);

    expect(await screen.findByText('Finding places…')).toBeOnTheScreen();
    expect(name()).toBeDisabled();

    await resolvePlaces(place('Ichiran Shibuya', nextDoor), place('Afuri', downTheRoad));

    await waitFor(() => expect(name()).toBeEnabled());
    expect(screen.queryByText('Finding places…')).not.toBeOnTheScreen();
    expect(name()).toHaveDisplayValue('');
    expect(screen.getByText('Ichiran Shibuya')).toBeOnTheScreen();
    expect(screen.getByText('Afuri · 300 m')).toBeOnTheScreen();

    await user.press(suggestion(/^Ichiran Shibuya, 20 m away$/)!);
    expect(name()).toHaveDisplayValue('Ichiran Shibuya');
    expect(suggestion(/^Ichiran/)).not.toBeOnTheScreen();
  });

  it('searches while typing, forgiving mistakes', async () => {
    mockedLoadPlaceTile.mockResolvedValue([
      place('Ichiran', nextDoor),
      place('Afuri', downTheRoad),
    ]);
    const { user } = await pickPhoto(shibuya);
    await typeName(user, 'afrui');

    expect(suggestion(/^Ichiran/)).not.toBeOnTheScreen();
    expect(screen.getByText('Afuri · 300 m')).toBeOnTheScreen();
    await user.press(suggestion(/^Afuri/)!);
    expect(name()).toHaveDisplayValue('Afuri');
  });

  it('gives the field back when the user wants to type, and still suggests', async () => {
    const resolvePlaces = deferredPlaces();
    const { user } = await pickPhoto(shibuya);

    await user.press(await screen.findByRole('button', { name: 'Type it myself' }));

    expect(screen.queryByText('Finding places…')).not.toBeOnTheScreen();
    expect(name()).toBeEnabled();
    await user.type(name(), 'Ichi');
    await resolvePlaces(place('Ichiran', shibuya), place('Afuri', shibuya));

    expect(await screen.findByRole('button', { name: /^Ichiran/ })).toBeOnTheScreen();
    expect(name()).toHaveDisplayValue('Ichi');
    expect(suggestion(/^Afuri/)).not.toBeOnTheScreen();
  });

  it("doesn't replace or cover what the user typed when the pin moves", async () => {
    const { user } = await pickPhoto(shibuya);
    await typeName(user, 'My ramen place');
    const resolvePlaces = deferredPlaces();

    await dragMap(farAway);

    expect(name()).toBeEnabled();
    expect(screen.queryByText('Finding places…')).not.toBeOnTheScreen();
    await resolvePlaces(place('Ichiran', farAway));
    expect(name()).toHaveDisplayValue('My ramen place');
  });

  it('asks OpenStreetMap, and credits it, when the map tile fails', async () => {
    mockedLoadPlaceTile.mockRejectedValue(new Error('gone'));
    mockedLookupPlaces.mockResolvedValue([place('Ichiran', shibuya)]);
    await pickPhoto(shibuya);

    expect(await screen.findByRole('button', { name: /^Ichiran/ })).toBeOnTheScreen();
    expect(screen.getByText('Places from OpenStreetMap')).toBeOnTheScreen();
    expect(mockedLookupPlaces).toHaveBeenCalledWith(shibuya, 1_000, expect.anything());
  });

  it('says so when nothing could be loaded, and tries again', async () => {
    jest.useFakeTimers();
    try {
      mockedLoadPlaceTile.mockRejectedValue(new Error('offline'));
      mockedLookupPlaces.mockRejectedValue(new Error('offline'));
      const { user } = await pickPhoto(shibuya);

      // The tile is tried a second time first.
      await act(async () => jest.advanceTimersByTime(1_500));
      const retry = await screen.findByRole('button', { name: /Try again$/ });
      expect(name()).toBeEnabled();

      mockedLoadPlaceTile.mockResolvedValue([place('Ichiran', shibuya)]);
      await user.press(retry);
      expect(await screen.findByRole('button', { name: /^Ichiran/ })).toBeOnTheScreen();
      expect(suggestion(/Try again$/)).not.toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });

  it('asks OpenStreetMap too when the map tile is slow', async () => {
    jest.useFakeTimers();
    try {
      const resolvePlaces = deferredPlaces();
      mockedLookupPlaces.mockResolvedValue([place('Ichiran', shibuya)]);
      await pickPhoto(shibuya);
      expect(mockedLookupPlaces).not.toHaveBeenCalled();

      await act(async () => jest.advanceTimersByTime(4_000));
      expect(await screen.findByRole('button', { name: /^Ichiran/ })).toBeOnTheScreen();

      await resolvePlaces(place('Afuri', shibuya));
      expect(await screen.findByRole('button', { name: /^Afuri/ })).toBeOnTheScreen();
      expect(suggestion(/^Ichiran/)).not.toBeOnTheScreen();
    } finally {
      jest.useRealTimers();
    }
  });

  it('offers what is nearby when no place has the typed name', async () => {
    mockedLoadPlaceTile.mockResolvedValue([place('Ichiran', nextDoor)]);
    const { user } = await pickPhoto(shibuya);
    await typeName(user, 'Mystery Bar');

    expect(await screen.findByText('No place found for “Mystery Bar”. Nearby:')).toBeOnTheScreen();
    expect(suggestion(/^Ichiran/)).toBeOnTheScreen();
    expect(mockedSearchPlaces).toHaveBeenCalledTimes(1);
    expect(mockedSearchPlaces).toHaveBeenCalledWith(
      'Mystery Bar',
      shibuya,
      20_000,
      expect.anything(),
    );
  });

  it('finds a place by name in OpenStreetMap when the tile lacks it', async () => {
    mockedLoadPlaceTile.mockResolvedValue([place('Ichiran', nextDoor)]);
    mockedSearchPlaces.mockResolvedValue([place('Hidden Udon', farAway)]);
    const { user } = await pickPhoto(shibuya);
    await typeName(user, 'hidden');

    await user.press(await screen.findByRole('button', { name: /^Hidden Udon/ }));

    expect(name()).toHaveDisplayValue('Hidden Udon');
    // The photo knows where it was taken.
    expect(manualLocation()).toBeNull();
  });

  it('moves the pin to the picked place when the photo has no location', async () => {
    mockedLoadPlaceTile.mockResolvedValue([
      place('Din Tai Fung', taipei),
      place('Ichiran', shibuya),
    ]);
    mockedGetDeviceLocation.mockResolvedValue({ ...taipei, lat: taipei.lat + 0.003 });
    const { user } = await pickPhoto(null);

    await user.press(await screen.findByRole('button', { name: /^Din Tai Fung/ }));

    expect(manualLocation()).toEqual(taipei);
    expect(name()).toHaveDisplayValue('Din Tai Fung');
  });

  it('keeps the list short until more is asked for', async () => {
    mockedLoadPlaceTile.mockResolvedValue(
      Array.from({ length: 9 }, (_, i) => place(`Place ${i}`, shibuya)),
    );
    const { user } = await pickPhoto(shibuya);
    await screen.findByRole('button', { name: /^Place 0/ });
    expect(screen.getAllByRole('button', { name: /^Place \d/ })).toHaveLength(6);

    await user.press(screen.getByRole('button', { name: 'More places' }));

    expect(screen.getAllByRole('button', { name: /^Place \d/ })).toHaveLength(9);
    expect(suggestion(/^More places/)).not.toBeOnTheScreen();
  });

  it('starts loading around the phone before there is a photo', async () => {
    await openDrawer();
    await waitFor(() => expect(mockedLoadPlaceTile).toHaveBeenCalledTimes(1));
  });

  it('saves the address without a field for it, and has no notes', async () => {
    const { user } = await pickPhoto(shibuya);
    await typeName(user, 'Ichiran Shibuya');
    expect(screen.queryByLabelText('Address')).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Notes')).not.toBeOnTheScreen();

    await fillMeal(user);
    await user.press(save());

    await waitFor(() =>
      expect(repos.spots.list()).toEqual([
        expect.objectContaining({ address: '1-22-7 Jinnan, Shibuya' }),
      ]),
    );
  });

  it('looks again when the pin moves', async () => {
    mockedLoadPlaceTile.mockResolvedValue([
      place('Ichiran', shibuya),
      place('Far Away Curry', farAway),
    ]);
    await pickPhoto(shibuya);
    await screen.findByRole('button', { name: /^Ichiran/ });

    await dragMap(farAway);

    expect(await screen.findByRole('button', { name: /^Far Away Curry/ })).toBeOnTheScreen();
    expect(suggestion(/^Ichiran/)).not.toBeOnTheScreen();
  });

  it('loads nothing for a spot that is already chosen', async () => {
    const spot = repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    await pickPhoto(shibuya, `/capture?spotId=${spot.id}`, `/spot/${spot.id}`);
    await screen.findByText(/^Ichiran Shibuya/);

    expect(mockedLoadPlaceTile).not.toHaveBeenCalled();
  });
});

describe('saving', () => {
  it('creates the spot, entry and photo, then opens the spot', async () => {
    const { user, getPathname } = await pickPhoto(shibuya);

    await typeName(user, 'Ichiran Shibuya');
    await fillMeal(user);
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
        notes: null,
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
    await user.press(await screen.findByRole('button', { name: /^Ichiran Shibuya.*visited$/ }));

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

    await typeName(user, 'Ichiran Shibuya');
    await fillMeal(user);
    await user.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save this meal. Please try again.",
    );
    expect(getPathname()).toBe('/capture');
    expect(repos.spots.list()).toEqual([]);
  });
});

describe('moving the pin on the small map', () => {
  it('follows the map when it is dragged', async () => {
    await pickPhoto(shibuya);

    await dragMap(farAway);

    expect(manualLocation()).toEqual(farAway);
  });

  it('ignores the map settling on its own, and zooming in place', async () => {
    await pickPhoto(shibuya);
    const map = screen.getByTestId('map-view');
    const region = { latitudeDelta: 0.005, longitudeDelta: 0.005 };

    await fireEvent(
      map,
      'regionChangeComplete',
      { ...region, latitude: farAway.lat, longitude: farAway.lng },
      { isGesture: false },
    );
    await dragMap({ lat: shibuya.lat + 0.00001, lng: shibuya.lng });

    expect(manualLocation()).toBeNull();
  });

  it('follows a drag on Apple Maps, which reports no gesture', async () => {
    await pickPhoto(shibuya);
    const map = screen.getByTestId('map-view');

    await fireEvent(map, 'panDrag', {});
    await fireEvent(map, 'regionChangeComplete', {
      latitude: farAway.lat,
      longitude: farAway.lng,
      latitudeDelta: 0.005,
      longitudeDelta: 0.005,
    });

    expect(manualLocation()).toEqual(farAway);
  });

  it('brings a tapped place to the pin', async () => {
    await pickPhoto(shibuya);

    await fireEvent.press(screen.getByTestId('map-view'), {
      nativeEvent: { coordinate: { latitude: farAway.lat, longitude: farAway.lng } },
    });

    expect(manualLocation()).toEqual(farAway);
    expect(mockAnimateToRegion).toHaveBeenCalledWith(
      expect.objectContaining({ latitude: farAway.lat, longitude: farAway.lng }),
    );
  });

  it('uses the name of a store tapped on the map, unless one was typed', async () => {
    mockedLoadPlaceTile.mockResolvedValue([place('Something Else', farAway)]);
    const { user } = await pickPhoto(shibuya);

    await tapStore('Ichiran\nShibuya', farAway);
    expect(await screen.findByDisplayValue('Ichiran Shibuya')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Places nearby')).not.toBeOnTheScreen();

    await user.type(screen.getByLabelText('Spot Name'), ' Ebisu');
    await tapStore('Afuri', shibuya);
    expect(screen.getByLabelText('Spot Name')).toHaveDisplayValue('Ichiran Shibuya Ebisu');
  });

  it("picks one of the user's own spots tapped on the map", async () => {
    const curry = repos.spots.create({ name: 'Far Away Curry', ...farAway });
    const { user, getPathname } = await pickPhoto(shibuya);

    await fireEvent.press(await screen.findByLabelText('Pick Far Away Curry'));

    expect(await screen.findByText(/^Far Away Curry/)).toBeOnTheScreen();
    await fillMeal(user);
    await user.press(save());
    await waitFor(() => expect(getPathname()).toBe(`/spot/${curry.id}`));
    expect(repos.entries.listBySpot(curry.id)).toEqual([expect.objectContaining(farAway)]);
  });

  it('moves to the phone once it is found, for a photo without a location', async () => {
    const resolveLocation = deferredLocation();
    await pickPhoto(null);
    expect(screen.getByText('Finding places…')).toBeOnTheScreen();

    await resolveLocation(shibuya);

    await waitFor(() =>
      expect(mockAnimateToRegion).toHaveBeenCalledWith(
        expect.objectContaining({ latitude: shibuya.lat, longitude: shibuya.lng }),
      ),
    );
  });

  it('keeps a pin placed while the phone was still being found', async () => {
    const resolveLocation = deferredLocation();
    await pickPhoto(null);

    await dragMap(farAway);
    await resolveLocation(shibuya);

    expect(manualLocation()).toEqual(farAway);
  });
});
