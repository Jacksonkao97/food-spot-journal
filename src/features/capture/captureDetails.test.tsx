import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, userEvent, waitFor, within } from '@testing-library/react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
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

import { CaptureDetailsScreen } from './CaptureDetailsScreen';
import { CaptureLayout } from './CaptureLayout';
import { CaptureLocationScreen } from './CaptureLocationScreen';
import { CaptureReviewScreen } from './CaptureReviewScreen';
import { useCaptureDraftStore } from './captureDraftStore';
import { getDeviceLocation } from './deviceLocation';

jest.mock('@/features/photos/photoStorage', () => ({
  storePhoto: jest.fn(),
  deletePhoto: jest.fn(),
}));
jest.mock('@/features/spots/addressLookup', () => ({ lookupAddress: jest.fn() }));
jest.mock('./deviceLocation', () => ({ getDeviceLocation: jest.fn() }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

// Jest uses __mocks__/react-native-maps.tsx automatically; it adds this mock.
const { mockAnimateToRegion } = maps as unknown as { mockAnimateToRegion: jest.Mock };
const mockedStorePhoto = jest.mocked(storePhoto);
const mockedDeletePhoto = jest.mocked(deletePhoto);
const mockedLookupAddress = jest.mocked(lookupAddress);
const mockedGetDeviceLocation = jest.mocked(getDeviceLocation);

const photo = { uri: 'file:///cache/meal.jpg', width: 4032, height: 3024 };
const stored = { localPath: 'photos/stored.jpg', width: 1600, height: 1200 };
const takenAt = new Date('2026-11-20T10:42:10Z');
const shibuya: Coordinates = { lat: 35.661777, lng: 139.704051 };
/** About 20 m north of `shibuya`. */
const nextDoor: Coordinates = { lat: 35.661957, lng: 139.704051 };

let repos: TestRepositories;

function DataProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient({ gcTime: Infinity })}>
      <RepositoryProvider repositories={repos}>{children}</RepositoryProvider>
    </QueryClientProvider>
  );
}

function SpotProbe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Text>Spot {id}</Text>;
}

const routes = {
  _layout: () => <Stack />,
  index: () => null,
  'capture/_layout': CaptureLayout,
  'capture/index': () => null,
  'capture/review': CaptureReviewScreen,
  'capture/details': CaptureDetailsScreen,
  'capture/location': CaptureLocationScreen,
  'spot/[id]': SpotProbe,
};

async function renderDetails(initialUrl = '/capture/details') {
  const result = await renderRouter(routes, { initialUrl, wrapper: DataProviders });
  return { ...result, user: userEvent.setup() };
}

const startGalleryDraft = (exifLocation: Coordinates | null) =>
  useCaptureDraftStore.getState().startGalleryDraft(photo, takenAt, exifLocation);

const save = () => screen.getByRole('button', { name: 'Save' });

beforeEach(() => {
  jest.clearAllMocks();
  repos = createTestRepositories();
  mockedStorePhoto.mockResolvedValue(stored);
  mockedDeletePhoto.mockReturnValue(true);
  mockedLookupAddress.mockResolvedValue('1-22-7 Jinnan, Shibuya');
  mockedGetDeviceLocation.mockResolvedValue(null);
  useCaptureDraftStore.getState().reset();
});

afterEach(() => repos.close());

describe('review', () => {
  it('continues to the details form', async () => {
    startGalleryDraft(shibuya);
    const { user, getPathname } = await renderDetails('/capture/review');

    await user.press(screen.getByRole('button', { name: 'Continue' }));

    expect(getPathname()).toBe('/capture/details');
    expect(screen.getByLabelText('Dish')).toBeOnTheScreen();
  });

  it('goes straight to the pin when the photo has no location', async () => {
    startGalleryDraft(null);
    const { user, getPathname } = await renderDetails('/capture/review');

    await user.press(screen.getByRole('button', { name: 'Place pin' }));

    expect(getPathname()).toBe('/capture/location');
    await fireEvent.press(screen.getByTestId('map-view'), {
      nativeEvent: { coordinate: { latitude: shibuya.lat, longitude: shibuya.lng } },
    });
    await user.press(screen.getByRole('button', { name: 'Use this location' }));

    expect(getPathname()).toBe('/capture/details');
    expect(screen.getByText('Pin you placed')).toBeOnTheScreen();
  });

  it('offers Settings when Android hid the photo location', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    useCaptureDraftStore.getState().startGalleryDraft(photo, takenAt, null, true);
    const { user } = await renderDetails('/capture/review');

    expect(screen.getByText(/Photo locations are turned off for this app/)).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Open settings' }));

    expect(openSettings).toHaveBeenCalled();
  });

  it('does not offer Settings for a photo that simply has no location', async () => {
    startGalleryDraft(null);
    await renderDetails('/capture/review');

    expect(screen.queryByRole('button', { name: 'Open settings' })).not.toBeOnTheScreen();
  });
});

