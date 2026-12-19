import { QueryClientProvider } from '@tanstack/react-query';
import { act, userEvent, waitFor, within } from '@testing-library/react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import type { ReactNode } from 'react';
import { Alert, Text, type AlertButton } from 'react-native';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import type { NewEntry } from '@/features/entries/entry.schema';
import { formatVisitDate, formatVisitTime } from '@/lib/timeline';
import { SnackbarHost, useSnackbarStore } from '@/ui';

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

function MapProbe() {
  const { spotId } = useLocalSearchParams<{ spotId: string }>();
  return <Text>Map showing {spotId}</Text>;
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
  index: () => <Text>Map</Text>,
  'spot/[id]/index': SpotDetailScreen,
  'spot/[id]/edit': EditProbe,
  'entry/[id]': EntryProbe,
  capture: CaptureProbe,
  map: MapProbe,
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
    notes: `Notes on ${dishName}`,
    photo: { localPath: `photos/${dishName}.jpg`, width: 1600, height: 1200 },
  };
  return repos.entries.create(input);
}

/** Answers the next confirmation dialog by pressing the button labelled `answer`. */
function answerAlert(answer: string) {
  jest.spyOn(Alert, 'alert').mockImplementationOnce((_title, _message, buttons?: AlertButton[]) => {
    buttons?.find((button) => button.text === answer)?.onPress?.();
  });
}

beforeEach(() => {
  repos = createTestRepositories();
  useSnackbarStore.setState({ current: null });
});

afterEach(() => repos.close());

it('shows the spot with its address, visit count and average rating', async () => {
  const spot = repos.spots.create(dinTaiFung);
  logVisit(spot.id, 'Xiao long bao', 5, new Date(2026, 10, 20, 12, 15));
  logVisit(spot.id, 'Shrimp fried rice', 4, new Date(2026, 10, 22, 19, 0));

  await renderSpot(spot.id);

  expect(await screen.findByRole('heading', { name: 'Din Tai Fung' })).toBeOnTheScreen();
  expect(screen.getByText('194 Xinyi Rd, Taipei')).toBeOnTheScreen();
  expect(screen.getByLabelText('2 visits, Returning')).toBeOnTheScreen();
  expect(screen.getByLabelText('Rated 4.5 out of 5 on average')).toBeOnTheScreen();
});

it('says how long since the last visit and calls a spot with 3 visits a regular', async () => {
  const spot = repos.spots.create(dinTaiFung);
  const lastVisit = new Date();
  lastVisit.setDate(lastVisit.getDate() - 2);
  logVisit(spot.id, 'Xiao long bao', 5, new Date(2026, 9, 20, 12, 15));
  logVisit(spot.id, 'Wonton soup', 4, new Date(2026, 9, 21, 12, 15));
  logVisit(spot.id, 'Shrimp fried rice', 4, lastVisit);

  await renderSpot(spot.id);

  expect(await screen.findByLabelText('Last visit: 2d')).toBeOnTheScreen();
  expect(screen.getByLabelText('3 visits, Regular')).toBeOnTheScreen();
});

it('shows the meal photos to swipe through, newest first', async () => {
  const spot = repos.spots.create(dinTaiFung);
  logVisit(spot.id, 'Xiao long bao', 5, new Date(2026, 10, 20, 12, 15));
  logVisit(spot.id, 'Shrimp fried rice', 4, new Date(2026, 10, 22, 19, 0));

  await renderSpot(spot.id);

  const newest = await screen.findByLabelText('Shrimp fried rice at Din Tai Fung');
  expect(newest.props.source).toEqual([
    expect.objectContaining({ uri: 'file:///documents/photos/Shrimp fried rice.jpg' }),
  ]);
  expect(screen.getByLabelText('Xiao long bao at Din Tai Fung')).toBeOnTheScreen();
  expect(screen.getByText('1 / 2 photos')).toBeOnTheScreen();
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
  expect(
    within(newest).getByText(`${formatVisitDate(newer)} · ${formatVisitTime(newer)}`),
  ).toBeOnTheScreen();
  expect(within(newest).getByText('Notes on Shrimp fried rice')).toBeOnTheScreen();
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
  expect(screen.getByLabelText('1 visit, First visit')).toBeOnTheScreen();
});

