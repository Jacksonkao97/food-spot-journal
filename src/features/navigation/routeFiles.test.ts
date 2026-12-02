import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const APP_DIR = join(__dirname, '../../app');

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  });
}

/** ADR 0008: route files only wire URLs to screens, so all logic stays in src/features. */
describe('src/app route files', () => {
  const files = listFiles(APP_DIR);

  it('finds the route files', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files.map((file) => [relative(APP_DIR, file), file]))(
    '%s is a one-line re-export from src/features',
    (_name, file) => {
      const source = readFileSync(file, 'utf8').trim();

      // A route may also re-export Expo Router's named `ErrorBoundary`.
      expect(source).toMatch(
        /^export \{ \w+ as default(, ErrorBoundary)? \} from '@\/features\/[\w/]+';$/,
      );
    },
  );
});
