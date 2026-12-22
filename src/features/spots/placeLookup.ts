import { z } from 'zod';

import type { Coordinates } from '@/lib/geo';

/**
 * Photon (https://github.com/komoot/photon), a free geocoder over OpenStreetMap that needs no
 * key. Its public server is meant for light use and may be down, so the name it finds is
 * only ever a suggestion. OpenStreetMap asks to be credited where its data is shown.
 */
const REVERSE_URL = 'https://photon.komoot.io/reverse';

/** How far from the pin a store may be, in km: the width of a street and its pavements. */
const RADIUS_KM = 0.05;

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
  features: z.array(z.object({ properties: z.object({ name: z.string().optional() }) })),
});

/**
 * The name of the food place nearest to `location`, or `null` when there is none close by.
 * Rejects when the lookup fails, times out or is cancelled through `signal`.
 */
export async function lookupPlaceName(
  { lat, lng }: Coordinates,
  signal?: AbortSignal,
): Promise<string | null> {
  const params = [
    `lat=${lat}`,
    `lon=${lng}`,
    `radius=${RADIUS_KM}`,
    'limit=5',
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
    // Nearest first; some places have no name.
    const names = features.map(({ properties }) => properties.name?.trim());
    return names.find((name) => name) ?? null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}
