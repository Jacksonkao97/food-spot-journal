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
