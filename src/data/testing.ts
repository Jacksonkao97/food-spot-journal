import { randomUUID } from 'node:crypto';

import { createTestDb } from '@/db/testing';

import { createRepositories } from './repositories';
import type { RepositoryContext } from './types';

/**
 * In-memory database plus real repositories for tests. The clock starts at a
 * fixed time and only moves when a test calls `tick()`, so timestamps are predictable.
 */
export function createTestRepositories(start = new Date('2026-11-14T12:00:00Z')) {
  const testDb = createTestDb();
  let current = start.getTime();

  const context: RepositoryContext = {
    db: testDb.db,
    newId: randomUUID,
    now: () => new Date(current),
  };

  return {
    ...testDb,
    ...createRepositories(context),
    /** Advances the fake clock. */
    tick(ms = 1000) {
      current += ms;
    },
  };
}

export type TestRepositories = ReturnType<typeof createTestRepositories>;
