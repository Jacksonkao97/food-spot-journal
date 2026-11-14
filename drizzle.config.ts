import { defineConfig } from 'drizzle-kit';

// Generates SQL migrations from src/db/schema.ts. `driver: 'expo'` also writes
// migrations.js, which bundles the SQL files into the app (see babel.config.js).
export default defineConfig({
  dialect: 'sqlite',
  driver: 'expo',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
});
