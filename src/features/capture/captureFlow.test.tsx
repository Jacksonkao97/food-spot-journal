import { QueryClientProvider } from '@tanstack/react-query';
import { act, userEvent } from '@testing-library/react-native';
import type { PermissionResponse } from 'expo';
import { launchImageLibraryAsync, type ImagePickerResult } from 'expo-image-picker';
import { router, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import type { Coordinates } from '@/lib/geo';

import { CaptureDetailsScreen } from './CaptureDetailsScreen';
import { CaptureLayout } from './CaptureLayout';
import { CaptureReviewScreen, formatTakenAt } from './CaptureReviewScreen';
import { CaptureScreen } from './CaptureScreen';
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
    useCameraPermissions: () => mockPermissionHook('camera'),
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

const mockedGetDeviceLocation = jest.mocked(getDeviceLocation);
const mockedLaunchImageLibrary = jest.mocked(launchImageLibraryAsync);

const routes = {
  _layout: () => <Stack />,
  index: () => null,
  journal: () => null,
  'capture/_layout': CaptureLayout,
  'capture/index': CaptureScreen,
  'capture/review': CaptureReviewScreen,
  'capture/details': CaptureDetailsScreen,
};

const photo = { uri: 'file:///cache/meal.jpg', width: 3000, height: 4000, format: 'jpg' };
const taipei: Coordinates = { lat: 25.033964, lng: 121.564468 };

/** What the picker returns for a photo; `exif` is in iOS shape (jest-expo runs as iOS). */
function picked(exif: Record<string, unknown> | null, uri = 'file:///cache/picked.jpg') {
  return {
    canceled: false,
    assets: [{ uri, width: 4032, height: 3024, exif }],
  } as ImagePickerResult;
}
const tokyoExif = {
  GPSLatitude: 35.658581,
  GPSLatitudeRef: 'N',
  GPSLongitude: 139.745433,
  GPSLongitudeRef: 'E',
  DateTimeOriginal: '2026:11:20 19:42:10',
  OffsetTimeOriginal: '+09:00',
};
const tokyoTakenAt = new Date('2026-11-20T10:42:10Z');

let repos: TestRepositories;

function DataProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient({ gcTime: Infinity })}>
      <RepositoryProvider repositories={repos}>{children}</RepositoryProvider>
    </QueryClientProvider>
  );
}

async function renderCapture(initialUrl = '/capture') {
  await renderRouter(routes, { initialUrl, wrapper: DataProviders });
  return userEvent.setup();
}

/** A location lookup the test resolves by hand, to see the `locating` state. */
function deferredLocation() {
  let resolve!: (coords: Coordinates | null) => void;
  mockedGetDeviceLocation.mockReturnValue(new Promise((r) => (resolve = r)));
  return (coords: Coordinates | null) => act(async () => resolve(coords));
}

beforeEach(() => {
  jest.clearAllMocks();
  repos = createTestRepositories();
  mockPermissions.camera = { current: granted, afterRequest: granted };
  mockPermissions.location = { current: granted, afterRequest: granted };
  mockCameraMountError = null;
  mockTakePictureAsync.mockResolvedValue(photo);
  mockedGetDeviceLocation.mockResolvedValue(taipei);
  mockedLaunchImageLibrary.mockResolvedValue(picked(tokyoExif));
  useCaptureDraftStore.getState().reset();
});

afterEach(() => repos.close());

describe('camera permission', () => {
  it('explains the camera and asks for it', async () => {
    mockPermissions.camera = { current: undetermined, afterRequest: granted };
    const user = await renderCapture();

    expect(screen.getByRole('heading', { name: 'Snap your meal' })).toBeOnTheScreen();
    expect(screen.queryByTestId('camera-preview')).not.toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Allow camera' }));

    expect(screen.getByTestId('camera-preview')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled();
  });

  it('sends the user to Settings once the camera is blocked', async () => {
    mockPermissions.camera = { current: blocked, afterRequest: blocked };
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const user = await renderCapture();

    expect(screen.getByRole('heading', { name: 'Camera access is off' })).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Open settings' }));

    expect(openSettings).toHaveBeenCalled();
  });
});

describe('location permission', () => {
  it('asks for location once the camera is on', async () => {
    mockPermissions.location = { current: undetermined, afterRequest: granted };
    await renderCapture();

    expect(mockRequestLocation).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Location is off/ })).not.toBeOnTheScreen();
  });

  it('waits for the camera before asking for location', async () => {
    mockPermissions.camera = { current: undetermined, afterRequest: granted };
    mockPermissions.location = { current: undetermined, afterRequest: granted };
    const user = await renderCapture();

    expect(mockRequestLocation).not.toHaveBeenCalled();

    await user.press(screen.getByRole('button', { name: 'Allow camera' }));

    expect(mockRequestLocation).toHaveBeenCalledTimes(1);
  });

  it('keeps the camera usable without location and offers to ask again', async () => {
    const denied: Permission = { granted: false, canAskAgain: true, status: 'denied' as never };
    mockPermissions.location = { current: denied, afterRequest: granted };
    const user = await renderCapture();

    expect(mockRequestLocation).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled();

    await user.press(screen.getByRole('button', { name: /Location is off/ }));

    expect(mockRequestLocation).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: /Location is off/ })).not.toBeOnTheScreen();
  });

  it('links to Settings when location is blocked', async () => {
    mockPermissions.location = { current: blocked, afterRequest: blocked };
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: /Location is off/ }));

    expect(openSettings).toHaveBeenCalled();
    expect(mockRequestLocation).not.toHaveBeenCalled();
  });
});

