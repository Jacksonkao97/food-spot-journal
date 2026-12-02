import { launchImageLibraryAsync, type ImagePickerResult } from 'expo-image-picker';
import { PermissionsAndroid, Platform } from 'react-native';

import { ensureMediaLocationAccess, pickGalleryPhoto } from './galleryPhoto';

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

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
  check = jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false);
  request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
  mockedLaunch.mockResolvedValue({ canceled: true, assets: null });
});

afterEach(() => {
  setPlatform(originalOS, originalVersion);
  jest.restoreAllMocks();
});

describe('ensureMediaLocationAccess', () => {
  it('needs nothing on iOS or before Android 10', async () => {
    setPlatform('ios', '18.0');
    await expect(ensureMediaLocationAccess()).resolves.toBe(true);

    setPlatform('android', 28);
    await expect(ensureMediaLocationAccess()).resolves.toBe(true);

    expect(check).not.toHaveBeenCalled();
  });

  it('skips the request when already granted', async () => {
    setPlatform('android', 36);
    check.mockResolvedValue(true);

    await expect(ensureMediaLocationAccess()).resolves.toBe(true);

    expect(check).toHaveBeenCalledWith('android.permission.ACCESS_MEDIA_LOCATION');
    expect(request).not.toHaveBeenCalled();
  });

  it('asks on Android 10+ and reports the answer', async () => {
    setPlatform('android', 29);

    await expect(ensureMediaLocationAccess()).resolves.toBe(true);
    expect(request).toHaveBeenCalledWith('android.permission.ACCESS_MEDIA_LOCATION');

    request.mockResolvedValue('never_ask_again');
    await expect(ensureMediaLocationAccess()).resolves.toBe(false);
  });

  it('never throws', async () => {
    setPlatform('android', 36);
    check.mockRejectedValue(new Error('no activity'));

    await expect(ensureMediaLocationAccess()).resolves.toBe(false);
  });
});

describe('pickGalleryPhoto', () => {
  it('uses the legacy picker on Android, since the Photo Picker strips GPS', async () => {
    setPlatform('android', 36);
    check.mockResolvedValue(true);

    await pickGalleryPhoto();

    expect(mockedLaunch).toHaveBeenCalledWith({
      mediaTypes: ['images'],
      exif: true,
      quality: 1,
      legacy: true,
    });
  });

  it('uses the system picker on iOS', async () => {
    setPlatform('ios', '18.0');

    await pickGalleryPhoto();

    expect(mockedLaunch).toHaveBeenCalledWith(expect.objectContaining({ legacy: false }));
  });

  it('returns null when cancelled or nothing comes back', async () => {
    await expect(pickGalleryPhoto()).resolves.toBeNull();

    mockedLaunch.mockResolvedValue({ canceled: false, assets: [] } as ImagePickerResult);
    await expect(pickGalleryPhoto()).resolves.toBeNull();
  });

  it('reads Android-shaped EXIF', async () => {
    setPlatform('android', 36);
    mockedLaunch.mockResolvedValue({
      canceled: false,
      assets: [
        {
          uri: 'file:///cache/ImagePicker/a.jpg',
          width: 4080,
          height: 3072,
          exif: {
            GPSLatitude: -33.856784,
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
      locationAccess: true,
    });
  });

  it('says when Android refused access to photo locations', async () => {
    setPlatform('android', 36);
    check.mockResolvedValue(false);
    request.mockResolvedValue('never_ask_again');
    mockedLaunch.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///cache/ImagePicker/b.jpg', width: 100, height: 100 }],
    } as ImagePickerResult);

    await expect(pickGalleryPhoto()).resolves.toMatchObject({
      location: null,
      locationAccess: false,
    });
  });
});
