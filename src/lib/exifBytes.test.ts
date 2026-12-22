import { readExifDate, readExifLocation } from './exif';
import { readExifTags } from './exifBytes';

type Tag = { id: number; type: number; count: number; value: number[] };

const ascii = (id: number, text: string): Tag => {
  const value = [...text].map((c) => c.charCodeAt(0)).concat(0);
  return { id, type: 2, count: value.length, value };
};

/** Builds a TIFF block with a main, an EXIF and a GPS directory. */
function tiff({
  little = true,
  main = [],
  exif = [],
  gps = [],
}: {
  little?: boolean;
  main?: Tag[];
  exif?: Tag[];
  gps?: Tag[];
}) {
  const u16 = (n: number) => (little ? [n & 255, n >> 8] : [n >> 8, n & 255]);
  const u32 = (n: number) => {
    const b = [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    return little ? b : b.reverse();
  };
  const size = (tags: Tag[]) =>
    2 +
    tags.length * 12 +
    4 +
    tags.reduce((n, t) => n + (t.value.length > 4 ? t.value.length : 0), 0);
  const directory = (tags: Tag[], at: number) => {
    let dataAt = at + 2 + tags.length * 12 + 4;
    const entries: number[] = [];
    const data: number[] = [];
    for (const t of tags) {
      entries.push(...u16(t.id), ...u16(t.type), ...u32(t.count));
      if (t.value.length > 4) {
        entries.push(...u32(dataAt));
        data.push(...t.value);
        dataAt += t.value.length;
      } else {
        entries.push(...[...t.value, 0, 0, 0, 0].slice(0, 4));
      }
    }
    return [...u16(tags.length), ...entries, ...u32(0), ...data];
  };
  const pointer = (id: number, to: number): Tag => ({ id, type: 4, count: 1, value: u32(to) });
  const mainSize = size([...main, pointer(0x8769, 0), pointer(0x8825, 0)]);
  const exifAt = 8 + mainSize;
  const gpsAt = exifAt + size(exif);
  const mainTags = [...main, pointer(0x8769, exifAt), pointer(0x8825, gpsAt)];
  return [
    ...(little ? [0x49, 0x49] : [0x4d, 0x4d]),
    ...u16(42),
    ...u32(8),
    ...directory(mainTags, 8),
    ...directory(exif, exifAt),
    ...directory(gps, gpsAt),
  ];
}

const degrees = (id: number, dms: [number, number][], little = true): Tag => ({
  id,
  type: 5,
  count: dms.length,
  value: dms.flat().flatMap((n) => {
    const b = [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    return little ? b : b.reverse();
  }),
});

const marker = [0x45, 0x78, 0x69, 0x66, 0, 0];
const photo = (block: number[], before: number[] = [0xff, 0xd8, 0xff, 0xe1, 0, 0]) =>
  new Uint8Array([...before, ...marker, ...block, 0xff, 0xd9]);

/** 33°51'24.42" S, 151°12'55.07" E */
const sydney = (little: boolean) => [
  ascii(1, 'S'),
  degrees(
    2,
    [
      [33, 1],
      [51, 1],
      [2442, 100],
    ],
    little,
  ),
  ascii(3, 'E'),
  degrees(
    4,
    [
      [151, 1],
      [12, 1],
      [5507, 100],
    ],
    little,
  ),
];

describe('readExifTags', () => {
  it.each([true, false])('reads where and when (little endian: %s)', (little) => {
    const tags = readExifTags(
      photo(
        tiff({
          little,
          main: [ascii(0x010f, 'Google'), ascii(0x0132, '2026:11:21 08:00:00')],
          exif: [ascii(0x9003, '2026:11:20 19:42:10'), ascii(0x9011, '+09:00')],
          gps: sydney(little),
        }),
      ),
    );

    expect(tags).toMatchObject({ DateTime: '2026:11:21 08:00:00', GPSLatitudeRef: 'S' });
    expect(readExifDate(tags)).toEqual(new Date('2026-11-20T10:42:10Z'));
    const location = readExifLocation(tags)!;
    expect(location.lat).toBeCloseTo(-33.856783, 5);
    expect(location.lng).toBeCloseTo(151.215297, 5);
  });

  it('finds the data past other bytes that look like its marker, as in HEIC files', () => {
    const decoy = [0x45, 0x78, 0x69, 0x66, 1, ...marker, 1, 2, 3, 4, ...marker, 0x49, 0x49, 0, 0];
    const tags = readExifTags(photo(tiff({ gps: sydney(true) }), decoy));

    expect(readExifLocation(tags)?.lat).toBeCloseTo(-33.856783, 5);
  });

  it('gives no location when Android blanked it, or the position is incomplete', () => {
    const blank: [number, number][] = [
      [0, 0],
      [0, 0],
      [0, 0],
    ];
    const hidden = readExifTags(photo(tiff({ gps: [degrees(2, blank), degrees(4, blank)] })));
    expect(readExifLocation(hidden)).toBeNull();

    const short = readExifTags(photo(tiff({ gps: [degrees(2, [[33, 1]])] })));
    expect(readExifLocation(short)).toBeNull();
  });

  it('finds nothing in a photo without EXIF, or with damaged EXIF', () => {
    expect(readExifTags(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBeNull();

    const cut = photo(tiff({ gps: sydney(true) })).slice(0, 40);
    expect(readExifTags(cut)).toBeNull();
  });

  it('reads EXIF without a GPS or EXIF directory', () => {
    // One tag: DateTime, stored right after the directory.
    const text = [...'2026:11:21 08:00:00'].map((c) => c.charCodeAt(0)).concat(0);
    const block = [0x49, 0x49, 42, 0, 8, 0, 0, 0, 1, 0, 0x32, 1, 2, 0, 20, 0, 0, 0, 26, 0, 0, 0];
    expect(readExifTags(photo([...block, 0, 0, 0, 0, ...text]))).toEqual({
      DateTime: '2026:11:21 08:00:00',
    });
  });

  it('does not hide other errors', () => {
    const bytes = photo(tiff({}));
    const broken = jest.spyOn(DataView.prototype, 'getUint16').mockImplementation(() => {
      throw new TypeError('broken');
    });
    expect(() => readExifTags(bytes)).toThrow('broken');
    broken.mockRestore();
  });
});
