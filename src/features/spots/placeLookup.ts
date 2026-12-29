import { z } from 'zod';

import { boundingBox, type Coordinates } from '@/lib/geo';

import type { OpenPlace } from './placeTile';

/**
 * The backup for `overturePlaces.ts`: Photon (https://github.com/komoot/photon), a free
 * geocoder over OpenStreetMap that needs no key. Its public server may be down and is only for
 * "very occasional searches", so it is asked when Overture has no answer, never on every key
 * press. OpenStreetMap knows few shops inside malls, but some places that Overture misses. It
 * asks to be credited where its data is shown.
 */
const SERVER_URL = 'https://photon.komoot.io';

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
  'shop:convenience',
  'shop:supermarket',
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
export function lookupPlaces(
  { lat, lng }: Coordinates,
  radiusM: number,
  signal?: AbortSignal,
): Promise<OpenPlace[]> {
  return ask('reverse', [`lat=${lat}`, `lon=${lng}`, `radius=${radiusM / 1000}`], signal);
}

/**
 * The food places within about `radiusM` of `location` whose name is like `query`.
 * Rejects like `lookupPlaces`.
 */
export function searchPlaces(
  query: string,
  location: Coordinates,
  radiusM: number,
  signal?: AbortSignal,
): Promise<OpenPlace[]> {
  const { minLng, minLat, maxLng, maxLat } = boundingBox(location, radiusM);
  const params = [
    `q=${encodeURIComponent(query)}`,
    `lat=${location.lat}`,
    `lon=${location.lng}`,
    // Photon has no boxes across the date line; the location still pulls near places up.
    ...(minLng <= maxLng ? [`bbox=${minLng},${minLat},${maxLng},${maxLat}`] : []),
  ];
  return ask('api', params, signal);
}

async function ask(
  endpoint: 'reverse' | 'api',
  params: string[],
  signal?: AbortSignal,
): Promise<OpenPlace[]> {
  const all = [
    ...params,
    `limit=${LIMIT}`,
    ...FOOD_TAGS.map((tag) => `osm_tag=${encodeURIComponent(tag)}`),
  ];
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, TIMEOUT_MS);
  signal?.addEventListener('abort', abort);
  try {
    const response = await fetch(`${SERVER_URL}/${endpoint}?${all.join('&')}`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Place lookup failed: ${response.status}`);
    const { features } = responseSchema.parse(await response.json());
    return features.flatMap(({ properties, geometry }) => {
      const name = properties.name?.trim();
      const [placeLng, placeLat] = geometry.coordinates;
      const id = `${properties.osm_type}${properties.osm_id}`;
      return name ? [{ id, name, suggested: true, lat: placeLat, lng: placeLng }] : [];
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
