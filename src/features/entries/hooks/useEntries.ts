import { useMutation, useQuery } from '@tanstack/react-query';

import { queryKeys } from '@/data/queryKeys';
import { useRepositories } from '@/data/RepositoryProvider';
import { useInvalidateJournal } from '@/data/useInvalidateJournal';

import type { EntryUpdate, NewEntry } from '../entry.schema';

/** The Journal timeline, newest visit first. */
export function useEntries() {
  const { entries } = useRepositories();
  return useQuery({
    queryKey: queryKeys.entries.timeline(),
    queryFn: () => entries.listTimeline(),
  });
}

export function useSpotEntries(spotId: string) {
  const { entries } = useRepositories();
  return useQuery({
    queryKey: queryKeys.entries.bySpot(spotId),
    queryFn: () => entries.listBySpot(spotId),
  });
}

/** The photo from a spot's latest visit, for the map's preview card. */
export function useLatestSpotPhoto(spotId: string) {
  const { entries } = useRepositories();
  return useQuery({
    queryKey: queryKeys.entries.latestPhoto(spotId),
    queryFn: () => entries.latestPhotoBySpot(spotId),
  });
}

export function useEntry(id: string) {
  const { entries } = useRepositories();
  return useQuery({ queryKey: queryKeys.entries.detail(id), queryFn: () => entries.getById(id) });
}

export function useCreateEntry() {
  const { entries } = useRepositories();
  const invalidate = useInvalidateJournal();
  return useMutation({
    mutationFn: async (input: NewEntry) => entries.create(input),
    onSuccess: invalidate,
  });
}

export function useUpdateEntry() {
  const { entries } = useRepositories();
  const invalidate = useInvalidateJournal();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: EntryUpdate }) =>
      entries.update(id, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteEntry() {
  const { entries } = useRepositories();
  const invalidate = useInvalidateJournal();
  return useMutation({
    mutationFn: async (id: string) => entries.softDelete(id),
    onSuccess: invalidate,
  });
}
