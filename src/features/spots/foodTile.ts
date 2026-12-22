import { PbfReader } from 'pbf';
import { z } from 'zod';

import type { Coordinates } from '@/lib/geo';

/** A place that serves or sells food, from an open map. */
export type FoodPlace = Coordinates & { id: string; name: string };

/** A map tile's column and row at `TILE_ZOOM`. */
export type TileId = { x: number; y: number };

/** The only zoom Overture's places tiles have: about 2.4 km across at the equator. */
export const TILE_ZOOM = 14;

const TILES_ACROSS = 2 ** TILE_ZOOM;
const DEFAULT_EXTENT = 4096;

/** Overture rates how likely a place is to exist, from 0 to 1. Below this most are wrong or gone. */
const MIN_CONFIDENCE = 0.5;

/** Where `location` falls on the tile grid, in tiles (Web Mercator). */
function toTile({ lat, lng }: Coordinates) {
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * TILES_ACROSS,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * TILES_ACROSS,
  };
}

function fromTile(x: number, y: number): Coordinates {
  const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / TILES_ACROSS)));
  return { lat: (lat * 180) / Math.PI, lng: (x / TILES_ACROSS) * 360 - 180 };
}

/** The tiles that hold everything within `radiusM` of `location`: one, or up to four near an edge. */
export function tilesAround(location: Coordinates, radiusM: number): TileId[] {
  const { x, y } = toTile(location);
  const tileM = (40_075_017 * Math.cos((location.lat * Math.PI) / 180)) / TILES_ACROSS;
  const reach = radiusM / tileM;
  const tiles: TileId[] = [];
  for (let row = Math.floor(y - reach); row <= Math.floor(y + reach); row++) {
    if (row < 0 || row >= TILES_ACROSS) continue;
    for (let column = Math.floor(x - reach); column <= Math.floor(x + reach); column++) {
      tiles.push({ x: (column + TILES_ACROSS) % TILES_ACROSS, y: row });
    }
  }
  return tiles;
}

const taxonomySchema = z.object({ hierarchy: z.array(z.string()) });

function isFood(taxonomy: string): boolean {
  if (!taxonomy.includes('food_and_drink')) return false;
  const parsed = taxonomySchema.safeParse(JSON.parse(taxonomy));
  return parsed.success && parsed.data.hierarchy[0] === 'food_and_drink';
}

/**
 * The food places in one of Overture's places tiles (a Mapbox Vector Tile).
 *
 * A city tile unpacks to over 10 MB, nearly all of it text the app has no use for (contact
 * details, sources), so this reads only what it needs instead of decoding every place.
 */
export function readFoodTile(data: Uint8Array, tile: TileId): FoodPlace[] {
  const pbf = new PbfReader(data);
  const places: FoodPlace[] = [];
  let field: number;
  while ((field = pbf.nextField())) {
    if (field === 3) places.push(...readLayer(pbf, pbf.readVarint() + pbf.pos, tile));
  }
  return places;
}

/** Reads a layer: its places come first, then the keys and values that they point to. */
function readLayer(pbf: PbfReader, end: number, tile: TileId): FoodPlace[] {
  const features: number[] = [];
  const keys: string[] = [];
  const values: number[] = [];
  let extent = DEFAULT_EXTENT;
  let field: number;
  while ((field = pbf.nextField(end))) {
    if (field === 2) features.push(pbf.pos);
    else if (field === 3) keys.push(pbf.readString());
    else if (field === 4) values.push(pbf.pos);
    else if (field === 5) extent = pbf.readVarint();
  }

  const valueAt = (index: number) => {
    pbf.pos = values[index]!;
    return readValue(pbf);
  };
  const foodByValue = new Map<number, boolean>();
  const servesFood = (index: number) => {
    let food = foodByValue.get(index);
    if (food === undefined) {
      const taxonomy = valueAt(index);
      food = typeof taxonomy === 'string' && isFood(taxonomy);
      foodByValue.set(index, food);
    }
    return food;
  };

  const places: FoodPlace[] = [];
  for (const position of features) {
    pbf.pos = position;
    const { tags, geometry } = readFeature(pbf);
    const tag: Record<string, number | undefined> = {};
    for (let i = 0; i + 1 < tags.length; i += 2) tag[keys[tags[i]!]!] = tags[i + 1];
    if (tag.taxonomy === undefined || !servesFood(tag.taxonomy)) continue;
    if (tag.id === undefined || tag['@name'] === undefined || geometry.length < 3) continue;
    if (tag.confidence !== undefined && Number(valueAt(tag.confidence)) < MIN_CONFIDENCE) continue;
    if (tag.operating_status !== undefined && valueAt(tag.operating_status) !== 'open') continue;
    const name = String(valueAt(tag['@name'])).replace(/\s+/g, ' ').trim();
    if (!name) continue;
    // A point is one "move to" command and its zigzag-encoded x and y.
    const x = tile.x + zigzag(geometry[1]!) / extent;
    const y = tile.y + zigzag(geometry[2]!) / extent;
    places.push({ id: String(valueAt(tag.id)), name, ...fromTile(x, y) });
  }
  pbf.pos = end;
  return places;
}

function readFeature(pbf: PbfReader) {
  const end = pbf.readVarint() + pbf.pos;
  let tags: number[] = [];
  let geometry: number[] = [];
  let field: number;
  while ((field = pbf.nextField(end))) {
    if (field === 2) tags = pbf.readPackedVarint([]);
    else if (field === 4) geometry = pbf.readPackedVarint([]);
  }
  return { tags, geometry };
}

/** The parts of a value this app reads: text, or a number. */
function readValue(pbf: PbfReader): string | number | null {
  const end = pbf.readVarint() + pbf.pos;
  let value: string | number | null = null;
  let field: number;
  while ((field = pbf.nextField(end))) {
    if (field === 1) value = pbf.readString();
    else if (field === 2) value = pbf.readFloat();
    else if (field === 3) value = pbf.readDouble();
    else if (field === 4 || field === 5) value = pbf.readVarint();
  }
  return value;
}

const zigzag = (n: number) => (n >>> 1) ^ -(n & 1);
