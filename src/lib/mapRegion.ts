import type { Coordinates } from './geo';

/**
 * Shapes react-native-maps uses, declared here so this module stays free of
 * native code. They match its `LatLng` and `Region` types.
 */
export type LatLng = { latitude: number; longitude: number };
export type Region = LatLng & { latitudeDelta: number; longitudeDelta: number };

/** About 500 m across: close enough to see which side of the street the pin is on. */
export const STREET_DELTA = 0.005;

/** Shown when nothing is known about where the photo was taken. */
export const WORLD_REGION: Region = {
  latitude: 20,
  longitude: 0,
  latitudeDelta: 120,
  longitudeDelta: 120,
};

export function toLatLng({ lat, lng }: Coordinates): LatLng {
  return { latitude: lat, longitude: lng };
}

export function fromLatLng({ latitude, longitude }: LatLng): Coordinates {
  return { lat: latitude, lng: longitude };
}

/** A square region centred on `center`, `delta` degrees across. */
export function regionAround(center: Coordinates, delta = STREET_DELTA): Region {
  return { ...toLatLng(center), latitudeDelta: delta, longitudeDelta: delta };
}

/**
 * Map zoom levels as supercluster counts them: at zoom 0 the whole world's 360°
 * of longitude spans one screen width, and each level halves that.
 * 20 is about as close as Google Maps and Apple Maps go.
 */
export const MAX_ZOOM = 20;

/** The zoom level whose screen-wide span is closest to the region's. */
export function regionToZoom({ longitudeDelta }: Region): number {
  if (!(longitudeDelta > 0)) return MAX_ZOOM;
  const zoom = Math.round(Math.log2(360 / longitudeDelta));
  return Math.min(Math.max(zoom, 0), MAX_ZOOM);
}

/**
 * The region as a `[west, south, east, north]` box. Longitudes can run past
 * ±180 near the antimeridian; supercluster wraps them itself.
 */
export function regionToBBox(region: Region): [number, number, number, number] {
  const halfLat = region.latitudeDelta / 2;
  const halfLng = region.longitudeDelta / 2;
  return [
    region.longitude - halfLng,
    Math.max(-90, region.latitude - halfLat),
    region.longitude + halfLng,
    Math.min(90, region.latitude + halfLat),
  ];
}

/**
 * A region centred on `center` that shows the span of zoom level `zoom`.
 * Latitude degrees are stretched on the map away from the equator, so the
 * latitude span shrinks by cos(latitude) to keep the region roughly square.
 */
export function regionAtZoom(center: Coordinates, zoom: number): Region {
  const longitudeDelta = 360 / 2 ** zoom;
  const latitudeDelta = longitudeDelta * Math.cos((center.lat * Math.PI) / 180);
  return { ...toLatLng(center), latitudeDelta, longitudeDelta };
}

/** Extra room around the outermost points, so their markers aren't cut off at the edge. */
const FIT_PADDING = 1.5;

/**
 * The smallest region that shows every point, with some padding and never
 * closer than street level. `null` when there are no points.
 * Points on both sides of the antimeridian get a world-wide box; v1 accepts that.
 */
export function regionForPoints(points: readonly Coordinates[]): Region | null {
  const [first, ...rest] = points;
  if (!first) return null;

  let minLat = first.lat;
  let maxLat = first.lat;
  let minLng = first.lng;
  let maxLng = first.lng;
  for (const { lat, lng } of rest) {
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
  }

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.min(Math.max((maxLat - minLat) * FIT_PADDING, STREET_DELTA), 180),
    longitudeDelta: Math.min(Math.max((maxLng - minLng) * FIT_PADDING, STREET_DELTA), 360),
  };
}