describe('viewfinder controls', () => {
  it('cycles the flash between off, auto and on', async () => {
    const user = await renderCapture();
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
    const user = await renderCapture();
    await user.press(screen.getByRole('button', { name: 'Flash off' }));

    await user.press(screen.getByRole('button', { name: 'Switch to front camera' }));

    expect(screen.getByTestId('camera-preview')).toHaveAccessibleName('front camera, flash off');
    expect(screen.queryByRole('button', { name: /^Flash/ })).not.toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Switch to back camera' }));

    expect(screen.getByTestId('camera-preview')).toHaveAccessibleName('back camera, flash auto');
  });

  it('explains when the camera fails to start', async () => {
    mockCameraMountError = 'Camera is in use by another app.';
    await renderCapture();

    expect(screen.getByRole('heading', { name: 'Camera unavailable' })).toBeOnTheScreen();
    expect(screen.getByText('Camera is in use by another app.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeDisabled();
  });
});

describe('taking a photo', () => {
  it('puts the photo and capture-time location in the draft and opens the review', async () => {
    const resolveLocation = deferredLocation();
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(mockTakePictureAsync).toHaveBeenCalledWith({ quality: 0.9 });
    expect(mockedGetDeviceLocation).toHaveBeenCalledTimes(1);
    expect(screen).toHavePathname('/capture/review');
    expect(screen.getByLabelText('Photo you just took')).toBeOnTheScreen();
    expect(screen.getByText('Finding your location…')).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft).toMatchObject({
      photo: { uri: photo.uri, width: 3000, height: 4000 },
      capturedAt: expect.any(Date),
      deviceLocation: { status: 'locating' },
    });

    await resolveLocation(taipei);

    expect(screen.getByText('Location tagged (25.03396, 121.56447)')).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft?.deviceLocation).toEqual({
      status: 'found',
      coords: taipei,
    });
  });

  it('says so when no location could be found', async () => {
    mockedGetDeviceLocation.mockResolvedValue(null);
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(
      await screen.findByText("No location found. You'll place a pin on the map next."),
    ).toBeOnTheScreen();
  });

  it('shows an error and stays on the camera when the photo fails', async () => {
    mockTakePictureAsync.mockRejectedValue(new Error('capture failed'));
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(screen).toHavePathname('/capture');
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't take the photo. Try again.");
    expect(useCaptureDraftStore.getState().draft).toBeNull();
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled();
  });

  it('retakes: clears the draft and goes back to the camera', async () => {
    const user = await renderCapture();
    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    await user.press(screen.getByRole('button', { name: 'Retake' }));

    expect(screen).toHavePathname('/capture');
    expect(useCaptureDraftStore.getState().draft).toBeNull();
    expect(await screen.findByTestId('camera-preview')).toBeOnTheScreen();
  });

  it('throws the draft away when the capture flow closes', async () => {
    const user = await renderCapture();
    await user.press(screen.getByRole('button', { name: 'Take photo' }));
    await user.press(screen.getByRole('button', { name: 'Retake' }));

    await user.press(screen.getByRole('button', { name: 'Take photo' }));
    expect(useCaptureDraftStore.getState().draft).not.toBeNull();

    await act(async () => router.replace('/'));

    expect(screen).toHavePathname('/');

    expect(useCaptureDraftStore.getState().draft).toBeNull();
  });
});

describe('discarding', () => {
  it('closes the whole flow from the details form and lands on the Journal', async () => {
    const user = await renderCapture();
    await user.press(screen.getByRole('button', { name: 'Take photo' }));
    await user.press(await screen.findByRole('button', { name: 'Continue' }));
    expect(screen).toHavePathname('/capture/details');

    await user.press(screen.getByRole('button', { name: 'Discard' }));

    expect(screen).toHavePathname('/journal');
    expect(useCaptureDraftStore.getState().draft).toBeNull();
  });
});

