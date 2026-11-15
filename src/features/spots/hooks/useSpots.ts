import { skipToken, useMutation, useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/data/queryKeys';
import { useRepositories } from '@/data/RepositoryProvider';
import { useInvalidateJournal } from '@/data/useInvalidateJournal';
import { NEARBY_RADIUS_M, type Coordinates } from '@/lib/geo';

import type { NewSpot, SpotUpdate } from '../spot.schema';

export function useSpots() {
  const { spots } = useRepositories();
  return useQuery({ queryKey: queryKeys.spots.list(), queryFn: () => spots.list() });
}

export function useSpot(id: string) {
  const { spots } = useRepositories();
  return useQuery({ queryKey: queryKeys.spots.detail(id), queryFn: () => spots.getById(id) });
}

/** Spots near `location`; idle until a location is known. */
export function useNearbySpots(location: Coordinates | null, radiusM = NEARBY_RADIUS_M) {
  const { spots } = useRepositories();
  return useQuery({
    queryKey: location
      ? queryKeys.spots.nearby(location, radiusM)
      : [...queryKeys.spots.all, 'nearby', 'none'],
    queryFn: location ? () => spots.findNearby(location, radiusM) : skipToken,
  });
}

export function useCreateSpot() {
  const { spots } = useRepositories();
  const invalidate = useInvalidateJournal();
  return useMutation({
    mutationFn: async (input: NewSpot) => spots.create(input),
    onSuccess: invalidate,
  });
}

export function useUpdateSpot() {
  const { spots } = useRepositories();
  const invalidate = useInvalidateJournal();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: SpotUpdate }) => spots.update(id, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteSpot() {
  const { spots } = useRepositories();
  const invalidate = useInvalidateJournal();
  return useMutation({
    mutationFn: async (id: string) => spots.softDelete(id),
    onSuccess: invalidate,
  });
}
