import { isValidCoordinates, type Coordinates } from './geo';

export type CaptureLocationSource = 'manual' | 'exif' | 'device' | 'spot';

export type CaptureLocation = Coordinates & { source: CaptureLocationSource };

type MaybeCoordinates = Coordinates | null | undefined;

/**
 * Picks an entry's capture location (see GLOSSARY.md):
 *
 * 1. `manual`: a pin the user placed. It only exists when they chose to fix the
 *    location, so it always wins.
 * 2. `exif`: GPS stored in a gallery photo. It records where the photo was taken,
 *    which beats where the phone is now.
 * 3. `device`: the phone's location at capture time (camera flow).
 * 4. `spot`: the spot the user is adding a visit to ("Add another visit"), so a
 *    photo with no location still lands where they ate.
 *
 * Returns `null` when none is usable, which sends the user to the manual pin.
 * Invalid values, including the (0, 0) some cameras write when they have no fix, are skipped.
 */
export function resolveCaptureLocation(
  exif: MaybeCoordinates,
  device: MaybeCoordinates,
  manual: MaybeCoordinates,
  spot: MaybeCoordinates = null,
): CaptureLocation | null {
  const candidates: [CaptureLocationSource, MaybeCoordinates][] = [
    ['manual', manual],
    ['exif', exif],
    ['device', device],
    ['spot', spot],
  ];

  for (const [source, coords] of candidates) {
    if (isUsable(coords)) {
      return { lat: coords.lat, lng: coords.lng, source };
    }
  }
  return null;
}

/** "Null Island" (0, 0) is in the Atlantic Ocean, so it almost always means "no GPS fix". */
function isUsable(coords: MaybeCoordinates): coords is Coordinates {
  return coords != null && isValidCoordinates(coords) && !(coords.lat === 0 && coords.lng === 0);
}
