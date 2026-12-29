import Storage from 'expo-sqlite/kv-store';
import { Gunzip } from 'fflate';
import { Compression, PMTiles, type Source } from 'pmtiles';
import { z } from 'zod';

import { readPlaceTile, TILE_ZOOM, type OpenPlace, type TileId } from './placeTile';

/**
 * Overture Maps (https://overturemaps.org): free, open place data that knows most shops inside
 * malls, which OpenStreetMap doesn't. Its public bucket has a new release every month and
 * drops old ones after 60 days. There is no search API; each release has a map tile archive
 * that can be read a tile at a time, so a request says only which 2.4 km square is asked for.
 */
const BUCKET_URL = 'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com';

/** Per request. The tile itself is 0.5 to 3 MB in a city. */
const TIMEOUT_MS = 15_000;

/** Unpacked at a time; a phone needs a few ms for this much, so the app stays responsive. */
const CHUNK_BYTES = 64 * 1024;

/** Where the newest release's name is kept, so that most lookups needn't ask for it. */
const RELEASE_KEY = 'overture-release';

/** New releases come monthly and old ones stay for 60 days. */
const RELEASE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/** The server answered, but with an error. */
class HttpError extends Error {}

/** The named places in one map tile. Rejects when it can't be read. */
export async function fetchPlaceTile(tile: TileId): Promise<OpenPlace[]> {
  const known = knownRelease();
  if (known) {
    try {
      return await readTile(known, tile);
    } catch (error) {
      // The release may have been taken down; anything else is not its fault.
      if (!(error instanceof HttpError)) throw error;
    }
  }
  const release = await latestRelease();
  const places = await readTile(release, tile);
  rememberRelease(release);
  return places;
}

const knownReleaseSchema = z.object({ release: z.string(), foundAt: z.number() });

function knownRelease(): string | null {
  try {
    const known = knownReleaseSchema.parse(JSON.parse(Storage.getItemSync(RELEASE_KEY) ?? ''));
    const age = Date.now() - known.foundAt;
    return age >= 0 && age < RELEASE_MAX_AGE_MS ? known.release : null;
  } catch {
    return null;
  }
}

function rememberRelease(release: string): void {
  try {
    Storage.setItemSync(RELEASE_KEY, JSON.stringify({ release, foundAt: Date.now() }));
  } catch {
    // It only costs a request next time.
  }
}

async function readTile(release: string, tile: TileId): Promise<OpenPlace[]> {
  // A new archive each time: it would remember a failed request forever. Tiles are cached by the caller.
  const archive = new PMTiles(
    httpSource(`${BUCKET_URL}/tiles/${release}/places.pmtiles`),
    undefined,
    decompress,
  );
  const response = await archive.getZxy(TILE_ZOOM, tile.x, tile.y);
  return response ? readPlaceTile(new Uint8Array(response.data), tile) : [];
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
    if (!response.ok) throw new HttpError(`Overture lookup failed: ${response.status}`);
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
