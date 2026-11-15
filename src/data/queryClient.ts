import { QueryClient } from '@tanstack/react-query';

/**
 * Query client tuned for a local database rather than a server:
 * - `networkMode: 'always'`: never pause queries or mutations while offline.
 * - `staleTime: Infinity`: data only changes through our own mutations, which invalidate it.
 * - no retries: a failed local query won't succeed on a second try.
 *
 * Tests pass `{ gcTime: Infinity }` so no garbage-collection timers keep Jest running.
 */
export function createQueryClient({ gcTime }: { gcTime?: number } = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: { networkMode: 'always', staleTime: Infinity, retry: false, gcTime },
      mutations: { networkMode: 'always', retry: false },
    },
  });
}
