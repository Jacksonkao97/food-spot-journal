import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, fireEvent, userEvent, waitFor, within } from '@testing-library/react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Linking, Text } from 'react-native';
import * as maps from 'react-native-maps';

import { createQueryClient } from '@/data/queryClient';
import { queryKeys } from '@/data/queryKeys';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import type { NewEntry } from '@/features/entries/entry.schema';
import { getDeviceLocation } from '@/features/capture/deviceLocation';
import type { Coordinates } from '@/lib/geo';
import { regionAround, regionForPoints } from '@/lib/mapRegion';

import { MapScreen } from './MapScreen';
import { hasLocationPermission, locateMe } from './locateMe';

jest.mock('./locateMe', () => ({ locateMe: jest.fn(), hasLocationPermission: jest.fn() }));
jest.mock('@/features/capture/deviceLocation', () => ({ getDeviceLocation: jest.fn() }));
jest.mock('@/features/photos/photoStorage', () => ({
  photoUri: (localPath: string) => `file:///documents/${localPath}`,
}));

// Jest uses __mocks__/react-native-maps.tsx automatically; it adds this mock.
const { mockAnimateToRegion } = maps as unknown as { mockAnimateToRegion: jest.Mock };
const mockedGetDeviceLocation = jest.mocked(getDeviceLocation);
const mockedLocateMe = jest.mocked(locateMe);
const mockedHasLocationPermission = jest.mocked(hasLocationPermission);

const taipei: Coordinates = { lat: 25.033, lng: 121.5654 };
const tokyo: Coordinates = { lat: 35.6618, lng: 139.704 };

let repos: TestRepositories;
let queryClient: QueryClient;

function DataProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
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
  index: MapScreen,
  'spot/[id]': SpotProbe,
};

async function renderMap() {
  const result = await renderRouter(routes, { initialUrl: '/', wrapper: DataProviders });
  await screen.findByTestId('map-view');
  return { ...result, user: userEvent.setup() };
}

/** Logs a visit, creating the spot on the first call for a name. */
function logVisit(
  name: string,
  at: Coordinates,
  overrides: Partial<Omit<NewEntry, 'spot'>> = {},
): string {
  const existing = repos.spots.list().find((s) => s.name === name);
  const entry = repos.entries.create({
    spot: existing
      ? { type: 'existing', spotId: existing.id }
      : { type: 'new', spot: { name, ...at } },
    dishName: 'Noodles',
    rating: 4,
    visitedAt: new Date('2026-11-14T12:00:00Z'),
    ...at,
    photo: { localPath: `photos/${name}.jpg`, width: 1600, height: 1200 },
    ...overrides,
  });
  return entry.spotId;
}

const markers = () => screen.queryAllByTestId('map-marker');

beforeEach(() => {
  jest.clearAllMocks();
  repos = createTestRepositories();
  queryClient = createQueryClient({ gcTime: Infinity });
  mockedHasLocationPermission.mockResolvedValue(false);
  mockedGetDeviceLocation.mockResolvedValue(null);
});

afterEach(() => repos.close());

describe('empty journal', () => {
  it('shows the map with a hint to log the first meal', async () => {
    await renderMap();

    expect(screen.getByRole('heading', { name: 'No spots yet' })).toBeOnTheScreen();
    expect(markers()).toHaveLength(0);
  });

  it('flies to the first spot once it is saved', async () => {
    await renderMap();

    logVisit('Ramen Spot', taipei);
    await act(() => queryClient.invalidateQueries({ queryKey: queryKeys.spots.all }));

    await waitFor(() => expect(mockAnimateToRegion).toHaveBeenCalledWith(regionAround(taipei)));
    // The map reports its new region once the animation ends.
    await fireEvent(screen.getByTestId('map-view'), 'regionChangeComplete', regionAround(taipei));

    expect(screen.getByLabelText('Ramen Spot, 1 visit')).toBeOnTheScreen();
    expect(screen.queryByRole('heading', { name: 'No spots yet' })).not.toBeOnTheScreen();
  });
});