describe('adding another visit to a spot', () => {
  it('remembers the spot through a retake and forgets it when the flow closes', async () => {
    const user = await renderCapture('/capture?spotId=spot-1');
    expect(useCaptureDraftStore.getState().targetSpotId).toBe('spot-1');

    await user.press(screen.getByRole('button', { name: 'Take photo' }));
    await user.press(screen.getByRole('button', { name: 'Retake' }));

    expect(useCaptureDraftStore.getState().targetSpotId).toBe('spot-1');

    await act(async () => router.replace('/'));

    expect(useCaptureDraftStore.getState().targetSpotId).toBeNull();
  });

  it("falls back to the spot's location when none is found", async () => {
    mockedGetDeviceLocation.mockResolvedValue(null);
    repos.tick();
    const spot = repos.spots.create({ name: 'Din Tai Fung', ...taipei });
    const user = await renderCapture(`/capture?spotId=${spot.id}`);

    await user.press(screen.getByRole('button', { name: 'Take photo' }));

    expect(
      await screen.findByText(/Using the spot's location \(25\.03396, 121\.56447\)/),
    ).toBeOnTheScreen();
  });
});

describe('choosing from the gallery', () => {
  it('reads the location and date taken from the photo and opens the review', async () => {
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(mockedLaunchImageLibrary).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ['images'], exif: true, quality: 1 }),
    );
    expect(screen).toHavePathname('/capture/review');
    expect(screen.getByLabelText('Photo you picked')).toBeOnTheScreen();
    expect(screen.getByText('Location from photo (35.65858, 139.74543)')).toBeOnTheScreen();
    expect(screen.getByText(`Taken ${formatTakenAt(tokyoTakenAt)}`)).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft).toMatchObject({
      source: 'gallery',
      photo: { uri: 'file:///cache/picked.jpg', width: 4032, height: 3024 },
      capturedAt: tokyoTakenAt,
      exifLocation: { lat: 35.658581, lng: 139.745433 },
      deviceLocation: null,
    });
    // Where the phone is now says nothing about where an older photo was taken.
    expect(mockedGetDeviceLocation).not.toHaveBeenCalled();
  });

  it('falls back to a manual pin and today when the photo has no EXIF', async () => {
    mockedLaunchImageLibrary.mockResolvedValue(picked(null));
    const before = Date.now();
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(
      screen.getByText("This photo has no location. You'll place a pin on the map next."),
    ).toBeOnTheScreen();
    const draft = useCaptureDraftStore.getState().draft;
    expect(draft?.exifLocation).toBeNull();
    expect(draft?.capturedAt.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('stays on the camera when the picker is cancelled', async () => {
    mockedLaunchImageLibrary.mockResolvedValue({ canceled: true, assets: null });
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(screen).toHavePathname('/capture');
    expect(useCaptureDraftStore.getState().draft).toBeNull();
  });

  it('shows an error when the photo cannot be opened', async () => {
    mockedLaunchImageLibrary.mockRejectedValue(new Error('picker failed'));
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(screen).toHavePathname('/capture');
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't open that photo. Try another one.",
    );
  });

  it('works without camera access', async () => {
    mockPermissions.camera = { current: blocked, afterRequest: blocked };
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(screen).toHavePathname('/capture/review');
    expect(useCaptureDraftStore.getState().draft?.source).toBe('gallery');
  });

  it('explains a failed pick on the camera permission screen', async () => {
    mockPermissions.camera = { current: undetermined, afterRequest: granted };
    mockedLaunchImageLibrary.mockRejectedValue(new Error('picker failed'));
    const user = await renderCapture();

    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't open that photo. Try another one.",
    );
  });

  it('chooses another photo from the review screen', async () => {
    const user = await renderCapture();
    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));
    mockedLaunchImageLibrary.mockResolvedValue(picked(null, 'file:///cache/other.jpg'));

    await user.press(screen.getByRole('button', { name: 'Choose another' }));

    expect(screen).toHavePathname('/capture/review');
    expect(useCaptureDraftStore.getState().draft?.photo.uri).toBe('file:///cache/other.jpg');
    expect(screen.getByText(/This photo has no location/)).toBeOnTheScreen();
  });

  it('keeps the photo when choosing another is cancelled or fails', async () => {
    const user = await renderCapture();
    await user.press(screen.getByRole('button', { name: 'Choose from gallery' }));

    mockedLaunchImageLibrary.mockResolvedValue({ canceled: true, assets: null });
    await user.press(screen.getByRole('button', { name: 'Choose another' }));
    expect(useCaptureDraftStore.getState().draft?.photo.uri).toBe('file:///cache/picked.jpg');

    mockedLaunchImageLibrary.mockRejectedValue(new Error('picker failed'));
    await user.press(screen.getByRole('button', { name: 'Choose another' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      "Couldn't open that photo. Try another one.",
    );
    expect(useCaptureDraftStore.getState().draft?.photo.uri).toBe('file:///cache/picked.jpg');
  });
});

describe('review without a photo', () => {
  it('points back to the camera', async () => {
    await renderCapture('/capture/review');

    expect(screen.getByRole('heading', { name: 'No photo yet' })).toBeOnTheScreen();
  });
});
