import { launchImageLibraryAsync, type ImagePickerResult } from 'expo-image-picker';
import { PermissionsAndroid, Platform } from 'react-native';

import { pickGalleryPhoto } from './galleryPhoto';

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

const mockedLaunch = jest.mocked(launchImageLibraryAsync);
const originalOS = Platform.OS;
const originalVersion = Platform.Version;

function setPlatform(os: typeof Platform.OS, version: number | string) {
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
  Object.defineProperty(Platform, 'Version', { value: version, configurable: true });
}

let request: jest.SpyInstance;

beforeEach(() => {
  request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
  mockedLaunch.mockResolvedValue({ canceled: true, assets: null });
});

afterEach(() => {
  setPlatform(originalOS, originalVersion);
  jest.restoreAllMocks();
});

describe('pickGalleryPhoto', () => {
  it.each([
    ['android', 36],
    ['ios', '18.0'],
  ] as const)(
    'opens the system picker on %s without asking for permission',
    async (os, version) => {
      setPlatform(os, version);

      await pickGalleryPhoto();

      expect(request).not.toHaveBeenCalled();
      expect(mockedLaunch).toHaveBeenCalledWith({ mediaTypes: ['images'], exif: true, quality: 1 });
    },
  );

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
    });
  });
});
