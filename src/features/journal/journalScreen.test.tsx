import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { act, userEvent, waitFor, within } from '@testing-library/react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { createQueryClient } from '@/data/queryClient';
import { queryKeys } from '@/data/queryKeys';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import type { NewEntry } from '@/features/entries/entry.schema';
import { formatDayTitle, formatVisitTime } from '@/lib/timeline';

import { JournalScreen } from './JournalScreen';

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

function EntryProbe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Text>Entry {id}</Text>;
}

const routes = {
  _layout: () => <Stack />,
  index: JournalScreen,
  'entry/[id]': EntryProbe,
};

async function renderJournal() {
  await renderRouter(routes, { initialUrl: '/', wrapper: DataProviders });
  return userEvent.setup();
}

/** Today (by the real clock, which the screen also reads) at a local time. */
function today(hour: number, minute = 0): Date {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d;
}

function daysBefore(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() - days);
  return d;
}

/** Logs a meal, creating the spot on the first call for a name. */
function logMeal(
  dishName: string,
  spotName: string,
  visitedAt: Date,
  overrides: Partial<Omit<NewEntry, 'spot'>> = {},
) {
  const existing = repos.spots.list().find((s) => s.name === spotName);
  const at = { lat: 25.033, lng: 121.5654 };
  repos.tick();
  return repos.entries.create({
    spot: existing
      ? { type: 'existing', spotId: existing.id }
      : { type: 'new', spot: { name: spotName, ...at } },
    dishName,
    rating: 4,
    visitedAt,
    ...at,
    photo: { localPath: `photos/${dishName}.jpg`, width: 1600, height: 1200 },
    ...overrides,
  });
}

const dayHeadings = () =>
  within(screen.getByLabelText('Your meals'))
    .getAllByRole('heading')
    .map((heading) => heading.props.children);

async function showList(user: ReturnType<typeof userEvent.setup>) {
  await user.press(await screen.findByRole('tab', { name: 'List view' }));
  return screen.findByLabelText('Your meals');
}

beforeEach(() => {
  repos = createTestRepositories();
  queryClient = createQueryClient({ gcTime: Infinity });
});

afterEach(() => repos.close());

it('says there are no meals yet when the journal is empty', async () => {
  await renderJournal();

  expect(await screen.findByRole('heading', { name: 'No meals yet' })).toBeOnTheScreen();
  // The + in the tab bar is the way to add one, so the empty state has no button of its own.
  expect(screen.queryByRole('button', { name: 'Add your first meal' })).toBeNull();
});

it('opens on this month, with the newest day with meals picked', async () => {
  logMeal('Xiao long bao', 'Din Tai Fung', today(12, 15));
  logMeal('Gua bao', 'Lan Jia', today(19, 45));

  await renderJournal();

  const now = new Date();
  expect(
    await screen.findByRole('heading', {
      name: now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    }),
  ).toBeOnTheScreen();
  expect(screen.getByRole('tab', { name: 'Month view' })).toBeSelected();
  expect(screen.getByRole('heading', { name: 'Today' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^Gua bao at Lan Jia/ })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: /^Xiao long bao at Din Tai Fung/ })).toBeOnTheScreen();
});

it('shows another day when its calendar cell is tapped', async () => {
  const lastMonth = new Date();
  lastMonth.setDate(1);
  lastMonth.setMonth(lastMonth.getMonth() - 1);
  lastMonth.setHours(13, 0, 0, 0);
  logMeal('Gua bao', 'Lan Jia', today(19));
  logMeal('Bubble tea', 'Chun Shui Tang', lastMonth);
  const user = await renderJournal();

  await screen.findByRole('button', { name: /^Gua bao/ });
  await user.press(screen.getByRole('button', { name: 'Previous month' }));

  // The newest day with meals in that month is picked.
  expect(await screen.findByRole('button', { name: /^Bubble tea/ })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Gua bao/ })).not.toBeOnTheScreen();

  const firstDay = lastMonth.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  expect(screen.getByRole('button', { name: `${firstDay}, 1 meal` })).toBeSelected();
});

it('groups meals by day, newest first, in the list view', async () => {
  const older = new Date(2025, 2, 14, 19, 30);
  logMeal('Beef noodle soup', 'Lin Dong Fang', older);
  logMeal('Xiao long bao', 'Din Tai Fung', today(12, 15));
  logMeal('Bubble tea', 'Chun Shui Tang', daysBefore(today(16), 1));
  logMeal('Gua bao', 'Lan Jia', today(19, 45));

  const user = await renderJournal();
  await showList(user);

  expect(dayHeadings()).toEqual(['Today', 'Yesterday', formatDayTitle(older, new Date())]);

  // The first text on each card is the dish.
  const dishes = within(screen.getByLabelText('Your meals'))
    .getAllByRole('button')
    .map((card) => within(card).getAllByText(/.+/)[0]?.props.children);
  expect(dishes).toEqual(['Gua bao', 'Xiao long bao', 'Bubble tea', 'Beef noodle soup']);
});

it('shows the photo, dish, spot, rating and time on each card', async () => {
  const visitedAt = today(12, 15);
  logMeal('Xiao long bao', 'Din Tai Fung', visitedAt, { rating: 5 });

  await renderJournal();

  const card = await screen.findByRole('button', {
    name: `Xiao long bao at Din Tai Fung, rated 5 out of 5, ${formatVisitTime(visitedAt)}`,
  });
  expect(within(card).getByText('Xiao long bao')).toBeOnTheScreen();
  expect(within(card).getByText(`Din Tai Fung · ${formatVisitTime(visitedAt)}`)).toBeOnTheScreen();
  expect(within(card).getByText('★ 5')).toBeOnTheScreen();
  expect(within(card).getByText('New spot')).toBeOnTheScreen();
  expect(within(card).getByLabelText('Xiao long bao').props.source).toEqual([
    { uri: 'file:///documents/photos/Xiao long bao.jpg' },
  ]);
});

it('opens the entry when its card is tapped', async () => {
  const entry = logMeal('Xiao long bao', 'Din Tai Fung', today(12));
  const user = await renderJournal();

  await user.press(await screen.findByRole('button', { name: /^Xiao long bao/ }));

  expect(screen).toHavePathname(`/entry/${entry.id}`);
  expect(screen.getByText(`Entry ${entry.id}`)).toBeOnTheScreen();
});

it('leaves out deleted meals', async () => {
  logMeal('Xiao long bao', 'Din Tai Fung', today(12));
  const deleted = logMeal('Gua bao', 'Lan Jia', today(13));
  repos.entries.softDelete(deleted.id);

  await renderJournal();

  expect(await screen.findByRole('button', { name: /^Xiao long bao/ })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: /^Gua bao/ })).not.toBeOnTheScreen();
});

it('shows a meal as soon as it is saved', async () => {
  await renderJournal();
  await screen.findByRole('heading', { name: 'No meals yet' });

  logMeal('Xiao long bao', 'Din Tai Fung', today(12));
  await act(() => queryClient.invalidateQueries({ queryKey: queryKeys.entries.all }));

  await waitFor(() =>
    expect(screen.getByRole('button', { name: /^Xiao long bao/ })).toBeOnTheScreen(),
  );
  expect(screen.queryByRole('heading', { name: 'No meals yet' })).not.toBeOnTheScreen();
});

it('says so when the journal cannot be read', async () => {
  jest.spyOn(repos.entries, 'listTimeline').mockImplementation(() => {
    throw new Error('disk I/O error');
  });

  await renderJournal();

  expect(
    await screen.findByRole('heading', { name: "Couldn't load your journal" }),
  ).toBeOnTheScreen();
});
