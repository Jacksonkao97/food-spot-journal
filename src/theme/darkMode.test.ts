import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

import { mapAppearance } from './mapStyle';
import { darkTheme, lightTheme } from './theme';

const SRC = join(__dirname, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'theme' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/**
 * Dark mode only works if every colour comes from the theme. A hex colour
 * anywhere else would look the same in both modes, so this fails on one.
 */
describe('dark mode', () => {
  it.each(sourceFiles(SRC).map((file) => [relative(SRC, file), file]))(
    '%s takes its colours from the theme',
    (_name, file) => {
      const source = readFileSync(file, 'utf8');

      expect(source.match(/['"`]#[0-9a-fA-F]{3,8}['"`]|rgba?\(/g) ?? []).toEqual([]);
    },
  );

  it('styles Google Maps dark in dark mode and leaves it alone in light mode', () => {
    expect(mapAppearance(darkTheme)).toMatchObject({ userInterfaceStyle: 'dark' });
    expect(mapAppearance(darkTheme).customMapStyle.length).toBeGreaterThan(0);
    expect(mapAppearance(lightTheme)).toEqual({ userInterfaceStyle: 'light', customMapStyle: [] });
  });
});
