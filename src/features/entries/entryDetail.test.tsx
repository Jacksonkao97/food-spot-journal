import { QueryClientProvider } from '@tanstack/react-query';
import { act, userEvent, waitFor } from '@testing-library/react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Alert, Text, type AlertButton } from 'react-native';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import { formatVisitDateTime } from '@/lib/timeline';
import { SnackbarHost, useSnackbarStore } from '@/ui';

import type { NewEntry } from './entry.schema';
import { EntryDetailScreen } from './EntryDetailScreen';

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

function SpotProbe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Text>Spot {id}</Text>;
}

function EditProbe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Text>Editing {id}</Text>;
}

const routes = {
  _layout: () => (
    <>
      <Stack />
      <SnackbarHost />
    </>
  ),
  index: () => <Text>Home</Text>,
  'entry/[id]/index': EntryDetailScreen,
  'entry/[id]/edit': EditProbe,
  'spot/[id]': SpotProbe,
};

async function renderEntry(id: string) {
  // Start from the home screen, so deleting has somewhere to go back to.
  await renderRouter(routes, { initialUrl: '/', wrapper: DataProviders });
  await act(() => router.push(`/entry/${id}`));
  return userEvent.setup();
}

/** Answers the next confirmation dialog by pressing the button labelled `answer`. */
function answerAlert(answer: string) {
  jest.spyOn(Alert, 'alert').mockImplementationOnce((_title, _message, buttons?: AlertButton[]) => {
    buttons?.find((button) => button.text === answer)?.onPress?.();
  });
}

const visitedAt = new Date(2026, 10, 20, 19, 42);

function logMeal(overrides: Partial<Omit<NewEntry, 'spot'>> = {}) {
  const at = { lat: 25.033, lng: 121.5654 };
  return repos.entries.create({
    spot: { type: 'new', spot: { name: 'Din Tai Fung', ...at } },
    dishName: 'Xiao long bao',
    rating: 5,
    notes: 'Eighteen folds each. Get the truffle ones next time.',
    visitedAt,
    ...at,
    photo: { localPath: 'photos/xlb.jpg', width: 1200, height: 1600 },
    ...overrides,
  });
}

beforeEach(() => {
  repos = createTestRepositories();
  useSnackbarStore.setState({ current: null });
});

afterEach(() => repos.close());

it('shows the whole photo, dish, rating, date and notes', async () => {
  const entry = logMeal();

  await renderEntry(entry.id);

  expect(await screen.findByRole('heading', { name: 'Xiao long bao' })).toBeOnTheScreen();
  expect(screen.getByLabelText('Rated 5 out of 5')).toBeOnTheScreen();
  expect(screen.getByText(formatVisitDateTime(visitedAt))).toBeOnTheScreen();
  expect(screen.getByRole('heading', { name: 'Notes' })).toBeOnTheScreen();
  expect(
    screen.getByText('Eighteen folds each. Get the truffle ones next time.'),
  ).toBeOnTheScreen();

  const photo = screen.getByLabelText('Photo of Xiao long bao');
  expect(photo.props.source).toEqual([{ uri: 'file:///documents/photos/xlb.jpg' }]);
  // Portrait photo: shown at its own shape, not cropped to a square.
  expect(photo).toHaveStyle({ aspectRatio: 0.75 });
});

it('leaves out the notes section when there are none', async () => {
  const entry = logMeal({ notes: '' });

  await renderEntry(entry.id);

  expect(await screen.findByRole('heading', { name: 'Xiao long bao' })).toBeOnTheScreen();
  expect(screen.queryByRole('heading', { name: 'Notes' })).not.toBeOnTheScreen();
});

it('opens its spot', async () => {
  const entry = logMeal();
  const user = await renderEntry(entry.id);

  await user.press(await screen.findByRole('button', { name: 'Open Din Tai Fung' }));

  expect(screen).toHavePathname(`/spot/${entry.spotId}`);
  expect(screen.getByText(`Spot ${entry.spotId}`)).toBeOnTheScreen();
});

it('says so when the meal was deleted', async () => {
  const entry = logMeal();
  repos.entries.softDelete(entry.id);

  await renderEntry(entry.id);

  expect(await screen.findByRole('heading', { name: 'Meal not found' })).toBeOnTheScreen();
});

it('says so when the meal cannot be read', async () => {
  const entry = logMeal();
  jest.spyOn(repos.entries, 'getById').mockImplementation(() => {
    throw new Error('disk I/O error');
  });

  await renderEntry(entry.id);

  expect(await screen.findByRole('heading', { name: "Couldn't load this meal" })).toBeOnTheScreen();
});

it('opens the edit screen from the header', async () => {
  const entry = logMeal();
  const user = await renderEntry(entry.id);

  await user.press(await screen.findByRole('button', { name: 'Edit meal' }));

  expect(screen).toHavePathname(`/entry/${entry.id}/edit`);
});

it('keeps the meal when the delete is cancelled', async () => {
  const entry = logMeal();
  const user = await renderEntry(entry.id);
  answerAlert('Cancel');

  await user.press(await screen.findByRole('button', { name: 'Delete meal' }));

  expect(Alert.alert).toHaveBeenCalledWith(
    'Delete this meal?',
    'Xiao long bao at Din Tai Fung will be removed from your journal.',
    expect.any(Array),
    { cancelable: true },
  );
  expect(screen).toHavePathname(`/entry/${entry.id}`);
  expect(repos.entries.getById(entry.id)).not.toBeNull();
});

it('deletes the meal, goes back and offers to undo', async () => {
  const entry = logMeal();
  const user = await renderEntry(entry.id);
  answerAlert('Delete');

  await user.press(await screen.findByRole('button', { name: 'Delete meal' }));

  expect(screen).toHavePathname('/');
  expect(await screen.findByRole('alert')).toHaveTextContent('Meal deleted');
  expect(repos.entries.getById(entry.id)).toBeNull();

  await user.press(screen.getByRole('button', { name: 'Undo' }));

  await waitFor(() => expect(repos.entries.getById(entry.id)).not.toBeNull());
  expect(repos.spots.getById(entry.spotId)?.visitCount).toBe(1);
});
