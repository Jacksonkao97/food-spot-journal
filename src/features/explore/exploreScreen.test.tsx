import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { userEvent, within } from '@testing-library/react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import { SnackbarHost } from '@/ui';

import { ExploreScreen } from './ExploreScreen';

jest.mock('@/features/photos/photoStorage', () => ({
  photoUri: (localPath: string) => `file:///documents/${localPath}`,
}));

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
  _layout: () => (
    <>
      <Stack />
      <SnackbarHost />
    </>
  ),
  index: ExploreScreen,
  'spot/[id]': SpotProbe,
  capture: () => <Text>Camera</Text>,
};

async function renderExplore() {
  await renderRouter(routes, { initialUrl: '/', wrapper: DataProviders });
  return userEvent.setup();
}

/** Logs a meal, creating the spot on the first call for a name. */
function logMeal(spotName: string, rating: number, address?: string) {
  const existing = repos.spots.list().find((s) => s.name === spotName);
  const at = { lat: 25.033, lng: 121.5654 };
  repos.tick();
  return repos.entries.create({
    spot: existing
      ? { type: 'existing', spotId: existing.id }
      : { type: 'new', spot: { name: spotName, address, ...at } },
    dishName: `Dish at ${spotName}`,
    rating,
    visitedAt: new Date(2026, 10, 14, 12),
    ...at,
    photo: { localPath: `photos/${spotName}.jpg`, width: 1600, height: 1200 },
  });
}

beforeEach(() => {
  repos = createTestRepositories();
  queryClient = createQueryClient({ gcTime: Infinity });
});

afterEach(() => repos.close());

it('offers to log the first visit when there are no spots', async () => {
  const user = await renderExplore();

  expect(await screen.findByRole('heading', { name: 'Nothing to Explore Yet' })).toBeOnTheScreen();
  await user.press(screen.getByRole('button', { name: 'Log First Visit' }));

  expect(screen).toHavePathname('/capture');
});

it('shows each spot as a card with its photo, visits and average rating', async () => {
  logMeal('Din Tai Fung', 5, '45 Xinyi Rd');
  logMeal('Din Tai Fung', 4);

  await renderExplore();

  const card = await screen.findByRole('button', { name: 'Din Tai Fung, 2 visits · 4.5★' });
  expect(within(card).getByText('45 Xinyi Rd')).toBeOnTheScreen();
  expect(within(card).getByText('Top Rated')).toBeOnTheScreen();
  expect((await within(card).findByLabelText('Din Tai Fung')).props.source).toEqual([
    { uri: 'file:///documents/photos/Din Tai Fung.jpg' },
  ]);
});

it('opens the spot when its card is tapped', async () => {
  const entry = logMeal('Din Tai Fung', 5);
  const user = await renderExplore();

  await user.press(await screen.findByRole('button', { name: /^Din Tai Fung/ }));

  expect(screen).toHavePathname(`/spot/${entry.spotId}`);
});

it('filters the cards by name or address as you type', async () => {
  logMeal('Din Tai Fung', 5, '45 Xinyi Rd');
  logMeal('Lan Jia', 4, '3 Roosevelt Rd');
  const user = await renderExplore();

  await user.type(await screen.findByRole('searchbox'), 'roosevelt');

  expect(screen.getByRole('button', { name: /^Lan Jia/ })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Din Tai Fung/ })).not.toBeOnTheScreen();

  await user.press(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByRole('button', { name: /^Din Tai Fung/ })).toBeOnTheScreen();
});

it('says so when no spot matches the search', async () => {
  logMeal('Din Tai Fung', 5);
  const user = await renderExplore();

  await user.type(await screen.findByRole('searchbox'), 'pizza');

  expect(screen.getByRole('heading', { name: 'No Matches' })).toBeOnTheScreen();
});

it('says cuisine filters are coming soon', async () => {
  logMeal('Din Tai Fung', 5);
  const user = await renderExplore();

  await user.press(await screen.findByRole('button', { name: 'Coffee' }));

  expect(await screen.findByText('Filtering by cuisine is coming soon')).toBeOnTheScreen();
});
