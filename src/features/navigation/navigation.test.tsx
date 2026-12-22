import { QueryClientProvider } from '@tanstack/react-query';
import { userEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';

import { AddSheetScreen } from '@/features/capture/AddSheetScreen';
import { CaptureLayout } from '@/features/capture/CaptureLayout';
import { CaptureLocationScreen } from '@/features/capture/CaptureLocationScreen';
import { CaptureScreen } from '@/features/capture/CaptureScreen';
import { getDeviceLocation } from '@/features/capture/deviceLocation';
import { EditEntryScreen } from '@/features/entries/EditEntryScreen';
import { EntryDetailScreen } from '@/features/entries/EntryDetailScreen';
import { JournalScreen } from '@/features/journal/JournalScreen';
import { askForLocation } from '@/features/map/locateMe';
import { MapScreen } from '@/features/map/MapScreen';
import { PassportScreen } from '@/features/passport/PassportScreen';
import { YouScreen } from '@/features/profile/YouScreen';
import { EditSpotScreen } from '@/features/spots/EditSpotScreen';
import { SpotDetailScreen } from '@/features/spots/SpotDetailScreen';

import { RootStack } from './RootStack';
import { TabsLayout } from './TabsLayout';

jest.mock('@/features/capture/deviceLocation', () => ({
  getDeviceLocation: jest.fn().mockResolvedValue(null),
}));
jest.mock('@/features/map/locateMe', () => ({
  locateMe: jest.fn(),
  askForLocation: jest.fn().mockResolvedValue(false),
  hasLocationPermission: jest.fn().mockResolvedValue(false),
}));

jest.mock('expo-camera', () => ({
  useCameraPermissions: () => {
    const granted = { granted: true, canAskAgain: true, status: 'granted' };
    return [granted, jest.fn().mockResolvedValue(granted), jest.fn()];
  },
  CameraView: () => null,
}));

let repos: TestRepositories;

beforeEach(() => {
  jest.mocked(askForLocation).mockClear();
  repos = createTestRepositories();
});

afterEach(() => repos.close());

/** Stands in for RootLayout's providers, with an in-memory database instead of the real one. */
function DataProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient({ gcTime: Infinity })}>
      <RepositoryProvider repositories={repos}>{children}</RepositoryProvider>
    </QueryClientProvider>
  );
}

/** Mirrors src/app; RootLayout's providers are replaced by `DataProviders`. */
const routes = {
  _layout: RootStack,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': PassportScreen,
  '(tabs)/map': MapScreen,
  '(tabs)/journal': JournalScreen,
  '(tabs)/you': YouScreen,
  'capture/_layout': CaptureLayout,
  'capture/index': AddSheetScreen,
  'capture/camera': CaptureScreen,
  'capture/location': CaptureLocationScreen,
  'spot/[id]/index': SpotDetailScreen,
  'spot/[id]/edit': EditSpotScreen,
  'entry/[id]/index': EntryDetailScreen,
  'entry/[id]/edit': EditEntryScreen,
};

async function renderApp(initialUrl = '/') {
  await renderRouter(routes, { initialUrl, wrapper: DataProviders });
  return userEvent.setup();
}

describe('navigation shell', () => {
  it('opens on the Passport tab', async () => {
    await renderApp();

    expect(screen).toHavePathname('/');
    expect(
      await screen.findByRole('heading', { name: 'Your passport is empty' }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Passport' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Map' })).not.toBeSelected();
  });

  it.each([
    ['Map', '/map'],
    ['Journal', '/journal'],
    ['You', '/you'],
  ])('switches to the %s tab', async (tab, path) => {
    const user = await renderApp();

    await user.press(screen.getByRole('tab', { name: tab }));

    expect(screen).toHavePathname(path);
    expect(screen.getByRole('tab', { name: tab })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Passport' })).not.toBeSelected();
  });

  it('asks for location when it opens, then looks up where the phone is', async () => {
    jest.mocked(askForLocation).mockResolvedValueOnce(true);
    jest.mocked(getDeviceLocation).mockClear();

    await renderApp();

    expect(askForLocation).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(getDeviceLocation).toHaveBeenCalledTimes(1));
  });

  it('opens the add drawer from the + button and closes it with a tap outside', async () => {
    const user = await renderApp('/journal');

    await user.press(screen.getByRole('button', { name: 'Add a meal' }));

    expect(screen).toHavePathname('/capture');
    expect(await screen.findByRole('heading', { name: 'Add a meal' })).toBeOnTheScreen();

    await user.press(screen.getByRole('button', { name: 'Close' }));

    expect(screen).toHavePathname('/journal');
  });

  it('opens the camera from the drawer and goes back to it', async () => {
    const user = await renderApp('/journal');
    await user.press(screen.getByRole('button', { name: 'Add a meal' }));

    await user.press(await screen.findByRole('button', { name: 'Take a photo' }));

    expect(screen).toHavePathname('/capture/camera');

    await user.press(await screen.findByRole('button', { name: 'Close' }));

    expect(screen).toHavePathname('/capture');
  });

  it.each([
    ['/spot/spot-1', 'Spot not found'],
    ['/spot/spot-1/edit', 'Spot not found'],
    ['/entry/entry-1', 'Meal not found'],
    ['/entry/entry-1/edit', 'Meal not found'],
  ])('says so when %s does not exist', async (url, heading) => {
    await renderApp(url);

    expect(screen).toHavePathname(url);
    expect(await screen.findByRole('heading', { name: heading })).toBeOnTheScreen();
  });
});
