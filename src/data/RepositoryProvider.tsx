import { createContext, useContext, type ReactNode } from 'react';

import type { Repositories } from './repositories';

const RepositoryContext = createContext<Repositories | null>(null);

/** Gives hooks their repositories: the app's real ones, or in-memory ones in tests. */
export function RepositoryProvider({
  repositories,
  children,
}: {
  repositories: Repositories;
  children: ReactNode;
}) {
  return <RepositoryContext.Provider value={repositories}>{children}</RepositoryContext.Provider>;
}

export function useRepositories(): Repositories {
  const repositories = useContext(RepositoryContext);
  if (!repositories) {
    throw new Error('useRepositories must be used inside <RepositoryProvider>');
  }
  return repositories;
}
