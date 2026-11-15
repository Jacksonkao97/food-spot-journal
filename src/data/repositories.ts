import { createEntryRepository } from '@/features/entries/entryRepository';
import { createSpotRepository } from '@/features/spots/spotRepository';

import type { RepositoryContext } from './types';

export function createRepositories(context: RepositoryContext) {
  return {
    spots: createSpotRepository(context),
    entries: createEntryRepository(context),
  };
}

export type Repositories = ReturnType<typeof createRepositories>;
