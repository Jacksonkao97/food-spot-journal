/**
 * Pure geo helpers: distance, nearby-spot matching and the bounding box the
 * repository uses to narrow nearby queries in SQL. No React Native imports.
 */

export type Coordinates = {
  lat: number;
  lng: number;
};

/** Mean Earth radius (IUGG), in metres. */
export const EARTH_RADIUS_M = 6_371_008.8;

/** Default radius for "is this the same place?", per ADR 0004. */
export const NEARBY_RADIUS_M = 50;

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
const toDegrees = (radians: number) => (radians * 180) / Math.PI;

/** True for finite coordinates within ±90° latitude and ±180° longitude. */
export function isValidCoordinates(value: Coordinates): boolean {
  const { lat, lng } = value;
  return (
    Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
  );
}

/** Great-circle distance between two points in metres (haversine formula). */
export function distanceM(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  // min() guards against floating-point drift pushing h just above 1.
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type WithDistance<T> = T & { distanceM: number };

/**
 * Spots within `radiusM` of `location` (inclusive), nearest first, each with its distance.
 * Generic so callers keep their own spot type.
 */
export function findNearbySpots<T extends Coordinates>(
  location: Coordinates,
  spots: readonly T[],
  radiusM: number = NEARBY_RADIUS_M,
): WithDistance<T>[] {
  return spots
    .map((spot) => ({ ...spot, distanceM: distanceM(location, spot) }))
    .filter((spot) => spot.distanceM <= radiusM)
    .sort((a, b) => a.distanceM - b.distanceM);
}

/**
 * A lat/lng rectangle that contains every point within `radiusM` of `center`.
 * Use it as a cheap indexed SQL prefilter, then run `findNearbySpots` on the rows it returns.
 *
 * When the box crosses the antimeridian (±180°), `minLng` is greater than `maxLng`:
 * match `lng >= minLng OR lng <= maxLng` instead of a single range. `isInBoundingBox` handles both.
 */
export type BoundingBox = {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
};

export function boundingBox(center: Coordinates, radiusM: number): BoundingBox {
  const latDelta = toDegrees(radiusM / EARTH_RADIUS_M);
  const minLat = Math.max(-90, center.lat - latDelta);
  const maxLat = Math.min(90, center.lat + latDelta);

  // Longitude degrees shrink towards the poles. Use the latitude edge nearest a
  // pole so the box never cuts off a point; if that edge reaches a pole, every
  // longitude is in range.
  const widestLat = Math.max(Math.abs(minLat), Math.abs(maxLat));
  // At a pole cos() is ~0, so lngDelta becomes huge (or Infinity) and the check below catches it.
  const lngDelta = toDegrees(radiusM / (EARTH_RADIUS_M * Math.cos(toRadians(widestLat))));

  if (lngDelta >= 180) {
    return { minLat, maxLat, minLng: -180, maxLng: 180 };
  }

  return {
    minLat,
    maxLat,
    minLng: wrapLongitude(center.lng - lngDelta),
    maxLng: wrapLongitude(center.lng + lngDelta),
  };
}

export function isInBoundingBox(point: Coordinates, box: BoundingBox): boolean {
  if (point.lat < box.minLat || point.lat > box.maxLat) return false;
  return box.minLng <= box.maxLng
    ? point.lng >= box.minLng && point.lng <= box.maxLng
    : point.lng >= box.minLng || point.lng <= box.maxLng;
}

/** Wraps a longitude into [-180, 180]. */
function wrapLongitude(lng: number): number {
  if (lng > 180) return lng - 360;
  if (lng < -180) return lng + 360;
  return lng;
}

/** "12 m", "1.4 km": a short distance label for nearby spots. */
export function formatDistance(metres: number): string {
  const rounded = Math.round(metres);
  if (rounded < 1000) return `${rounded} m`;
  return `${(metres / 1000).toFixed(1)} km`;
}
