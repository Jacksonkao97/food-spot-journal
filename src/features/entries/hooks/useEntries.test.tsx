import { QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createQueryClient } from '@/data/queryClient';
import { RepositoryProvider } from '@/data/RepositoryProvider';
import { createTestRepositories, type TestRepositories } from '@/data/testing';
import { useNearbySpots, useSpot, useSpots } from '@/features/spots/hooks/useSpots';

import type { NewEntry } from '../entry.schema';
import { useCreateEntry, useDeleteEntry, useEntries } from './useEntries';

const location = { lat: 25.033964, lng: 121.564468 };

let repos: TestRepositories;

beforeEach(() => {
  repos = createTestRepositories();
});

afterEach(() => {
  repos.close();
});

/** Real query client and repositories over an in-memory database. */
function DataProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient({ gcTime: Infinity })}>
      <RepositoryProvider repositories={repos}>{children}</RepositoryProvider>
    </QueryClientProvider>
  );
}

const render = <T,>(hook: () => T) => renderHook(hook, { wrapper: DataProviders });

function newEntry(spotId: string): NewEntry {
  return {
    spot: { type: 'existing', spotId },
    dishName: 'Tonkotsu ramen',
    rating: 5,
    visitedAt: new Date('2026-11-14T12:00:00Z'),
    ...location,
    photo: { localPath: 'photos/a.jpg', width: 1600, height: 1200 },
  };
}

describe('journal query hooks', () => {
  it('refreshes spot figures and the timeline after saving an entry', async () => {
    const spot = repos.spots.create({ name: 'Ramen Spot', ...location });
    const { result } = await render(() => ({
      spot: useSpot(spot.id),
      timeline: useEntries(),
      createEntry: useCreateEntry(),
    }));
    await waitFor(() => expect(result.current.spot.data?.visitCount).toBe(0));

    await act(() => result.current.createEntry.mutateAsync(newEntry(spot.id)));

    await waitFor(() => expect(result.current.spot.data?.visitCount).toBe(1));
    expect(result.current.spot.data?.averageRating).toBe(5);
    expect(result.current.timeline.data?.map((e) => e.dishName)).toEqual(['Tonkotsu ramen']);
  });

  it('removes a deleted entry from the timeline and the spot list figures', async () => {
    const spot = repos.spots.create({ name: 'Ramen Spot', ...location });
    const entry = repos.entries.create(newEntry(spot.id));
    const { result } = await render(() => ({
      spots: useSpots(),
      timeline: useEntries(),
      deleteEntry: useDeleteEntry(),
    }));
    await waitFor(() => expect(result.current.timeline.data).toHaveLength(1));

    const { undo } = await act(() => result.current.deleteEntry.mutateAsync(entry.id));

    await waitFor(() => expect(result.current.timeline.data).toEqual([]));
    expect(result.current.spots.data?.[0]?.visitCount).toBe(0);

    await act(undo);

    await waitFor(() => expect(result.current.timeline.data).toHaveLength(1));
    expect(result.current.spots.data?.[0]?.visitCount).toBe(1);
  });

  it('surfaces repository errors on the mutation', async () => {
    const { result } = await render(() => useCreateEntry());

    await act(async () => {
      await expect(result.current.mutateAsync(newEntry(crypto.randomUUID()))).rejects.toThrow(
        /not found/,
      );
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });

  it('keeps the nearby query idle until there is a location', async () => {
    repos.spots.create({ name: 'Ramen Spot', ...location });
    const { result, rerender } = await renderHook(
      ({ at }: { at: typeof location | null }) => useNearbySpots(at),
      { wrapper: DataProviders, initialProps: { at: null as typeof location | null } },
    );

    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.data).toBeUndefined();

    await rerender({ at: location });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
  });
});