it('opens a visit when its card is tapped', async () => {
  const spot = repos.spots.create(dinTaiFung);
  const entry = logVisit(spot.id, 'Xiao long bao', 5, new Date(2026, 10, 20, 12));
  const user = await renderSpot(spot.id);

  await user.press(await screen.findByRole('button', { name: /^Xiao long bao/ }));

  expect(screen).toHavePathname(`/entry/${entry.id}`);
  expect(screen.getByText(`Entry ${entry.id}`)).toBeOnTheScreen();
});

it('opens the Map tab with this spot picked from "Map"', async () => {
  const spot = repos.spots.create(dinTaiFung);
  const user = await renderSpot(spot.id);

  await user.press(await screen.findByRole('button', { name: 'Map' }));

  expect(screen).toHavePathname('/map');
  expect(screen.getByText(`Map showing ${spot.id}`)).toBeOnTheScreen();
});

it('opens the add drawer for this spot from "Add another visit"', async () => {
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
  expect(screen.getByLabelText('0 visits, First visit')).toBeOnTheScreen();
  expect(screen.getByLabelText('No ratings yet')).toBeOnTheScreen();
  expect(screen.getByLabelText('Not visited yet')).toBeOnTheScreen();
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

it('goes back with the Back button', async () => {
  const spot = repos.spots.create(dinTaiFung);
  await renderRouter(routes, { initialUrl: '/', wrapper: DataProviders });
  await act(() => router.push(`/spot/${spot.id}`));
  const user = userEvent.setup();

  await user.press(await screen.findByRole('button', { name: 'Back' }));

  expect(screen).toHavePathname('/');
});

describe('the ⋯ menu', () => {
  async function renderFromMap(id: string) {
    await renderRouter(routes, { initialUrl: '/', wrapper: DataProviders });
    await act(() => router.push(`/spot/${id}`));
    return userEvent.setup();
  }

  it('opens the edit screen', async () => {
    const spot = repos.spots.create(dinTaiFung);
    const user = await renderFromMap(spot.id);

    await user.press(await screen.findByRole('button', { name: 'More actions' }));
    await user.press(screen.getByRole('menuitem', { name: 'Edit spot' }));

    expect(screen).toHavePathname(`/spot/${spot.id}/edit`);
  });

  it('warns that the visits go too, deletes everything and offers to undo', async () => {
    const spot = repos.spots.create(dinTaiFung);
    logVisit(spot.id, 'Xiao long bao', 5, new Date(2026, 10, 20, 19, 0));
    logVisit(spot.id, 'Fried rice', 4, new Date(2026, 10, 21, 19, 0));
    const user = await renderFromMap(spot.id);
    answerAlert('Delete');

    await user.press(await screen.findByRole('button', { name: 'More actions' }));
    await user.press(screen.getByRole('menuitem', { name: 'Delete spot' }));

    expect(Alert.alert).toHaveBeenCalledWith(
      'Delete Din Tai Fung?',
      'It will be removed from your map, along with its 2 visits.',
      expect.any(Array),
      { cancelable: true },
    );
    expect(screen).toHavePathname('/');
    expect(await screen.findByRole('alert')).toHaveTextContent('Din Tai Fung deleted');
    expect(repos.spots.list()).toEqual([]);
    expect(repos.entries.listTimeline()).toEqual([]);

    await user.press(screen.getByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(repos.spots.getById(spot.id)?.visitCount).toBe(2));
  });

  it('says a spot without visits only leaves the map', async () => {
    const spot = repos.spots.create(dinTaiFung);
    const user = await renderFromMap(spot.id);
    answerAlert('Cancel');

    await user.press(await screen.findByRole('button', { name: 'More actions' }));
    await user.press(screen.getByRole('menuitem', { name: 'Delete spot' }));

    expect(Alert.alert).toHaveBeenCalledWith(
      'Delete Din Tai Fung?',
      'It will be removed from your map.',
      expect.any(Array),
      { cancelable: true },
    );
    expect(repos.spots.getById(spot.id)).not.toBeNull();
  });

  it('says so when the delete fails', async () => {
    const spot = repos.spots.create(dinTaiFung);
    jest.spyOn(repos.spots, 'softDelete').mockImplementation(() => {
      throw new Error('disk I/O error');
    });
    const user = await renderFromMap(spot.id);
    answerAlert('Delete');

    await user.press(await screen.findByRole('button', { name: 'More actions' }));
    await user.press(screen.getByRole('menuitem', { name: 'Delete spot' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't delete this spot. Please try again.",
    );
  });
});