describe('validation', () => {
  it('lists what is missing and saves nothing', async () => {
    startGalleryDraft(null);
    const { user } = await renderDetails();

    await user.press(save());

    expect(await screen.findByText('Place a pin where you ate')).toBeOnTheScreen();
    expect(screen.getByText('Give the spot a name')).toBeOnTheScreen();
    expect(screen.getByText('Name the dish')).toBeOnTheScreen();
    expect(screen.getByText('Pick a rating')).toBeOnTheScreen();
    expect(mockedStorePhoto).not.toHaveBeenCalled();
  });

  it('clears an error once the field is fixed', async () => {
    startGalleryDraft(shibuya);
    const { user } = await renderDetails();

    await user.press(save());
    expect(await screen.findByText('Name the dish')).toBeOnTheScreen();

    await user.type(screen.getByLabelText('Dish'), 'Tonkotsu ramen');

    await waitFor(() => expect(screen.queryByText('Name the dish')).not.toBeOnTheScreen());
  });
});

describe('nearby spot suggestions', () => {
  it('starts a new spot, with the address filled in, when nothing is nearby', async () => {
    startGalleryDraft(shibuya);
    await renderDetails();

    expect(screen.getByRole('heading', { name: 'New spot' })).toBeOnTheScreen();
    expect(screen.queryByLabelText('Spot')).not.toBeOnTheScreen();
    expect(await screen.findByDisplayValue('1-22-7 Jinnan, Shibuya')).toBeOnTheScreen();
    expect(mockedLookupAddress).toHaveBeenCalledWith(shibuya);
  });

  it('lists logged spots within 50 m, nearest first, and picks the nearest', async () => {
    repos.spots.create({ name: 'Far Away Curry', lat: 35.67, lng: 139.71 });
    repos.spots.create({ name: 'Next Door Gyoza', ...nextDoor });
    repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    startGalleryDraft(shibuya);
    await renderDetails();

    expect(await screen.findByRole('heading', { name: 'Where did you eat?' })).toBeOnTheScreen();
    const options = within(screen.getByLabelText('Spot')).getAllByRole('radio');
    const names = [
      'Ichiran Shibuya, 0 m away · 0 visits',
      'Next Door Gyoza, 20 m away · 0 visits',
      "New spot, Somewhere you haven't logged yet",
    ];
    expect(options).toHaveLength(names.length);
    names.forEach((name, i) => expect(options[i]).toHaveAccessibleName(name));
    expect(screen.getByRole('radio', { name: /Ichiran Shibuya/ })).toBeChecked();
    expect(screen.queryByLabelText('Spot name')).not.toBeOnTheScreen();
  });

  it('shows the new spot fields when the user picks New spot', async () => {
    repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    startGalleryDraft(shibuya);
    const { user } = await renderDetails();

    await user.press(await screen.findByRole('radio', { name: /^New spot/ }));

    expect(screen.getByRole('radio', { name: /^New spot/ })).toBeChecked();
    expect(screen.getByLabelText('Spot name')).toBeOnTheScreen();
  });

  it("doesn't replace an address the user typed", async () => {
    let resolveAddress!: (address: string | null) => void;
    mockedLookupAddress.mockReturnValue(new Promise((r) => (resolveAddress = r)));
    startGalleryDraft(shibuya);
    const { user } = await renderDetails();

    await user.type(screen.getByLabelText('Address'), 'Basement floor');
    await act(async () => resolveAddress('1-22-7 Jinnan, Shibuya'));

    expect(screen.getByLabelText('Address')).toHaveDisplayValue('Basement floor');
  });
});

describe('saving', () => {
  async function fillMeal(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Dish'), 'Tonkotsu ramen');
    await user.press(screen.getByRole('radio', { name: '4 stars' }));
    await user.type(screen.getByLabelText('Notes'), 'Extra firm noodles');
  }

  it('creates the spot, entry and photo, then opens the spot', async () => {
    startGalleryDraft(shibuya);
    const { user, getPathname } = await renderDetails();
    await screen.findByDisplayValue('1-22-7 Jinnan, Shibuya');

    await user.type(screen.getByLabelText('Spot name'), 'Ichiran Shibuya');
    await fillMeal(user);
    await user.press(save());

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
    expect(mockedStorePhoto).toHaveBeenCalledWith(photo.uri, expect.any(Function));
    expect(getPathname()).toBe(`/spot/${spot!.id}`);
    expect(screen.getByText(`Spot ${spot!.id}`)).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft).toBeNull();
  });

  it('adds the visit to the suggested spot', async () => {
    const spot = repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    startGalleryDraft(nextDoor);
    const { user, getPathname } = await renderDetails();
    expect(await screen.findByRole('radio', { name: /Ichiran Shibuya/ })).toBeChecked();

    await fillMeal(user);
    await user.press(save());

    expect(repos.spots.list()).toEqual([expect.objectContaining({ id: spot.id, visitCount: 1 })]);
    // The entry keeps where this meal was eaten; the spot keeps its own pin.
    expect(repos.entries.listBySpot(spot.id)).toEqual([expect.objectContaining(nextDoor)]);
    expect(getPathname()).toBe(`/spot/${spot.id}`);
  });

  it('says so and stays on the form when saving fails', async () => {
    mockedStorePhoto.mockRejectedValue(new Error('disk full'));
    startGalleryDraft(shibuya);
    const { user, getPathname } = await renderDetails();

    await user.type(screen.getByLabelText('Spot name'), 'Ichiran Shibuya');
    await fillMeal(user);
    await user.press(save());

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't save this meal. Please try again.",
    );
    expect(getPathname()).toBe('/capture/details');
    expect(repos.spots.list()).toEqual([]);
  });
});

