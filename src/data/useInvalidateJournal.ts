import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { queryKeys } from './queryKeys';

/**
 * Refreshes every spot and entry query. Any write can change both: an entry
 * changes its spot's visit count and rating, and a spot's name shows on its entries.
 * Local queries are cheap, so refreshing everything beats tracking exact dependencies.
 */
export function useInvalidateJournal() {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.spots.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.entries.all }),
      ]),
    [queryClient],
  );
}
