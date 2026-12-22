import type { Exif } from './exif';

/**
 * Reads the few EXIF tags the app needs (GPS position and dates) straight from a photo
 * file's bytes, in the shape `src/lib/exif.ts` takes. No React Native imports.
 *
 * Used on Android, where the photo comes from the file chooser instead of
 * expo-image-picker. EXIF is a small TIFF file inside the photo, after an `Exif\0\0` marker,
 * in JPEG and HEIC alike, so this looks for the marker rather than parsing each format.
 */
export function readExifTags(bytes: Uint8Array): Exif | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let at = bytes.indexOf(MARKER[0]!);
  while (at !== -1) {
    if (MARKER.every((byte, i) => bytes[at + i] === byte)) {
      const tags = readTiff(view, at + MARKER.length);
      if (tags) return tags;
    }
    at = bytes.indexOf(MARKER[0]!, at + 1);
  }
  return null;
}

/** "Exif" and two zero bytes. */
const MARKER = [0x45, 0x78, 0x69, 0x66, 0, 0];

const EXIF_IFD = 0x8769;
const GPS_IFD = 0x8825;

const MAIN_TAGS: Record<number, string> = { 0x0132: 'DateTime' };
const EXIF_TAGS: Record<number, string> = {
  0x9003: 'DateTimeOriginal',
  0x9004: 'DateTimeDigitized',
  0x9010: 'OffsetTime',
  0x9011: 'OffsetTimeOriginal',
  0x9012: 'OffsetTimeDigitized',
};
const GPS_TAGS: Record<number, string> = {
  1: 'GPSLatitudeRef',
  2: 'GPSLatitude',
  3: 'GPSLongitudeRef',
  4: 'GPSLongitude',
};

const ASCII = 2;
const LONG = 4;
const RATIONAL = 5;
const ENTRY_SIZE = 12;

function readTiff(view: DataView, start: number): Exif | null {
  try {
    const order = view.getUint16(start);
    if (order !== 0x4949 && order !== 0x4d4d) return null;
    const little = order === 0x4949;
    if (view.getUint16(start + 2, little) !== 42) return null;

    const tiff = { view, start, little };
    const main = readDirectory(tiff, view.getUint32(start + 4, little), {
      ...MAIN_TAGS,
      [EXIF_IFD]: 'exif',
      [GPS_IFD]: 'gps',
    });
    const { exif, gps, ...tags } = main;
    return {
      ...tags,
      ...(typeof exif === 'number' && readDirectory(tiff, exif, EXIF_TAGS)),
      ...(typeof gps === 'number' && readDirectory(tiff, gps, GPS_TAGS)),
    };
  } catch (error) {
    // The data points past the end of the file: damaged, or not EXIF after all.
    if (error instanceof RangeError) return null;
    throw error;
  }
}

type Tiff = { view: DataView; start: number; little: boolean };

/** Reads the wanted tags of one directory: a count, then 12 bytes per tag. */
function readDirectory(
  { view, start, little }: Tiff,
  offset: number,
  wanted: Record<number, string>,
): Record<string, string | number> {
  const found: Record<string, string | number> = {};
  const count = view.getUint16(start + offset, little);
  for (let i = 0; i < count; i++) {
    const entry = start + offset + 2 + i * ENTRY_SIZE;
    const name = wanted[view.getUint16(entry, little)];
    if (!name) continue;
    const type = view.getUint16(entry + 2, little);
    const length = view.getUint32(entry + 4, little);
    const pointer = () => start + view.getUint32(entry + 8, little);

    if (type === ASCII) {
      // Up to four characters are stored in the entry itself.
      found[name] = readText(view, length <= 4 ? entry + 8 : pointer(), length);
    } else if (type === LONG) {
      found[name] = view.getUint32(entry + 8, little);
    } else if (type === RATIONAL && length === 3) {
      const [degrees, minutes, seconds] = [0, 8, 16].map(
        (skip) =>
          view.getUint32(pointer() + skip, little) / view.getUint32(pointer() + skip + 4, little),
      ) as [number, number, number];
      found[name] = degrees + minutes / 60 + seconds / 3600;
    }
  }
  return found;
}

function readText(view: DataView, at: number, length: number): string {
  let text = '';
  for (let i = 0; i < length; i++) {
    const code = view.getUint8(at + i);
    if (code === 0) break;
    text += String.fromCharCode(code);
  }
  return text;
}
