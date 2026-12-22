import { fetchFoodTile } from './overturePlaces';
import { encodeArchive, encodeTile, tilePlace } from './testing/foodTiles';

const tile = { x: 12819, y: 8050 };
const mockFetch = jest.fn();
const archive = encodeArchive(tile, encodeTile([tilePlace('Nando’s'), tilePlace('Sushi Zanmai')]));

const listing = (...releases: string[]) =>
  `<ListBucketResult><Prefix>tiles/</Prefix>${releases
    .map((r) => `<CommonPrefixes><Prefix>tiles/${r}/</Prefix></CommonPrefixes>`)
    .join('')}</ListBucketResult>`;

/** Overture's bucket: lists its releases and serves byte ranges of the archive. */
function serve({ releases = ['2026-11-18.0', '2026-12-16.0'], ranges = true } = {}) {
  mockFetch.mockImplementation(async (url: string, init: { headers?: { Range?: string } }) => {
    if (url.includes('list-type=2')) {
      return { ok: true, status: 200, text: async () => listing(...releases) };
    }
    const [start, end] = init.headers!.Range!.match(/\d+/g)!.map(Number);
    return {
      ok: true,
      status: ranges ? 206 : 200,
      arrayBuffer: async () => archive.slice(start, end! + 1).buffer,
    };
  });
}

beforeEach(() => {
  mockFetch.mockReset();
  jest.spyOn(globalThis, 'fetch').mockImplementation(mockFetch);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('fetchFoodTile', () => {
  it('reads the tile from the newest release', async () => {
    serve();

    const places = await fetchFoodTile(tile);

    expect(places.map(({ name }) => name)).toEqual(['Nando’s', 'Sushi Zanmai']);
    const archiveUrls = mockFetch.mock.calls.slice(1).map(([url]) => url as string);
    expect(new Set(archiveUrls)).toEqual(
      new Set([expect.stringMatching(/\/tiles\/2026-12-16\.0\/places\.pmtiles$/)]),
    );
  });

  it('finds nothing where the archive has no tile', async () => {
    serve();
    await expect(fetchFoodTile({ x: 1, y: 1 })).resolves.toEqual([]);
  });

  it('never downloads the whole archive', async () => {
    serve({ ranges: false });
    await expect(fetchFoodTile(tile)).rejects.toThrow('byte range');
  });

  it('rejects without a release, or when the server fails', async () => {
    serve({ releases: [] });
    await expect(fetchFoodTile(tile)).rejects.toThrow('No Overture release');

    mockFetch.mockResolvedValue({ ok: false, status: 503 });
    await expect(fetchFoodTile(tile)).rejects.toThrow('503');
  });

  it('gives up on a server that does not answer', async () => {
    jest.useFakeTimers();
    mockFetch.mockImplementation(
      (_url: string, { signal }: { signal: AbortSignal }) =>
        new Promise((_, reject) =>
          signal.addEventListener('abort', () => reject(new Error('aborted'))),
        ),
    );
    const result = expect(fetchFoodTile(tile)).rejects.toThrow('aborted');
    jest.advanceTimersByTime(20_000);
    await result;
  });
});
