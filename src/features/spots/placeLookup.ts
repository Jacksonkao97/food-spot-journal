import { z } from 'zod';

import type { Coordinates } from '@/lib/geo';

import type { FoodPlace } from './foodTile';

/**
 * The backup for `overturePlaces.ts`: Photon (https://github.com/komoot/photon), a free geocoder over OpenStreetMap that needs no
 * key. Its public server is meant for light use and may be down, and OpenStreetMap knows few
 * shops inside malls. OpenStreetMap asks to be credited where its data is shown.
 */
const REVERSE_URL = 'https://photon.komoot.io/reverse';

const LIMIT = 20;

const TIMEOUT_MS = 6_000;

/** OpenStreetMap tags of places that serve or sell food. */
const FOOD_TAGS = [
  'amenity:restaurant',
  'amenity:cafe',
  'amenity:fast_food',
  'amenity:food_court',
  'amenity:bar',
  'amenity:pub',
  'amenity:ice_cream',
  'shop:bakery',
  'shop:pastry',
  'shop:confectionery',
  'shop:coffee',
  'shop:tea',
  'shop:deli',
];

const responseSchema = z.object({
  features: z.array(
    z.object({
      properties: z.object({
        name: z.string().optional(),
        osm_type: z.string(),
        osm_id: z.number(),
      }),
      geometry: z.object({ coordinates: z.tuple([z.number(), z.number()]) }),
    }),
  ),
});

/**
 * The named food places within `radiusM` of `location`, nearest first.
 * Rejects when the lookup fails, times out or is cancelled through `signal`.
 */
export async function lookupPlaces(
  { lat, lng }: Coordinates,
  radiusM: number,
  signal?: AbortSignal,
): Promise<FoodPlace[]> {
  const params = [
    `lat=${lat}`,
    `lon=${lng}`,
    `radius=${radiusM / 1000}`,
    `limit=${LIMIT}`,
    ...FOOD_TAGS.map((tag) => `osm_tag=${encodeURIComponent(tag)}`),
  ];
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, TIMEOUT_MS);
  signal?.addEventListener('abort', abort);
  try {
    const response = await fetch(`${REVERSE_URL}?${params.join('&')}`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Place lookup failed: ${response.status}`);
    const { features } = responseSchema.parse(await response.json());
    return features.flatMap(({ properties, geometry }) => {
      const name = properties.name?.trim();
      const [placeLng, placeLat] = geometry.coordinates;
      const id = `${properties.osm_type}${properties.osm_id}`;
      return name ? [{ id, name, lat: placeLat, lng: placeLng }] : [];
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
