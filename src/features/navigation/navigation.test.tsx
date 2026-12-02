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
  '(tabs)/index': MapScreen,
  '(tabs)/journal': JournalScreen,
  'capture/_layout': CaptureLayout,
  'capture/index': CaptureScreen,
  'capture/review': CaptureReviewScreen,
  'spot/[id]': SpotDetailScreen,
  'entry/[id]/index': EntryDetailScreen,
  'entry/[id]/edit': EditEntryScreen,
  settings: SettingsScreen,
};

async function renderApp(initialUrl = '/') {
  await renderRouter(routes, { initialUrl, wrapper: DataProviders });
  return userEvent.setup();
}

describe('navigation shell', () => {
  it('opens on the Map tab', async () => {
    await renderApp();

    expect(screen).toHavePathname('/');
    expect(await screen.findByLabelText('Map of your food spots')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Map' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Journal' })).not.toBeSelected();
  });

  it('switches to the Journal tab', async () => {
    const user = await renderApp();

    await user.press(screen.getByRole('tab', { name: 'Journal' }));

    expect(screen).toHavePathname('/journal');
    expect(await screen.findByRole('heading', { name: 'No meals yet' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'Journal' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Map' })).not.toBeSelected();
  });

  it('opens the capture flow from the capture button and closes it again', async () => {
    const user = await renderApp('/journal');

    await user.press(screen.getByRole('button', { name: 'Capture a meal' }));

    expect(screen).toHavePathname('/capture');

    await user.press(screen.getByRole('button', { name: 'Close' }));

    expect(screen).toHavePathname('/journal');
  });

  it('opens settings from the header', async () => {
    const user = await renderApp();

    await user.press(screen.getByRole('button', { name: 'Settings' }));

    expect(screen).toHavePathname('/settings');
    expect(screen.getByText('Nothing to configure yet.')).toBeOnTheScreen();
  });

  it('renders the /entry/entry-1/edit placeholder with its id', async () => {
    await renderApp('/entry/entry-1/edit');

    expect(screen).toHavePathname('/entry/entry-1/edit');
    expect(screen.getByRole('heading', { name: 'Editing coming soon' })).toBeOnTheScreen();
    expect(screen.getByText(/entry entry-1/)).toBeOnTheScreen();
  });

  it.each([
    ['/spot/spot-1', 'Spot not found'],
    ['/entry/entry-1', 'Meal not found'],
  ])('says so when %s does not exist', async (url, heading) => {
    await renderApp(url);

    expect(screen).toHavePathname(url);
    expect(await screen.findByRole('heading', { name: heading })).toBeOnTheScreen();
  });
});
