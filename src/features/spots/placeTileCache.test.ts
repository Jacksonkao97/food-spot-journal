import { fetchPlaceTile } from './overturePlaces';
import { loadPlaceTile } from './placeTileCache';

const mockFiles = new Map<string, string>();
let mockDiskFull = false;

type MockPart = string | { uri: string };

jest.mock('expo-file-system', () => {
  const join = (parts: MockPart[]) =>
    parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  return {
    Paths: { cache: { uri: 'file:///cache' } },
    Directory: class {
      uri: string;
      constructor(...parts: MockPart[]) {
        this.uri = join(parts);
      }
      create() {}
    },
    File: class {
      uri: string;
      constructor(...parts: MockPart[]) {
        this.uri = join(parts);
      }
      get exists() {
        return mockFiles.has(this.uri);
      }
      async text() {
        return mockFiles.get(this.uri)!;
      }
      async write(content: string) {
        if (mockDiskFull) throw new Error('disk full');
        mockFiles.set(this.uri, content);
      }
    },
  };
});
jest.mock('./overturePlaces', () => ({ fetchPlaceTile: jest.fn() }));

const mockedFetch = jest.mocked(fetchPlaceTile);
const tile = { x: 12819, y: 8050 };
const place = (name: string) => ({ id: name, name, suggested: true, lat: 3.1, lng: 101.6 });
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  mockFiles.clear();
  mockDiskFull = false;
  mockedFetch.mockReset().mockResolvedValue([place('Old')]);
});
afterEach(() => jest.restoreAllMocks());

/** Loads the tile once, then moves the clock. */
async function loadedDaysAgo(days: number) {
  await loadPlaceTile(tile);
  const now = Date.now();
  jest.spyOn(Date, 'now').mockReturnValue(now + days * DAY);
}

describe('loadPlaceTile', () => {
  it('downloads a tile once', async () => {
    await loadedDaysAgo(20);

    await expect(loadPlaceTile(tile)).resolves.toEqual([place('Old')]);
    expect(mockedFetch).toHaveBeenCalledTimes(1);

    await loadPlaceTile({ x: 1, y: 1 });
    expect(mockedFetch).toHaveBeenCalledTimes(2);
  });

  it('downloads it again after a month', async () => {
    await loadedDaysAgo(31);
    mockedFetch.mockResolvedValue([place('New')]);

    await expect(loadPlaceTile(tile)).resolves.toEqual([place('New')]);
  });

  it('keeps using an old tile while a new one fails', async () => {
    await loadedDaysAgo(31);
    mockedFetch.mockRejectedValue(new Error('offline'));

    await expect(loadPlaceTile(tile)).resolves.toEqual([place('Old')]);
  });

  it('rejects when there is nothing at all', async () => {
    mockedFetch.mockRejectedValue(new Error('offline'));
    await expect(loadPlaceTile(tile)).rejects.toThrow('offline');
  });

  it('works without a usable file', async () => {
    mockFiles.set('file:///cache/open-places-1/12819-8050.json', '{"savedAt":');
    mockDiskFull = true;
    await expect(loadPlaceTile(tile)).resolves.toEqual([place('Old')]);
  });
});
