import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';

import { EditSpotScreen } from './EditSpotScreen';

jest.mock('@/features/capture/deviceLocation', () => ({ getDeviceLocation: jest.fn() }));

const taipei = { lat: 25.033, lng: 121.5654 };
const across = { lat: 25.0335, lng: 121.5661 };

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
  index: () => <Text>Spot page</Text>,
  'spot/[id]/edit': EditSpotScreen,
};

async function renderEdit(id: string) {
  const result = await renderRouter(routes, { initialUrl: '/', wrapper: DataProviders });
  await act(() => router.push(`/spot/${id}/edit`));
  await screen.findByLabelText('Spot name');
  return { ...result, user: userEvent.setup() };
}

const saveChanges = () => screen.getByRole('button', { name: 'Save changes' });

beforeEach(() => {
  repos = createTestRepositories();
});

afterEach(() => repos.close());

it('renames the spot, fixes the address and moves the pin', async () => {
  const spot = repos.spots.create({ name: 'Din Tai Fung', ...taipei });
  const visit = repos.entries.create({
    spot: { type: 'existing', spotId: spot.id },
    dishName: 'Xiao long bao',
    rating: 5,
    visitedAt: new Date('2026-11-20T12:00:00Z'),
    ...taipei,
    photo: { localPath: 'photos/xlb.jpg', width: 1600, height: 1200 },
  });
  const { user, getPathname } = await renderEdit(spot.id);

  expect(screen.getByLabelText('Spot name')).toHaveDisplayValue('Din Tai Fung');
  await user.type(screen.getByLabelText('Spot name'), ' Xinyi');
  await user.type(screen.getByLabelText('Address'), '194 Xinyi Rd');
  await user.press(screen.getByRole('button', { name: 'Move pin' }));
  await fireEvent(screen.getByLabelText(/^Spot location/), 'dragEnd', {
    nativeEvent: { coordinate: { latitude: across.lat, longitude: across.lng } },
  });
  await user.press(screen.getByRole('button', { name: 'Use this location' }));
  await user.press(saveChanges());

  await waitFor(() => expect(getPathname()).toBe('/'));
  expect(repos.spots.getById(spot.id)).toMatchObject({
    name: 'Din Tai Fung Xinyi',
    address: '194 Xinyi Rd',
    ...across,
  });
  // The visit stays where it was logged.
  expect(repos.entries.getById(visit.id)).toMatchObject(taipei);
});

it('needs a name', async () => {
  const spot = repos.spots.create({ name: 'Din Tai Fung', ...taipei });
  const { user } = await renderEdit(spot.id);

  await user.clear(screen.getByLabelText('Spot name'));
  await user.press(saveChanges());

  expect(await screen.findByText('Give the spot a name')).toBeOnTheScreen();
  expect(repos.spots.getById(spot.id)?.name).toBe('Din Tai Fung');
});

it('clears the address', async () => {
  const spot = repos.spots.create({ name: 'Din Tai Fung', address: 'Old address', ...taipei });
  const { user } = await renderEdit(spot.id);

  await user.clear(screen.getByLabelText('Address'));
  await user.press(saveChanges());

  await waitFor(() => expect(repos.spots.getById(spot.id)?.address).toBeNull());
});

it('says so when the spot is gone', async () => {
  const spot = repos.spots.create({ name: 'Din Tai Fung', ...taipei });
  repos.spots.softDelete(spot.id);

  await renderRouter(routes, { initialUrl: `/spot/${spot.id}/edit`, wrapper: DataProviders });

  expect(await screen.findByRole('heading', { name: 'Spot not found' })).toBeOnTheScreen();
});

it('says so when the save fails', async () => {
  const spot = repos.spots.create({ name: 'Din Tai Fung', ...taipei });
  jest.spyOn(repos.spots, 'update').mockImplementation(() => {
    throw new Error('disk I/O error');
  });
  const { user } = await renderEdit(spot.id);

  await user.press(saveChanges());

  expect(
    await screen.findByText("Couldn't save your changes. Please try again."),
  ).toBeOnTheScreen();
});
