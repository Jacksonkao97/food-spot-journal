import { lookupPlaces, searchPlaces } from './placeLookup';

const shibuya = { lat: 35.661777, lng: 139.704051 };
const mockFetch = jest.fn();

function answer(names: (string | undefined)[], ok = true) {
  const features = names.map((name, i) => ({
    type: 'Feature',
    properties: { name, osm_type: 'N', osm_id: i },
    geometry: { type: 'Point', coordinates: [139.7, 35.6] },
  }));
  return { ok, status: ok ? 200 : 503, json: async () => ({ features }) };
}

beforeEach(() => {
  mockFetch.mockReset();
  jest.spyOn(globalThis, 'fetch').mockImplementation(mockFetch);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** A fetch that only ends when it is aborted. */
function hang() {
  mockFetch.mockImplementation(
    (_url: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_, reject) =>
        signal.addEventListener('abort', () => reject(new Error('aborted'))),
      ),
  );
}

describe('lookupPlaces', () => {
  it('asks for food places around the pin and returns the ones with a name', async () => {
    mockFetch.mockResolvedValue(answer([undefined, ' ', ' Ichiran Shibuya ', 'Afuri']));

    await expect(lookupPlaces(shibuya, 100)).resolves.toEqual([
      { id: 'N2', name: 'Ichiran Shibuya', suggested: true, lat: 35.6, lng: 139.7 },
      { id: 'N3', name: 'Afuri', suggested: true, lat: 35.6, lng: 139.7 },
    ]);

    const url = mockFetch.mock.calls[0]?.[0] as string;
    expect(url).toMatch(/^https:\/\/photon\.komoot\.io\/reverse\?lat=35\.661777&lon=139\.704051&/);
    expect(url).toContain('&radius=0.1&');
    expect(url).toContain('osm_tag=amenity%3Arestaurant');
  });

  it('finds nothing when no food place is close', async () => {
    mockFetch.mockResolvedValue(answer([]));
    await expect(lookupPlaces(shibuya, 100)).resolves.toEqual([]);
  });

  it('rejects when the server fails or answers something else', async () => {
    mockFetch.mockResolvedValue(answer([], false));
    await expect(lookupPlaces(shibuya, 100)).rejects.toThrow('503');

    mockFetch.mockResolvedValue({ ok: true, json: async () => ({ message: 'no' }) });
    await expect(lookupPlaces(shibuya, 100)).rejects.toThrow();
  });

  it('gives up when cancelled', async () => {
    hang();
    const controller = new AbortController();
    const lookup = lookupPlaces(shibuya, 100, controller.signal);

    controller.abort();

    await expect(lookup).rejects.toThrow('aborted');
  });

  it('gives up after a few seconds', async () => {
    jest.useFakeTimers();
    hang();
    const result = expect(lookupPlaces(shibuya, 100)).rejects.toThrow('aborted');

    jest.advanceTimersByTime(6_000);

    await result;
  });
});

describe('searchPlaces', () => {
  it('asks for places with a name like this one, close to the pin', async () => {
    mockFetch.mockResolvedValue(answer(['Ichiran & Co']));

    await expect(searchPlaces('ichiran & co', shibuya, 20_000)).resolves.toHaveLength(1);

    const url = new URL(mockFetch.mock.calls[0]?.[0] as string);
    expect(url.origin + url.pathname).toBe('https://photon.komoot.io/api');
    expect(url.searchParams.get('q')).toBe('ichiran & co');
    expect(url.searchParams.get('lat')).toBe('35.661777');
    const [west, south, east, north] = url.searchParams.get('bbox')!.split(',').map(Number);
    expect(west).toBeLessThan(shibuya.lng);
    expect(south).toBeLessThan(shibuya.lat);
    expect(east).toBeGreaterThan(shibuya.lng);
    expect(north).toBeGreaterThan(shibuya.lat);
  });

  it('leaves the box out across the date line', async () => {
    mockFetch.mockResolvedValue(answer([]));
    await searchPlaces('cafe', { lat: -17, lng: 179.99 }, 20_000);
    expect(mockFetch.mock.calls[0]?.[0]).not.toContain('bbox');
  });
});
