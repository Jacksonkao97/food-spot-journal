import type { Database } from '@/db/types';

/**
 * What every repository needs. Ids and the clock are injected so tests are
 * deterministic and the app can use expo-crypto while tests use Node's crypto.
 */
export type RepositoryContext = {
  db: Database;
  newId: () => string;
  now: () => Date;
};
