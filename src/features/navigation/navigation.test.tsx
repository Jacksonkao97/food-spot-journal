import { QueryClientProvider } from '@tanstack/react-query';
import { userEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';

import { CaptureLayout } from '@/features/capture/CaptureLayout';
import { CaptureReviewScreen } from '@/features/capture/CaptureReviewScreen';
import { CaptureScreen } from '@/features/capture/CaptureScreen';
import { EditEntryScreen } from '@/features/entries/EditEntryScreen';
import { EntryDetailScreen } from '@/features/entries/EntryDetailScreen';
import { JournalScreen } from '@/features/journal/JournalScreen';
import { MapScreen } from '@/features/map/MapScreen';
import { SettingsScreen } from '@/features/settings/SettingsScreen';
import { EditSpotScreen } from '@/features/spots/EditSpotScreen';
import { SpotDetailScreen } from '@/features/spots/SpotDetailScreen';

import { RootStack } from './RootStack';
import { TabsLayout } from './TabsLayout';

jest.mock('@/features/map/locateMe', () => ({
  locateMe: jest.fn(),
  hasLocationPermission: jest.fn().mockResolvedValue(false),
}));

let repos: TestRepositories;

beforeEach(() => {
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
  '(tabs)/index': JournalScreen,
  '(tabs)/map': MapScreen,
  'capture/_layout': CaptureLayout,
  'capture/index': CaptureScreen,
  'capture/review': CaptureReviewScreen,
  'spot/[id]/index': SpotDetailScreen,
  'spot/[id]/edit': EditSpotScreen,
  'entry/[id]/index': EntryDetailScreen,
  'entry/[id]/edit': EditEntryScreen,
  settings: SettingsScreen,
};

async function renderApp(initialUrl = '/') {
  await renderRouter(routes, { initialUrl, wrapper: DataProviders });
  return userEvent.setup();
}

describe('navigation shell', () => {
  it('opens on the Journal tab', async () => {
    await renderApp();

    expect(screen).toHavePathname('/');
    expect(
      await screen.findByRole('heading', { name: 'No Food Spots Logged Yet' }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Journal' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Map' })).not.toBeSelected();
  });

  it('shows the Saved button on Map and Explore but not on the Journal', async () => {
    const user = await renderApp();
    await screen.findByRole('heading', { name: 'No Food Spots Logged Yet' });
    expect(screen.queryByRole('button', { name: 'Saved' })).not.toBeOnTheScreen();

    await user.press(screen.getByRole('tab', { name: 'Map' }));
    expect(await screen.findByRole('button', { name: 'Saved' })).toBeOnTheScreen();
  });

  it('switches to the Map tab', async () => {
    const user = await renderApp();

    await user.press(screen.getByRole('tab', { name: 'Map' }));

    expect(screen).toHavePathname('/map');
    expect(await screen.findByLabelText('Map of your food spots')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Map' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Journal' })).not.toBeSelected();
  });

  it('opens the capture flow from the capture button and closes it again', async () => {
    const user = await renderApp('/map');

    await user.press(screen.getByRole('button', { name: 'Add Visit' }));

    expect(screen).toHavePathname('/capture');

    await user.press(screen.getByRole('button', { name: 'Close' }));

    expect(screen).toHavePathname('/map');
  });

  it('opens settings from the header', async () => {
    const user = await renderApp();

    await user.press(screen.getByRole('button', { name: 'Settings' }));

    expect(screen).toHavePathname('/settings');
    expect(screen.getByText('Nothing to configure yet.')).toBeOnTheScreen();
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
