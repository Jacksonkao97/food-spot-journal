import type { Coordinates } from './geo';

/**
 * Pure helpers that read the GPS position and date taken from a photo's EXIF
 * data, as expo-image-picker returns it. No React Native imports.
 *
 * The two platforms shape the data differently:
 * - Android: `GPSLatitude` / `GPSLongitude` are signed decimal degrees.
 * - iOS: they are positive degrees, with the hemisphere in `GPSLatitudeRef`
 *   (`N` / `S`) and `GPSLongitudeRef` (`E` / `W`).
 * Both give `DateTimeOriginal` as `YYYY:MM:DD HH:MM:SS` in the camera's local time;
 * iOS may add the UTC offset in `OffsetTimeOriginal`.
 */
export type Exif = Readonly<Record<string, unknown>>;

/**
 * The GPS position stored in the photo, or `null` when it has none.
 * Validity (range, the (0, 0) "no fix" value) is left to `resolveCaptureLocation`.
 */
export function readExifLocation(exif: Exif | null | undefined): Coordinates | null {
  if (!exif) return null;
  const lat = signedDegrees(exif.GPSLatitude, exif.GPSLatitudeRef, 'S');
  const lng = signedDegrees(exif.GPSLongitude, exif.GPSLongitudeRef, 'W');
  return lat == null || lng == null ? null : { lat, lng };
}

function signedDegrees(value: unknown, ref: unknown, negativeRef: 'S' | 'W'): number | null {
  const degrees = toNumber(value);
  if (degrees == null) return null;
  if (typeof ref !== 'string' || ref.trim() === '') return degrees;
  return ref.trim().toUpperCase() === negativeRef ? -Math.abs(degrees) : Math.abs(degrees);
}

function toNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

const EXIF_DATE = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/;
const UTC_OFFSET = /^([+-])(\d{2}):(\d{2})$/;

/**
 * When the photo was taken, or `null` when the EXIF has no usable date.
 * Prefers `DateTimeOriginal` (the shutter moment) over `DateTimeDigitized` and
 * `DateTime` (which editors rewrite). Without a UTC offset the time is read
 * as the phone's local time, which is right for photos taken nearby.
 */
export function readExifDate(exif: Exif | null | undefined): Date | null {
  if (!exif) return null;
  const candidates: [date: unknown, offset: unknown][] = [
    [exif.DateTimeOriginal, exif.OffsetTimeOriginal],
    [exif.DateTimeDigitized, exif.OffsetTimeDigitized],
    [exif.DateTime, exif.OffsetTime],
  ];
  for (const [date, offset] of candidates) {
    const parsed = parseExifDate(date, offset);
    if (parsed) return parsed;
  }
  return null;
}

/** Parses `YYYY:MM:DD HH:MM:SS`, with an optional `±HH:MM` offset. */
export function parseExifDate(value: unknown, offset?: unknown): Date | null {
  if (typeof value !== 'string') return null;
  const match = EXIF_DATE.exec(value.trim());
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  // Cameras without a clock set write zeros, and JS would roll those (or a
  // 31 February) over into a real date, so check the calendar first.
  const calendarDay = new Date(Date.UTC(year, month - 1, day));
  const realDay = calendarDay.getUTCMonth() === month - 1 && calendarDay.getUTCDate() === day;
  if (!realDay || year < 1900 || hour > 23 || minute > 59 || second > 59) return null;

  const offsetMatch = typeof offset === 'string' ? UTC_OFFSET.exec(offset.trim()) : null;
  if (!offsetMatch) return new Date(year, month - 1, day, hour, minute, second);

  const [, sign, offsetHours, offsetMinutes] = offsetMatch;
  const offsetMs = (Number(offsetHours) * 60 + Number(offsetMinutes)) * 60_000;
  const utc = Date.UTC(year, month - 1, day, hour, minute, second);
  return new Date(sign === '-' ? utc + offsetMs : utc - offsetMs);
}