describe('markers', () => {
  it('opens on all spots, one marker each when they are far apart', async () => {
    logVisit('Ramen Spot', taipei);
    logVisit('Ramen Spot', taipei);
    logVisit('Tokyo Sushi', tokyo);
    await renderMap();

    expect(screen.getByTestId('map-view').props.initialRegion).toEqual(
      regionForPoints([taipei, tokyo]),
    );
    expect(screen.getByLabelText('Ramen Spot, 2 visits')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tokyo Sushi, 1 visit')).toBeOnTheScreen();
    expect(screen.queryByRole('heading', { name: 'No spots yet' })).not.toBeOnTheScreen();
  });

  it('clusters nearby spots and zooms in when the cluster is tapped', async () => {
    logVisit('Ramen Spot', taipei);
    logVisit('Dumpling House', { lat: 25.035, lng: 121.567 });
    logVisit('Night Market', { lat: 25.031, lng: 121.563 });
    logVisit('Tokyo Sushi', tokyo);
    await renderMap();

    const cluster = screen.getByLabelText('3 spots here. Zoom in to see them.');
    expect(within(cluster).getByText('3')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tokyo Sushi, 1 visit')).toBeOnTheScreen();

    await fireEvent.press(cluster);

    expect(mockAnimateToRegion).toHaveBeenCalledTimes(1);
    const zoomed = mockAnimateToRegion.mock.calls[0]?.[0];
    expect(zoomed.longitudeDelta).toBeLessThan(1);

    // The map reports the new region once it settles; the cluster splits apart.
    await fireEvent(screen.getByTestId('map-view'), 'regionChangeComplete', zoomed);

    expect(screen.queryByLabelText('3 spots here. Zoom in to see them.')).not.toBeOnTheScreen();
    expect(markers().length).toBeGreaterThan(1);

    // Zoomed in far enough, every spot has its own marker.
    await fireEvent(screen.getByTestId('map-view'), 'regionChangeComplete', regionAround(taipei));

    expect(screen.queryByLabelText(/spots here/)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Ramen Spot, 1 visit')).toBeOnTheScreen();
    expect(screen.getByLabelText('Dumpling House, 1 visit')).toBeOnTheScreen();
    expect(screen.getByLabelText('Night Market, 1 visit')).toBeOnTheScreen();
  });
});

describe('preview card', () => {
  async function openPreview() {
    const spotId = logVisit('Ramen Spot', taipei, {
      rating: 5,
      visitedAt: new Date('2026-11-01'),
    });
    logVisit('Ramen Spot', taipei, { rating: 4, visitedAt: new Date('2026-11-10') });
    const result = await renderMap();
    await fireEvent.press(screen.getByLabelText('Ramen Spot, 2 visits'));
    return { ...result, spotId };
  }

  it('shows the spot’s name, visits, average rating and latest photo', async () => {
    await openPreview();

    expect(screen.getByRole('heading', { name: 'Ramen Spot' })).toBeOnTheScreen();
    expect(screen.getByText('2 visits')).toBeOnTheScreen();
    expect(screen.getByLabelText('Rated 4.5 out of 5')).toBeOnTheScreen();
    const photo = await screen.findByLabelText('Latest meal at Ramen Spot');
    // Both visits are at the same spot; the newer one's photo wins.
    expect(photo.props.source).toEqual([
      expect.objectContaining({ uri: 'file:///documents/photos/Ramen Spot.jpg' }),
    ]);
  });

  it('opens the spot when tapped', async () => {
    const { user, getPathname, spotId } = await openPreview();

    await user.press(screen.getByRole('button', { name: 'Open Ramen Spot' }));

    expect(getPathname()).toBe(`/spot/${spotId}`);
    expect(screen.getByText(`Spot ${spotId}`)).toBeOnTheScreen();
  });

  it('closes with its close button or a tap on the map', async () => {
    const { user } = await openPreview();

    await user.press(screen.getByRole('button', { name: 'Close preview' }));
    expect(screen.queryByRole('button', { name: 'Open Ramen Spot' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Ramen Spot, 2 visits'));
    expect(screen.getByRole('button', { name: 'Open Ramen Spot' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('map-view'), {
      nativeEvent: { coordinate: { latitude: 25, longitude: 121 } },
    });
    expect(screen.queryByRole('button', { name: 'Open Ramen Spot' })).not.toBeOnTheScreen();
  });

  it('stays open when iOS reports the marker tap to the map as well', async () => {
    await openPreview();

    await fireEvent.press(screen.getByTestId('map-view'), {
      nativeEvent: { action: 'marker-press', coordinate: { latitude: 25, longitude: 121 } },
    });

    expect(screen.getByRole('button', { name: 'Open Ramen Spot' })).toBeOnTheScreen();
  });

  it('says so when a spot has no rated visits left', async () => {
    const spotId = logVisit('Ramen Spot', taipei);
    for (const entry of repos.entries.listBySpot(spotId)) repos.entries.softDelete(entry.id);
    await renderMap();

    await fireEvent.press(screen.getByLabelText('Ramen Spot, 0 visits'));

    expect(screen.getByText('0 visits')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Rated/)).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Latest meal at Ramen Spot')).not.toBeOnTheScreen();
  });

  it('opens directions to the spot in the maps app', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    const { user } = await openPreview();

    await user.press(screen.getByRole('button', { name: 'Directions' }));

    expect(openURL).toHaveBeenCalledWith(expect.stringContaining(`${taipei.lat},${taipei.lng}`));
  });
});

describe('search and filters', () => {
  beforeEach(() => {
    logVisit('Ramen Spot', taipei, { rating: 5 });
    logVisit('Ramen Spot', taipei, { rating: 5 });
    logVisit('Ramen Spot', taipei, { rating: 4 });
    logVisit('Sushi Bar', tokyo, { rating: 3 });
  });

  it('shows only the spots whose name matches the search', async () => {
    const { user } = await renderMap();
    expect(markers()).toHaveLength(2);

    await user.type(screen.getByLabelText('Find a spot or a street'), 'sushi');

    expect(markers()).toHaveLength(1);
    expect(screen.getByLabelText('Sushi Bar, 1 visit')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Clear search' }));
    expect(markers()).toHaveLength(2);
  });

  it('says so when nothing matches', async () => {
    const { user } = await renderMap();

    await user.type(screen.getByLabelText('Find a spot or a street'), 'pizza');

    expect(markers()).toHaveLength(0);
    expect(screen.getByText('No spots match. Try another name or filter.')).toBeOnTheScreen();
  });

  it('filters to regulars and top-rated spots', async () => {
    const { user } = await renderMap();
    expect(screen.getByRole('button', { name: 'All' })).toBeSelected();

    await user.press(screen.getByRole('button', { name: 'Regulars' }));
    expect(screen.getByRole('button', { name: 'Regulars' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'All' })).not.toBeSelected();
    expect(markers()).toHaveLength(1);
    expect(screen.getByLabelText('Ramen Spot, 3 visits')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Top rated' }));
    expect(markers()).toHaveLength(1);
    expect(screen.getByLabelText('Ramen Spot, 3 visits')).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'All' }));
    expect(markers()).toHaveLength(2);
  });
});

describe('opened from a spot page', () => {
  it('picks the spot and centres the map on it', async () => {
    const spotId = logVisit('Ramen Spot', taipei);
    logVisit('Sushi Bar', tokyo);

    await renderRouter(routes, { initialUrl: `/?spotId=${spotId}`, wrapper: DataProviders });
    await screen.findByTestId('map-view');

    expect(screen.getByRole('heading', { name: 'Ramen Spot' })).toBeOnTheScreen();
    expect(screen.getByTestId('map-view').props.initialRegion).toEqual(regionAround(taipei));
  });
});

describe('where the map opens', () => {
  const kyoto: Coordinates = { lat: 35.0116, lng: 135.7681 };

  it('goes to the phone when its location arrives, with the blue dot', async () => {
    logVisit('Ramen Spot', taipei);
    mockedGetDeviceLocation.mockResolvedValue(kyoto);
    await renderMap();

    await waitFor(() => expect(mockAnimateToRegion).toHaveBeenCalledWith(regionAround(kyoto)));
    expect(screen.getByTestId('map-view').props.showsUserLocation).toBe(true);
  });

  it('opens right there when the location is already known', async () => {
    logVisit('Ramen Spot', taipei);
    queryClient.setQueryData(queryKeys.deviceLocation, kyoto);
    await renderMap();

    expect(screen.getByTestId('map-view').props.initialRegion).toEqual(regionAround(kyoto));
    expect(mockAnimateToRegion).not.toHaveBeenCalled();
  });

  it('stays put when the user moved the map before the location arrived', async () => {
    let resolve!: (coords: Coordinates) => void;
    mockedGetDeviceLocation.mockReturnValue(new Promise((r) => (resolve = r)));
    logVisit('Ramen Spot', taipei);
    await renderMap();

    await fireEvent(screen.getByTestId('map-view'), 'panDrag');
    await act(async () => resolve(kyoto));

    await waitFor(() => expect(screen.getByTestId('map-view').props.showsUserLocation).toBe(true));
    expect(mockAnimateToRegion).not.toHaveBeenCalled();
  });

  it('stays on the spot it was opened for', async () => {
    const spotId = logVisit('Ramen Spot', taipei);
    mockedGetDeviceLocation.mockResolvedValue(kyoto);
    await renderRouter(routes, { initialUrl: `/?spotId=${spotId}`, wrapper: DataProviders });

    await waitFor(() => expect(screen.getByTestId('map-view').props.showsUserLocation).toBe(true));
    expect(mockAnimateToRegion).not.toHaveBeenCalledWith(regionAround(kyoto));
  });
});

describe('centre on me', () => {
  const centreOnMe = () => screen.getByRole('button', { name: 'Centre on me' });

  it('shows where the user is when location was already allowed', async () => {
    mockedHasLocationPermission.mockResolvedValue(true);
    await renderMap();

    expect(screen.getByTestId('map-view').props.showsUserLocation).toBe(true);
  });

  it('moves the map to the phone’s location', async () => {
    mockedLocateMe.mockResolvedValue({ status: 'found', location: taipei });
    const { user } = await renderMap();
    expect(screen.getByTestId('map-view').props.showsUserLocation).toBe(false);

    await user.press(centreOnMe());

    expect(mockAnimateToRegion).toHaveBeenCalledWith(regionAround(taipei));
    expect(screen.getByTestId('map-view').props.showsUserLocation).toBe(true);
  });

  it('asks again later when permission was refused this time', async () => {
    mockedLocateMe.mockResolvedValue({ status: 'denied', canAskAgain: true });
    const { user } = await renderMap();

    await user.press(centreOnMe());

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Allow location access to centre the map on you.',
    );
    expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeOnTheScreen();
    expect(mockAnimateToRegion).not.toHaveBeenCalled();
  });

  it('points to Settings once permission is blocked', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    mockedLocateMe.mockResolvedValue({ status: 'denied', canAskAgain: false });
    const { user } = await renderMap();

    await user.press(centreOnMe());
    await user.press(screen.getByRole('button', { name: 'Settings' }));

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Location access is off for Food Spot Journal.',
    );
    expect(openSettings).toHaveBeenCalled();
  });

  it('explains when no location fix arrives, and the notice can be dismissed', async () => {
    mockedLocateMe.mockResolvedValue({ status: 'unavailable' });
    const { user } = await renderMap();

    await user.press(centreOnMe());
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't find your location.", {
      exact: false,
    });

    await user.press(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('alert')).not.toBeOnTheScreen();
  });
});

describe('errors', () => {
  it('offers a retry when the spots cannot be read', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const list = jest.spyOn(repos.spots, 'list').mockImplementationOnce(() => {
      throw new Error('disk on fire');
    });
    await renderRouter(routes, { initialUrl: '/', wrapper: DataProviders });
    const user = userEvent.setup();

    expect(
      await screen.findByRole('heading', { name: "Couldn't load your spots" }),
    ).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByTestId('map-view')).toBeOnTheScreen();
    expect(list).toHaveBeenCalledTimes(2);
  });
});
