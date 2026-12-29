import type { Coordinates } from '@/lib/geo';

/**
 * Every query key in one place. Keys are hierarchical, so invalidating
 * `queryKeys.spots.all` refreshes every spot query.
 */
export const queryKeys = {
  spots: {
    all: ['spots'] as const,
    list: () => [...queryKeys.spots.all, 'list'] as const,
    detail: (id: string) => [...queryKeys.spots.all, 'detail', id] as const,
    nearby: (location: Coordinates, radiusM: number) =>
      [...queryKeys.spots.all, 'nearby', location.lat, location.lng, radiusM] as const,
  },
  entries: {
    all: ['entries'] as const,
    timeline: () => [...queryKeys.entries.all, 'timeline'] as const,
    bySpot: (spotId: string) => [...queryKeys.entries.all, 'bySpot', spotId] as const,
    detail: (id: string) => [...queryKeys.entries.all, 'detail', id] as const,
    latestPhoto: (spotId: string) => [...queryKeys.entries.all, 'latestPhoto', spotId] as const,
  },
  /** Where the phone is now. Not journal data either. */
  deviceLocation: ['device-location'] as const,
  /** Reverse geocoding results. Not journal data, so journal invalidation leaves them alone. */
  addresses: {
    all: ['addresses'] as const,
    at: (location: Coordinates) =>
      [...queryKeys.addresses.all, location.lat, location.lng] as const,
  },
  /** Places from open maps, looked up online: by map tile, around a location, or by name. */
  places: {
    all: ['places'] as const,
    inTile: (tile: { x: number; y: number }) =>
      [...queryKeys.places.all, 'tile', tile.x, tile.y] as const,
    around: (location: Coordinates) =>
      [...queryKeys.places.all, 'around', location.lat, location.lng] as const,
    named: (query: string, location: Coordinates) =>
      [...queryKeys.places.all, 'named', query, location.lat, location.lng] as const,
  },
};