describe('adding another visit to a spot', () => {
  const addVisitTo = (spotId: string) => useCaptureDraftStore.getState().setTargetSpotId(spotId);
  const farAway: Coordinates = { lat: 35.689487, lng: 139.691706 };

  async function fillMeal(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Dish'), 'Gyoza');
    await user.press(screen.getByRole('radio', { name: '3 stars' }));
  }

  it('picks the spot over a nearer one', async () => {
    repos.spots.create({ name: 'Next Door Gyoza', ...nextDoor });
    const target = repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    addVisitTo(target.id);
    startGalleryDraft(nextDoor);
    await renderDetails();

    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /^Ichiran Shibuya/ })).toBeChecked(),
    );
    expect(screen.getByRole('radio', { name: /^Next Door Gyoza/ })).not.toBeChecked();
  });

  it('offers the spot even when the photo was taken elsewhere', async () => {
    const target = repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    addVisitTo(target.id);
    startGalleryDraft(farAway);
    const { user } = await renderDetails();

    const option = await screen.findByRole('radio', { name: /^Ichiran Shibuya, 3\.\d km away/ });
    await waitFor(() => expect(option).toBeChecked());

    await fillMeal(user);
    await user.press(save());

    // The entry keeps where the photo was taken.
    await waitFor(() =>
      expect(repos.entries.listBySpot(target.id)).toEqual([expect.objectContaining(farAway)]),
    );
  });

  it("uses the spot's location when the photo has none", async () => {
    const target = repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    addVisitTo(target.id);
    startGalleryDraft(null);
    const { user, getPathname } = await renderDetails();

    expect(await screen.findByText("The spot's location")).toBeOnTheScreen();
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /^Ichiran Shibuya/ })).toBeChecked(),
    );

    await fillMeal(user);
    await user.press(save());

    await waitFor(() => expect(getPathname()).toBe(`/spot/${target.id}`));
    expect(repos.spots.list()).toEqual([expect.objectContaining({ id: target.id, visitCount: 1 })]);
    expect(repos.entries.listBySpot(target.id)).toEqual([
      expect.objectContaining({ dishName: 'Gyoza', ...shibuya }),
    ]);
  });

  it('can still go to a new spot instead', async () => {
    const target = repos.spots.create({ name: 'Ichiran Shibuya', ...shibuya });
    addVisitTo(target.id);
    startGalleryDraft(shibuya);
    const { user } = await renderDetails();
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: /^Ichiran Shibuya/ })).toBeChecked(),
    );

    await user.press(screen.getByRole('radio', { name: /^New spot/ }));

    expect(screen.getByRole('radio', { name: /^New spot/ })).toBeChecked();
    expect(screen.getByLabelText('Spot name')).toBeOnTheScreen();
  });
});

describe('fixing the location', () => {
  it('places a pin when the photo has no location', async () => {
    startGalleryDraft(null);
    const { user, getPathname } = await renderDetails();

    expect(screen.getByText('No location yet')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Place pin' }));
    expect(getPathname()).toBe('/capture/location');
    expect(screen.getByText('Tap the map to place the pin.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Use this location' })).toBeDisabled();

    await fireEvent.press(screen.getByTestId('map-view'), {
      nativeEvent: { coordinate: { latitude: shibuya.lat, longitude: shibuya.lng } },
    });
    expect(screen.getByText('Drag the pin or tap the map to move it.')).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Use this location' }));

    expect(getPathname()).toBe('/capture/details');
    expect(screen.getByText('Pin you placed')).toBeOnTheScreen();
    expect(useCaptureDraftStore.getState().draft?.manualLocation).toEqual(shibuya);
    expect(await screen.findByDisplayValue('1-22-7 Jinnan, Shibuya')).toBeOnTheScreen();
  });

  it('moves the pin by dragging it', async () => {
    startGalleryDraft(shibuya);
    const { user } = await renderDetails('/capture/details');

    expect(screen.getByText('Location from photo')).toBeOnTheScreen();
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
    startGalleryDraft(null);
    await renderDetails('/capture/location');

    await waitFor(() =>
      expect(mockAnimateToRegion).toHaveBeenCalledWith(
        expect.objectContaining({ latitude: shibuya.lat, longitude: shibuya.lng }),
      ),
    );
  });

  it('clears the missing location error once a pin is placed', async () => {
    startGalleryDraft(null);
    const { user } = await renderDetails();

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
