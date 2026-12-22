import { File } from 'expo-file-system';
import { launchImageLibraryAsync, type ImagePickerResult } from 'expo-image-picker';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Image, PermissionsAndroid, Platform } from 'react-native';

import { pickGalleryPhoto, requestGalleryAccess } from './galleryPhoto';

const mockPickFileAsync = jest.fn();
const mockCopy = jest.fn();
const mockBytes = jest.fn();

jest.mock('expo-crypto', () => ({ randomUUID: () => 'new-id' }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-file-system', () => {
  class MockFile {
    uri: string;
    constructor(...parts: string[]) {
      this.uri = parts.join('/');
    }
    static pickFileAsync = (...args: unknown[]) => mockPickFileAsync(...args);
    copy = (to: MockFile) => mockCopy(this.uri, to.uri);
    bytes = () => mockBytes(this.uri);
  }
  return { File: MockFile, Paths: { cache: 'file:///cache' } };
});

const mockedLaunch = jest.mocked(launchImageLibraryAsync);
const originalOS = Platform.OS;
const originalVersion = Platform.Version;

function setPlatform(os: typeof Platform.OS, version: number | string) {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  Object.defineProperty(Platform, 'Version', { value: version, configurable: true });
}

let check: jest.SpyInstance;
let request: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  check = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
  request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
  mockedLaunch.mockResolvedValue({ canceled: true, assets: null });
});

afterEach(() => {
  setPlatform(originalOS, originalVersion);
  jest.restoreAllMocks();
});

describe('requestGalleryAccess', () => {
  it('needs nothing on iOS or before Android 10', async () => {
    setPlatform('ios', '18.0');
    await expect(requestGalleryAccess()).resolves.toEqual({ granted: true });

    setPlatform('android', 28);
    await expect(requestGalleryAccess()).resolves.toEqual({ granted: true });

    expect(check).not.toHaveBeenCalled();
  });

  it('skips the prompt when already allowed', async () => {
    setPlatform('android', 36);
    check.mockResolvedValue(true);

    await expect(requestGalleryAccess()).resolves.toEqual({ granted: true });

    expect(check).toHaveBeenCalledWith('android.permission.ACCESS_MEDIA_LOCATION');
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    ['granted', { granted: true }],
    ['denied', { granted: false, canAskAgain: true }],
    ['never_ask_again', { granted: false, canAskAgain: false }],
  ])('asks on Android 10+ and reports "%s"', async (answer, access) => {
    setPlatform('android', 29);
    request.mockResolvedValue(answer);

    await expect(requestGalleryAccess()).resolves.toEqual(access);

    expect(request).toHaveBeenCalledWith('android.permission.ACCESS_MEDIA_LOCATION');
  });
});

describe('pickGalleryPhoto on Android', () => {
  const ramen = readFileSync(join(__dirname, '../../../.maestro/media/ramen.jpg'));

  // The types only know the overload that takes callbacks.
  let getSize: jest.SpyInstance;

  beforeEach(() => {
    setPlatform('android', 36);
    getSize = jest.spyOn(Image, 'getSize');
    mockPickFileAsync.mockResolvedValue({
      canceled: false,
      result: new File('content://media.documents/document/image%3A1'),
    });
    mockBytes.mockResolvedValue(new Uint8Array(ramen));
    getSize.mockResolvedValue({ width: 1200, height: 900 });
  });

  it('copies the photo from the file chooser and reads its GPS and date', async () => {
    const picked = await pickGalleryPhoto();

    expect(mockedLaunch).not.toHaveBeenCalled();
    expect(mockPickFileAsync).toHaveBeenCalledWith({ mimeTypes: ['image/*'] });
    expect(mockCopy).toHaveBeenCalledWith(
      'content://media.documents/document/image%3A1',
      'file:///cache/gallery-new-id',
    );
    expect(mockBytes).toHaveBeenCalledWith('file:///cache/gallery-new-id');
    expect(picked).toEqual({
      photo: { uri: 'file:///cache/gallery-new-id', width: 1200, height: 900 },
      takenAt: expect.any(Date),
      location: { lat: expect.closeTo(35.66, 1), lng: expect.closeTo(139.7, 1) },
    });
  });

  it('takes a photo without EXIF', async () => {
    mockBytes.mockResolvedValue(new Uint8Array([0xff, 0xd8]));

    await expect(pickGalleryPhoto()).resolves.toMatchObject({ takenAt: null, location: null });
  });

  it('returns null when cancelled', async () => {
    mockPickFileAsync.mockResolvedValue({ canceled: true, result: null });

    await expect(pickGalleryPhoto()).resolves.toBeNull();
    expect(mockCopy).not.toHaveBeenCalled();
  });

  it('fails when the file is not a photo it can open', async () => {
    getSize.mockRejectedValue(new Error('unknown format'));

    await expect(pickGalleryPhoto()).rejects.toThrow('unknown format');
  });
});

describe('pickGalleryPhoto on iOS', () => {
  beforeEach(() => setPlatform('ios', '18.0'));

  it('uses the photo picker and reads its EXIF', async () => {
    mockedLaunch.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'file:///cache/ImagePicker/a.jpg',
          width: 4080,
          height: 3072,
          exif: {
            GPSLatitude: 33.856784,
            GPSLatitudeRef: 'S',
            GPSLongitude: 151.215297,
            GPSLongitudeRef: 'E',
            DateTimeOriginal: '2026:11:20 19:42:10',
          },
        },
      ],
    } as ImagePickerResult);

    await expect(pickGalleryPhoto()).resolves.toEqual({
      photo: { uri: 'file:///cache/ImagePicker/a.jpg', width: 4080, height: 3072 },
      takenAt: new Date(2026, 10, 20, 19, 42, 10),
      location: { lat: -33.856784, lng: 151.215297 },
    });
    expect(mockedLaunch).toHaveBeenCalledWith({ mediaTypes: ['images'], exif: true, quality: 1 });
    expect(mockPickFileAsync).not.toHaveBeenCalled();
  });

  it('returns null when cancelled or nothing comes back', async () => {
    await expect(pickGalleryPhoto()).resolves.toBeNull();

    mockedLaunch.mockResolvedValue({ canceled: false, assets: [] } as ImagePickerResult);
    await expect(pickGalleryPhoto()).resolves.toBeNull();
  });
});
