import { lookupPlaceName } from './placeLookup';

const shibuya = { lat: 35.661777, lng: 139.704051 };
const mockFetch = jest.fn();

function answer(names: (string | undefined)[], ok = true) {
  const features = names.map((name) => ({ type: 'Feature', properties: { name } }));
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

describe('lookupPlaceName', () => {
  it('asks for food places around the pin and takes the nearest one with a name', async () => {
    mockFetch.mockResolvedValue(answer([undefined, ' ', ' Ichiran Shibuya ', 'Afuri']));

    await expect(lookupPlaceName(shibuya)).resolves.toBe('Ichiran Shibuya');

    const url = mockFetch.mock.calls[0]?.[0] as string;
    expect(url).toMatch(/^https:\/\/photon\.komoot\.io\/reverse\?lat=35\.661777&lon=139\.704051&/);
    expect(url).toContain('osm_tag=amenity%3Arestaurant');
  });

  it('finds nothing when no food place is close', async () => {
    mockFetch.mockResolvedValue(answer([]));
    await expect(lookupPlaceName(shibuya)).resolves.toBeNull();
  });

  it('rejects when the server fails or answers something else', async () => {
    mockFetch.mockResolvedValue(answer([], false));
    await expect(lookupPlaceName(shibuya)).rejects.toThrow('503');

    mockFetch.mockResolvedValue({ ok: true, json: async () => ({ message: 'no' }) });
    await expect(lookupPlaceName(shibuya)).rejects.toThrow();
  });

  it('gives up when cancelled', async () => {
    hang();
    const controller = new AbortController();
    const lookup = lookupPlaceName(shibuya, controller.signal);

    controller.abort();

    await expect(lookup).rejects.toThrow('aborted');
  });

  it('gives up after a few seconds', async () => {
    jest.useFakeTimers();
    hang();
    const result = expect(lookupPlaceName(shibuya)).rejects.toThrow('aborted');

    jest.advanceTimersByTime(6_000);

    await result;
  });
});
