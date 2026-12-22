import { existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, join, relative } from 'path';

/**
 * The Maestro flows in .maestro/ only run on an emulator (EAS Workflows), so a
 * renamed label would only show up there. These checks catch that on every PR:
 * each flow targets this app, its files exist, and the screen text it looks
 * for still exists in the source.
 */
const ROOT = join(__dirname, '../../..');
const MAESTRO = join(ROOT, '.maestro');
const ANDROID_PACKAGE = 'io.github.jacksonkao97.foodspotjournal';

/** Text the flows type in themselves, or that comes from the test photos' names. */
const FIXTURE_TEXT = ['Ichiran Shibuya', 'Tonkotsu ramen', 'Gyoza', '.jpg', '${PHOTO}'];

/** Text built from numbers, with the function that builds it (checked separately). */
const GENERATED_TEXT: [RegExp, string][] = [
  [/^\d stars?$/, "'stars'"], // RatingStars
  [/^\d+ visits?$/, '`${count} visits`'], // formatVisitCount
  [/^Rated \d\.\d out of 5 on average$/, ' out of 5 on average`'], // spot page stat card
];

function yamlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return yamlFiles(path);
    return entry.name.endsWith('.yaml') && entry.name !== 'config.yaml' ? [path] : [];
  });
}

function sourceText(dir: string): string {
  return readdirSync(dir, { withFileTypes: true })
    .map((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return sourceText(path);
      return /\.tsx?$/.test(entry.name) && !entry.name.includes('.test.')
        ? readFileSync(path, 'utf8')
        : '';
    })
    .join('\n');
}

const flows = yamlFiles(MAESTRO);
const source = sourceText(join(ROOT, 'src'));

/** Unescapes the bits of a regex the flows use (`.*` suffixes, `\.`), giving plain text. */
const plain = (pattern: string) => pattern.replace(/\.\*$/, '').replace(/\\(.)/g, '$1');

describe.each(flows.map((file) => [relative(ROOT, file), file]))('%s', (_name, file) => {
  const yaml = readFileSync(file, 'utf8');

  it('targets this app', () => {
    expect(yaml).toMatch(new RegExp(`^appId: ${ANDROID_PACKAGE.replace(/\./g, '\\.')}$`, 'm'));
  });

  it('only refers to files that exist', () => {
    const paths = [
      ...yaml.matchAll(/^\s*(?:- runFlow:|file:)\s*(\S+\.yaml)\s*$/gm),
      ...yaml.matchAll(/^\s*- '(\.\.\/media\/[^']+)'$/gm),
    ].map((match) => match[1]!);
    for (const path of paths) {
      expect(existsSync(join(dirname(file), path))).toBe(true);
    }
  });

  it('looks for text the app still shows', () => {
    const texts = [
      ...yaml.matchAll(/(?:tapOn|assertVisible|assertNotVisible|visible): ['"](.+)['"]$/gm),
    ]
      .map((match) => plain(match[1]!))
      .filter((text) => !FIXTURE_TEXT.some((fixture) => text.includes(fixture)));
    for (const text of texts) {
      const generated = GENERATED_TEXT.find(([pattern]) => pattern.test(text));
      const found = source.includes(generated ? generated[1] : text);
      expect({ text, found }).toEqual({ text, found: true });
    }
  });
});
