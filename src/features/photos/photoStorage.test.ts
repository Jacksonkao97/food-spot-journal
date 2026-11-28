import { ImageManipulator } from 'expo-image-manipulator';

import {
  deletePhoto,
  PHOTO_JPEG_QUALITY,
  PHOTO_MAX_EDGE,
  photoUri,
  storePhoto,
} from './photoStorage';

/** URIs of the files that exist in the fake file system below. */
const mockFiles = new Set<string>();
/** URIs of the directories created through it. */
const mockDirs = new Set<string>();
/** URIs whose delete fails, as if the file were locked. */
const mockUndeletable = new Set<string>();

type MockPathPart = string | { uri: string };

jest.mock('expo-file-system', () => {
  const join = (parts: MockPathPart[]) =>
    parts
      .map((p) => (typeof p === 'string' ? p : p.uri))
      .reduce((base, next) => `${base.replace(/\/$/, '')}/${next}`);

  class File {
    uri: string;
    constructor(...parts: MockPathPart[]) {
      this.uri = join(parts);
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    delete() {
      if (mockUndeletable.has(this.uri)) throw new Error(`Cannot delete ${this.uri}`);
      if (!mockFiles.delete(this.uri)) throw new Error(`No file at ${this.uri}`);
    }
    async move(destination: File) {
      if (!mockFiles.delete(this.uri)) throw new Error(`No file at ${this.uri}`);
      mockFiles.add(destination.uri);
    }
  }

  class Directory {
    uri: string;
    constructor(...parts: MockPathPart[]) {
      this.uri = `${join(parts).replace(/\/$/, '')}/`;
    }
    create() {
      mockDirs.add(this.uri);
    }
  }

  return {
    File,
    Directory,
    Paths: {
      get document() {
        return new Directory('file:///data/app/files/');
      },
    },
  };
});

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: jest.fn() },
}));

const mockedManipulate = jest.mocked(ImageManipulator.manipulate);

const id = '0b6c2a3e-7f1d-4c8e-9a51-3d2f6b7c8e90';
const cachedUri = 'file:///data/app/cache/ImageManipulator/resized.jpg';
const storedUri = `file:///data/app/files/photos/${id}.jpg`;

/** Fakes one manipulation: decoding gives an image whose save writes `cachedUri`. */
function fakeManipulation({
  size = { width: 1600, height: 1200 },
  renderError,
  saveError,
}: {
  size?: { width: number; height: number };
  renderError?: Error;
  saveError?: Error;
} = {}) {
  const image = {
    saveAsync: jest.fn(async () => {
      if (saveError) throw saveError;
      mockFiles.add(cachedUri);
      return { uri: cachedUri, ...size };
    }),
    release: jest.fn(),
  };
  const context = {
    renderAsync: jest.fn(async () => {
      if (renderError) throw renderError;
      return image;
    }),
    release: jest.fn(),
  };
  mockedManipulate.mockReturnValue(context as unknown as ReturnType<typeof mockedManipulate>);
  return { context, image };
}

beforeEach(() => {
  mockFiles.clear();
  mockDirs.clear();
  mockUndeletable.clear();
});

describe('storePhoto', () => {
  it('saves a resized JPEG as photos/<id>.jpg and returns its relative path and size', async () => {
    const { image } = fakeManipulation({ size: { width: 1200, height: 1600 } });

    const stored = await storePhoto('file:///cache/Camera/original.jpg', () => id);

    expect(stored).toEqual({ localPath: `photos/${id}.jpg`, width: 1200, height: 1600 });
    expect(mockedManipulate).toHaveBeenCalledWith('file:///cache/Camera/original.jpg', {
      maxWidth: PHOTO_MAX_EDGE,
      maxHeight: PHOTO_MAX_EDGE,
    });
    expect(image.saveAsync).toHaveBeenCalledWith({
      format: 'jpeg',
      compress: PHOTO_JPEG_QUALITY,
    });
    expect(mockDirs).toEqual(new Set(['file:///data/app/files/photos/']));
    expect(mockFiles).toEqual(new Set([storedUri]));
  });

  it('releases the native image and context once the photo is stored', async () => {
    const { context, image } = fakeManipulation();

    await storePhoto('file:///original.jpg', () => id);

    expect(image.release).toHaveBeenCalledTimes(1);
    expect(context.release).toHaveBeenCalledTimes(1);
  });

  it('rejects and releases the context when the photo cannot be decoded', async () => {
    const { context } = fakeManipulation({ renderError: new Error('Could not load image') });

    await expect(storePhoto('file:///gone.jpg', () => id)).rejects.toThrow('Could not load image');
    expect(context.release).toHaveBeenCalledTimes(1);
    expect(mockFiles.size).toBe(0);
  });

  it('rejects and releases everything when the JPEG cannot be written', async () => {
    const { context, image } = fakeManipulation({ saveError: new Error('Disk full') });

    await expect(storePhoto('file:///original.jpg', () => id)).rejects.toThrow('Disk full');
    expect(image.release).toHaveBeenCalledTimes(1);
    expect(context.release).toHaveBeenCalledTimes(1);
    expect(mockFiles.size).toBe(0);
  });
});

describe('photoUri', () => {
  it('resolves a relative path against the current document directory', () => {
    expect(photoUri(`photos/${id}.jpg`)).toBe(storedUri);
  });
});

describe('deletePhoto', () => {
  it('removes the stored file', () => {
    mockFiles.add(storedUri);

    expect(deletePhoto(`photos/${id}.jpg`)).toBe(true);
    expect(mockFiles.size).toBe(0);
  });

  it('returns false when the file is already gone', () => {
    expect(deletePhoto(`photos/${id}.jpg`)).toBe(false);
  });

  it('leaves anything outside the photos folder alone', () => {
    const database = 'file:///data/app/files/SQLite/journal.db';
    mockFiles.add(database);

    expect(deletePhoto('SQLite/journal.db')).toBe(false);
    expect(deletePhoto('photos/../SQLite/journal.db')).toBe(false);
    expect(mockFiles).toEqual(new Set([database]));
  });

  it('returns false instead of throwing when the delete fails', () => {
    mockFiles.add(storedUri);
    mockUndeletable.add(storedUri);

    expect(deletePhoto(`photos/${id}.jpg`)).toBe(false);
    expect(mockFiles).toEqual(new Set([storedUri]));
  });
});
