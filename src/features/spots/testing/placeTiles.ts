import { gzipSync } from 'node:zlib';

import { PbfWriter } from 'pbf';
import { zxyToTileId } from 'pmtiles';

import { TILE_ZOOM, type TileId } from '../placeTile';

export type TilePlace = {
  /** Position in the tile, 0 to 4096 from its north-west corner. */
  x: number;
  y: number;
  /** Written as they are, like Overture does: `@name`, `taxonomy` (JSON), `confidence`, ... */
  properties: Record<string, string | number>;
};

/** A place that passes every check, before `properties` changes something. */
export function tilePlace(name: string, properties: TilePlace['properties'] = {}): TilePlace {
  return {
    x: 2048,
    y: 2048,
    properties: {
      id: `id-${name}`,
      '@name': name,
      taxonomy: '{"primary":"restaurant","hierarchy":["food_and_drink","restaurant"]}',
      confidence: 0.9,
      phones: '["+60 3 0000 0000"]',
      ...properties,
    },
  };
}

/** Encodes places as a Mapbox Vector Tile. */
export function encodeTile(places: readonly TilePlace[]): Uint8Array {
  const keys: string[] = [];
  const values: (string | number)[] = [];
  const indexIn = <T>(list: T[], item: T) => {
    const index = list.indexOf(item);
    return index >= 0 ? index : list.push(item) - 1;
  };
  const tile = new PbfWriter();
  tile.writeMessage(
    3,
    (_, layer) => {
      layer.writeStringField(1, 'place');
      for (const place of places) {
        const tags = Object.entries(place.properties).flatMap(([key, value]) => [
          indexIn(keys, key),
          indexIn(values, value),
        ]);
        layer.writeMessage(
          2,
          (__, feature) => {
            feature.writeVarintField(1, 7);
            feature.writePackedVarint(2, tags);
            feature.writeVarintField(3, 1);
            // "Move to", then x and y, zigzag-encoded.
            feature.writePackedVarint(4, [9, zigzag(place.x), zigzag(place.y)]);
          },
          null,
        );
      }
      for (const key of keys) layer.writeStringField(3, key);
      for (const value of values) {
        layer.writeMessage(
          4,
          (__, message) => {
            if (typeof value === 'string') message.writeStringField(1, value);
            else message.writeDoubleField(3, value);
          },
          null,
        );
      }
      layer.writeVarintField(5, 4096);
      layer.writeVarintField(15, 2);
    },
    null,
  );
  return tile.finish();
}

const zigzag = (n: number) => (n << 1) ^ (n >> 31);

/** A PMTiles archive with one tile in it. */
export function encodeArchive({ x, y }: TileId, tile: Uint8Array): Uint8Array {
  const HEADER_BYTES = 127;
  const data = gzipSync(tile);
  const directory = new PbfWriter();
  // One entry: how many, its tile id, its run length, its length and its offset plus one.
  for (const n of [1, zxyToTileId(TILE_ZOOM, x, y), 1, data.length, 1]) directory.writeVarint(n);
  const root = gzipSync(directory.finish());

  const archive = new Uint8Array(HEADER_BYTES + root.length + data.length);
  const view = new DataView(archive.buffer);
  archive.set(new TextEncoder().encode('PMTiles'));
  view.setUint8(7, 3);
  view.setUint32(8, HEADER_BYTES, true);
  view.setUint32(16, root.length, true);
  view.setUint32(56, HEADER_BYTES + root.length, true);
  view.setUint32(64, data.length, true);
  view.setUint8(97, 2);
  view.setUint8(98, 2);
  view.setUint8(99, 1);
  view.setUint8(100, TILE_ZOOM);
  view.setUint8(101, TILE_ZOOM);
  archive.set(root, HEADER_BYTES);
  archive.set(data, HEADER_BYTES + root.length);
  return archive;
}
