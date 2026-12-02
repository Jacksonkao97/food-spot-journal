import { QueryClientProvider } from '@tanstack/react-query';
import { userEvent, within } from '@testing-library/react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import type { NewEntry } from '@/features/entries/entry.schema';
import { formatVisitDate, formatVisitTime } from '@/lib/timeline';

import { SpotDetailScreen } from './SpotDetailScreen';

jest.mock('@/features/photos/photoStorage', () => ({
  photoUri: (localPath: string) => `file:///documents/${localPath}`,
}));

let repos: TestRepositories;

function DataProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient({ gcTime: Infinity })}>
      <RepositoryProvider repositories={repos}>{children}</RepositoryProvider>
    </QueryClientProvider>
  );
}

function EntryProbe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Text>Entry {id}</Text>;
}

function CaptureProbe() {
  const { spotId } = useLocalSearchParams<{ spotId: string }>();
  return <Text>Capture for {spotId}</Text>;
}

const routes = {
  _layout: () => <Stack />,
  index: () => null,
  'spot/[id]': SpotDetailScreen,
  'entry/[id]': EntryProbe,
  capture: CaptureProbe,
};

async function renderSpot(id: string) {
  await renderRouter(routes, { initialUrl: `/spot/${id}`, wrapper: DataProviders });
  return userEvent.setup();
}

const dinTaiFung = {
  name: 'Din Tai Fung',
  address: '194 Xinyi Rd, Taipei',
  lat: 25.033,
  lng: 121.5654,
};

function logVisit(spotId: string, dishName: string, rating: number, visitedAt: Date) {
  repos.tick();
  const input: NewEntry = {
    spot: { type: 'existing', spotId },
    dishName,
    rating,
    visitedAt,
    lat: dinTaiFung.lat,
    lng: dinTaiFung.lng,
    photo: { localPath: `photos/${dishName}.jpg`, width: 1600, height: 1200 },
  };
  return repos.entries.create(input);
}

beforeEach(() => {
  repos = createTestRepositories();
});

afterEach(() => repos.close());

it('shows the spot with its address, visit count and average rating', async () => {
  const spot = repos.spots.create(dinTaiFung);
  logVisit(spot.id, 'Xiao long bao', 5, new Date(2026, 10, 20, 12, 15));
  logVisit(spot.id, 'Shrimp fried rice', 4, new Date(2026, 10, 22, 19, 0));

  await renderSpot(spot.id);

  expect(await screen.findByRole('heading', { name: 'Din Tai Fung' })).toBeOnTheScreen();
  expect(screen.getByText('194 Xinyi Rd, Taipei')).toBeOnTheScreen();
  expect(screen.getByText('2 visits')).toBeOnTheScreen();
  expect(screen.getByLabelText('Rated 4.5 out of 5')).toBeOnTheScreen();
  expect(screen.getByText('4.5 average')).toBeOnTheScreen();
});

it('lists every visit, newest first, with its date', async () => {
  const spot = repos.spots.create(dinTaiFung);
  const older = new Date(2025, 2, 14, 12, 15);
  const newer = new Date(2026, 10, 22, 19, 0);
  logVisit(spot.id, 'Xiao long bao', 5, older);
  logVisit(spot.id, 'Shrimp fried rice', 4, newer);

  await renderSpot(spot.id);

  const newest = await screen.findByRole('button', {
    name: `Shrimp fried rice, rated 4 out of 5, ${formatVisitDate(newer)}, ${formatVisitTime(newer)}`,
  });
  expect(within(newest).getByText(formatVisitDate(newer))).toBeOnTheScreen();
  // The spot's own name isn't repeated on each card.
  expect(within(newest).queryByText('Din Tai Fung')).not.toBeOnTheScreen();

  const dishes = screen
    .getAllByRole('button', { name: /rated/ })
    .map((card) => within(card).getAllByText(/.+/)[0]?.props.children);
  expect(dishes).toEqual(['Shrimp fried rice', 'Xiao long bao']);
});

it('leaves out visits at other spots and deleted visits', async () => {
  const spot = repos.spots.create(dinTaiFung);
  const other = repos.spots.create({ name: 'Lan Jia', lat: 25.016, lng: 121.534 });
  logVisit(spot.id, 'Xiao long bao', 5, new Date(2026, 10, 20, 12));
  logVisit(other.id, 'Gua bao', 4, new Date(2026, 10, 20, 13));
  const deleted = logVisit(spot.id, 'Wonton soup', 2, new Date(2026, 10, 21, 13));
  repos.entries.softDelete(deleted.id);

  await renderSpot(spot.id);

  expect(await screen.findByRole('button', { name: /^Xiao long bao/ })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Gua bao/ })).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Wonton soup/ })).not.toBeOnTheScreen();
  expect(screen.getByText('1 visit')).toBeOnTheScreen();
});

it('opens a visit when its card is tapped', async () => {
  const spot = repos.spots.create(dinTaiFung);
  const entry = logVisit(spot.id, 'Xiao long bao', 5, new Date(2026, 10, 20, 12));
  const user = await renderSpot(spot.id);

  await user.press(await screen.findByRole('button', { name: /^Xiao long bao/ }));

  expect(screen).toHavePathname(`/entry/${entry.id}`);
  expect(screen.getByText(`Entry ${entry.id}`)).toBeOnTheScreen();
});

it('opens the capture flow for this spot from "Add another visit"', async () => {
  const spot = repos.spots.create(dinTaiFung);
  logVisit(spot.id, 'Xiao long bao', 5, new Date(2026, 10, 20, 12));
  const user = await renderSpot(spot.id);

  await user.press(await screen.findByRole('button', { name: 'Add another visit' }));

  expect(screen).toHavePathname('/capture');
  expect(screen).toHaveSearchParams({ spotId: spot.id });
  expect(screen.getByText(`Capture for ${spot.id}`)).toBeOnTheScreen();
});

it('handles a spot with no visits and no address', async () => {
  const spot = repos.spots.create({ name: 'Lan Jia', lat: 25.016, lng: 121.534 });

  await renderSpot(spot.id);

  expect(await screen.findByRole('heading', { name: 'Lan Jia' })).toBeOnTheScreen();
  expect(screen.getByText('0 visits')).toBeOnTheScreen();
  expect(screen.getByText('No ratings yet')).toBeOnTheScreen();
  expect(screen.getByText(/No visits here yet/)).toBeOnTheScreen();
});

it('says so when the spot was deleted', async () => {
  const spot = repos.spots.create(dinTaiFung);
  repos.spots.softDelete(spot.id);

  await renderSpot(spot.id);

  expect(await screen.findByRole('heading', { name: 'Spot not found' })).toBeOnTheScreen();
});

it('says so when the spot cannot be read', async () => {
  const spot = repos.spots.create(dinTaiFung);
  jest.spyOn(repos.entries, 'listBySpot').mockImplementation(() => {
    throw new Error('disk I/O error');
  });

  await renderSpot(spot.id);

  expect(await screen.findByRole('heading', { name: "Couldn't load this spot" })).toBeOnTheScreen();
});
