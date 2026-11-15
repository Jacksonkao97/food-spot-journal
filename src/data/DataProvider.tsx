import { QueryClientProvider } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useState, type ReactNode } from 'react';

import { db } from '@/db/client';

import { createQueryClient } from './queryClient';
import { createRepositories } from './repositories';
import { RepositoryProvider } from './RepositoryProvider';

/**
 * App-wide data layer: TanStack Query plus repositories over the on-device database.
 * Render inside `DatabaseProvider`, so migrations have run first.
 */
export function DataProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  const [repositories] = useState(() =>
    createRepositories({ db, newId: randomUUID, now: () => new Date() }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <RepositoryProvider repositories={repositories}>{children}</RepositoryProvider>
    </QueryClientProvider>
  );
}
