import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import { lookupAddress } from '@/features/spots/addressLookup';
import type { Coordinates } from '@/lib/geo';

import { EditEntryScreen } from './EditEntryScreen';

jest.mock('@/features/spots/addressLookup', () => ({ lookupAddress: jest.fn() }));
jest.mock('@/features/capture/deviceLocation', () => ({ getDeviceLocation: jest.fn() }));

const mockedLookupAddress = jest.mocked(lookupAddress);

const shibuya: Coordinates = { lat: 35.661777, lng: 139.704051 };
/** About 20 m north of `shibuya`. */
const nextDoor: Coordinates = { lat: 35.661957, lng: 139.704051 };
/** A few kilometres away. */
const shinjuku: Coordinates = { lat: 35.690921, lng: 139.700258 };

let repos: TestRepositories;

function DataProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient({ gcTime: Infinity })}>
      <RepositoryProvider repositories={repos}>{children}</RepositoryProvider>
    </QueryClientProvider>
  );
}

const routes = {
  _layout: () => <Stack />,
  index: () => <Text>Entry page</Text>,
  'entry/[id]/edit': EditEntryScreen,
};

/** Opens the edit screen on top of a stand-in entry page, so saving can go back. */
async function renderEdit(id: string) {
  const result = await renderRouter(routes, { initialUrl: '/', wrapper: DataProviders });
  await act(() => router.push(`/entry/${id}/edit`));
  await screen.findByLabelText('Dish');
  return { ...result, user: userEvent.setup() };
}

function logRamen() {
  return repos.entries.create({
    spot: { type: 'new', spot: { name: 'Ichiran Shibuya', ...shibuya } },
    dishName: 'Tonkotsu ramen',
    rating: 3,
    notes: 'Extra firm noodles',
    visitedAt: new Date('2026-11-20T10:42:00Z'),
    ...shibuya,
    photo: { localPath: 'photos/ramen.jpg', width: 1600, height: 1200 },
  });
}

const saveChanges = () => screen.getByRole('button', { name: 'Save Meal' });

beforeEach(() => {
  jest.clearAllMocks();
  repos = createTestRepositories();
  mockedLookupAddress.mockResolvedValue('1-22-7 Jinnan, Shibuya');
});

afterEach(() => repos.close());

it('starts from the saved meal and saves the changes', async () => {
  const entry = logRamen();
  const { user, getPathname } = await renderEdit(entry.id);

  expect(screen.getByLabelText('Dish')).toHaveDisplayValue('Tonkotsu ramen');
  expect(screen.getByLabelText('Tasting Notes')).toHaveDisplayValue('Extra firm noodles');
  expect(await screen.findByRole('radio', { name: /^Ichiran Shibuya/ })).toBeChecked();
  expect(screen.getByText('Where you ate')).toBeOnTheScreen();

  await user.clear(screen.getByLabelText('Dish'));
  await user.type(screen.getByLabelText('Dish'), 'Spicy tonkotsu');
  await user.press(screen.getByRole('radio', { name: '5 stars' }));
  await user.clear(screen.getByLabelText('Tasting Notes'));
  await user.press(saveChanges());

  await waitFor(() => expect(getPathname()).toBe('/'));
  expect(repos.entries.getById(entry.id)).toMatchObject({
    dishName: 'Spicy tonkotsu',
    rating: 5,
    notes: null,
    spotId: entry.spotId,
    visitedAt: entry.visitedAt,
  });
});

it('shows what is wrong and saves nothing', async () => {
  const entry = logRamen();
  const { user, getPathname } = await renderEdit(entry.id);

  await user.clear(screen.getByLabelText('Dish'));
  await user.type(screen.getByLabelText('Dish'), 'x'.repeat(101));
  await user.press(saveChanges());

  expect(await screen.findByText('Keep the dish name shorter')).toBeOnTheScreen();
  expect(getPathname()).toBe(`/entry/${entry.id}/edit`);
  expect(repos.entries.getById(entry.id)?.dishName).toBe('Tonkotsu ramen');
});

it('moves the meal to another logged spot nearby', async () => {
  const entry = logRamen();
  const neighbour = repos.spots.create({ name: 'Afuri Harajuku', ...nextDoor });
  const { user } = await renderEdit(entry.id);

  await user.press(await screen.findByRole('radio', { name: /^Afuri Harajuku/ }));
  await user.press(saveChanges());

  await waitFor(() => expect(repos.entries.getById(entry.id)?.spotId).toBe(neighbour.id));
  expect(repos.spots.getById(entry.spotId)?.visitCount).toBe(0);
});

it('moves the meal to a new spot with a suggested address', async () => {
  const entry = logRamen();
  const { user } = await renderEdit(entry.id);

  await user.press(await screen.findByRole('radio', { name: /^New spot/ }));
  await user.type(screen.getByLabelText('Spot Name'), 'Ichiran Annex');
  expect(await screen.findByDisplayValue('1-22-7 Jinnan, Shibuya')).toBeOnTheScreen();
  await user.press(saveChanges());

  await waitFor(() => expect(repos.entries.getById(entry.id)?.spot.name).toBe('Ichiran Annex'));
  const moved = repos.entries.getById(entry.id)!;
  expect(repos.spots.getById(moved.spotId)).toMatchObject({
    address: '1-22-7 Jinnan, Shibuya',
    ...shibuya,
  });
});

it('moves the pin on a map and keeps its own spot on the list', async () => {
  const entry = logRamen();
  const { user } = await renderEdit(entry.id);

  await user.press(screen.getByRole('button', { name: 'Adjust pin' }));
  await fireEvent(screen.getByLabelText(/^Meal location/), 'dragEnd', {
    nativeEvent: { coordinate: { latitude: shinjuku.lat, longitude: shinjuku.lng } },
  });
  await user.press(screen.getByRole('button', { name: 'Use this location' }));

  expect(screen.queryByRole('button', { name: 'Use this location' })).not.toBeOnTheScreen();
  // Far from its spot now, but the spot is still offered (with its distance) and still picked.
  expect(
    await screen.findByRole('radio', { name: /^Ichiran Shibuya, 3\.\d km away/ }),
  ).toBeChecked();
  await user.press(saveChanges());

  await waitFor(() => expect(repos.entries.getById(entry.id)).toMatchObject(shinjuku));
  expect(repos.entries.getById(entry.id)?.spotId).toBe(entry.spotId);
});

it('closes the map without changing the pin', async () => {
  const entry = logRamen();
  const { user } = await renderEdit(entry.id);

  await user.press(screen.getByRole('button', { name: 'Adjust pin' }));
  await user.press(screen.getByRole('button', { name: 'Close map' }));
  repos.tick();
  await user.press(saveChanges());

  await waitFor(() =>
    expect(repos.entries.getById(entry.id)?.updatedAt).not.toEqual(entry.updatedAt),
  );
  expect(repos.entries.getById(entry.id)).toMatchObject(shibuya);
});

it('says so when the meal is gone', async () => {
  const entry = logRamen();
  repos.entries.softDelete(entry.id);

  await renderRouter(routes, { initialUrl: `/entry/${entry.id}/edit`, wrapper: DataProviders });

  expect(await screen.findByRole('heading', { name: 'Meal not found' })).toBeOnTheScreen();
});

it('says so when the save fails', async () => {
  const entry = logRamen();
  jest.spyOn(repos.entries, 'update').mockImplementation(() => {
    throw new Error('disk I/O error');
  });
  const { user } = await renderEdit(entry.id);

  await user.press(saveChanges());

  expect(
    await screen.findByText("Couldn't save your changes. Please try again."),
  ).toBeOnTheScreen();
});
