import { Gunzip } from 'fflate';
import { Compression, PMTiles, type Source } from 'pmtiles';

import { readFoodTile, TILE_ZOOM, type FoodPlace, type TileId } from './foodTile';

/**
 * Overture Maps (https://overturemaps.org): free, open place data that knows most shops inside
 * malls, which OpenStreetMap doesn't. Its public bucket has a new release every month and
 * drops old ones after 60 days. There is no search API; each release has a map tile archive
 * that can be read a tile at a time, so a request says only which 2.4 km square is asked for.
 */
const BUCKET_URL = 'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com';

/** Per request. The tile itself is 0.5 to 3 MB in a city. */
const TIMEOUT_MS = 20_000;

/** Unpacked at a time; a phone needs a few ms for this much, so the app stays responsive. */
const CHUNK_BYTES = 32 * 1024;

/** The food places in one map tile. Rejects when it can't be read. */
export async function fetchFoodTile(tile: TileId): Promise<FoodPlace[]> {
  const release = await latestRelease();
  // A new archive each time: it would remember a failed request forever. Tiles are cached by the caller.
  const archive = new PMTiles(
    httpSource(`${BUCKET_URL}/tiles/${release}/places.pmtiles`),
    undefined,
    decompress,
  );
  const response = await archive.getZxy(TILE_ZOOM, tile.x, tile.y);
  return response ? readFoodTile(new Uint8Array(response.data), tile) : [];
}

async function latestRelease(): Promise<string> {
  const listing = await request(`${BUCKET_URL}/?list-type=2&prefix=tiles/&delimiter=/`, (r) =>
    r.text(),
  );
  // Releases are named by date ("2026-12-16.0"), so the last one in order is the newest.
  const releases = [...listing.matchAll(/<Prefix>tiles\/([^<]+)\/<\/Prefix>/g)].map((m) => m[1]!);
  const latest = releases.sort().at(-1);
  if (!latest) throw new Error('No Overture release found');
  return latest;
}

function httpSource(url: string): Source {
  return {
    getKey: () => url,
    getBytes: async (offset, length) => ({
      data: await request(
        url,
        (response) => {
          // Anything but "partial content" could be the whole archive, which is over 20 GB.
          if (response.status !== 206) throw new Error('Overture ignored the byte range');
          return response.arrayBuffer();
        },
        { Range: `bytes=${offset}-${offset + length - 1}` },
      ),
    }),
  };
}

async function request<T>(
  url: string,
  read: (response: Response) => Promise<T>,
  headers?: Record<string, string>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { headers, signal: controller.signal });
    if (!response.ok) throw new Error(`Overture lookup failed: ${response.status}`);
    return await read(response);
  } catch (error) {
    // Also stops a body nobody is going to read.
    controller.abort();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** Unpacks in small steps with a pause after each, because a city tile unpacks to over 10 MB. */
async function decompress(data: ArrayBuffer, compression: Compression): Promise<ArrayBuffer> {
  if (compression === Compression.None) return data;
  if (compression !== Compression.Gzip) throw new Error('Unknown tile compression');
  const input = new Uint8Array(data);
  const chunks: Uint8Array[] = [];
  let size = 0;
  const gunzip = new Gunzip((chunk) => {
    chunks.push(chunk);
    size += chunk.length;
  });
  for (let start = 0; start < input.length; start += CHUNK_BYTES) {
    const end = start + CHUNK_BYTES;
    gunzip.push(input.subarray(start, end), end >= input.length);
    if (end < input.length) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  const output = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    output.set(chunk, at);
    at += chunk.length;
  }
  return output.buffer;
}
