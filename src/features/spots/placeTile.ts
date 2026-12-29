import { PbfReader } from 'pbf';
import { z } from 'zod';

import type { Coordinates } from '@/lib/geo';

/** A named place from an open map. */
export type OpenPlace = Coordinates & {
  id: string;
  name: string;
  /**
   * Worth offering before the user types: it serves or sells food and most likely exists.
   * Any other place only comes up when its name is typed.
   */
  suggested: boolean;
};

/** A map tile's column and row at `TILE_ZOOM`. */
export type TileId = { x: number; y: number };

/** The only zoom Overture's places tiles have: about 2.4 km across at the equator. */
export const TILE_ZOOM = 14;

const TILES_ACROSS = 2 ** TILE_ZOOM;
const DEFAULT_EXTENT = 4096;

/** Overture rates how likely a place is to exist, from 0 to 1. Below this most are wrong or gone. */
const LIKELY = 0.5;

/** Below this a place isn't even found by its name. */
const MIN_CONFIDENCE = 0.2;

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

/** Kinds of shop that sell something to eat, inside Overture's "shopping". */
const FOOD_SHOPS = ['convenience_store', 'food_and_beverage_store', 'department_store', 'market'];
const NOT_FOOD = ['health_food_store', 'vitamin_and_supplement_store', 'tobacco_shop'];

function sellsFood(taxonomy: string): boolean {
  // Most places are something else, and parsing thousands of them takes a while.
  if (!/food_and|store|market/.test(taxonomy)) return false;
  const parsed = taxonomySchema.safeParse(JSON.parse(taxonomy));
  if (!parsed.success) return false;
  const [top, kind = '', detail = ''] = parsed.data.hierarchy;
  if (top === 'food_and_drink') return true;
  return top === 'shopping' && FOOD_SHOPS.includes(kind) && !NOT_FOOD.includes(detail);
}

/**
 * The named places in one of Overture's places tiles (a Mapbox Vector Tile).
 *
 * A city tile unpacks to over 10 MB, nearly all of it text the app has no use for (contact
 * details, sources), so this reads only what it needs instead of decoding every place.
 */
export function readPlaceTile(data: Uint8Array, tile: TileId): OpenPlace[] {
  const pbf = new PbfReader(data);
  const places: OpenPlace[] = [];
  let field: number;
  while ((field = pbf.nextField())) {
    if (field === 3) places.push(...readLayer(pbf, pbf.readVarint() + pbf.pos, tile));
  }
  return places;
}

/** Reads a layer: its places come first, then the keys and values that they point to. */
function readLayer(pbf: PbfReader, end: number, tile: TileId): OpenPlace[] {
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
  const sellsFoodByValue = new Map<number, boolean>();
  const isFood = (index: number) => {
    let food = sellsFoodByValue.get(index);
    if (food === undefined) {
      const taxonomy = valueAt(index);
      food = typeof taxonomy === 'string' && sellsFood(taxonomy);
      sellsFoodByValue.set(index, food);
    }
    return food;
  };

  const places: OpenPlace[] = [];
  for (const position of features) {
    pbf.pos = position;
    const { tags, geometry } = readFeature(pbf);
    const tag: Record<string, number | undefined> = {};
    for (let i = 0; i + 1 < tags.length; i += 2) tag[keys[tags[i]!]!] = tags[i + 1];
    if (tag.id === undefined || tag['@name'] === undefined || geometry.length < 3) continue;
    const confidence = tag.confidence === undefined ? 1 : Number(valueAt(tag.confidence));
    if (confidence < MIN_CONFIDENCE) continue;
    if (tag.operating_status !== undefined && valueAt(tag.operating_status) !== 'open') continue;
    const name = String(valueAt(tag['@name'])).replace(/\s+/g, ' ').trim();
    if (!name) continue;
    // A point is one "move to" command and its zigzag-encoded x and y.
    const x = tile.x + zigzag(geometry[1]!) / extent;
    const y = tile.y + zigzag(geometry[2]!) / extent;
    const suggested = confidence >= LIKELY && tag.taxonomy !== undefined && isFood(tag.taxonomy);
    places.push({ id: String(valueAt(tag.id)), name, suggested, ...fromTile(x, y) });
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
