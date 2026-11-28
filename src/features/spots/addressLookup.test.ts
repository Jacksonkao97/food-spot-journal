import { reverseGeocodeAsync, type LocationGeocodedAddress } from 'expo-location';

import { lookupAddress } from './addressLookup';

jest.mock('expo-location', () => ({ reverseGeocodeAsync: jest.fn() }));

const mockedReverseGeocode = jest.mocked(reverseGeocodeAsync);
const taipei = { lat: 25.033964, lng: 121.564468 };

const result = (fields: Partial<LocationGeocodedAddress>) => fields as LocationGeocodedAddress;

describe('lookupAddress', () => {
  it('formats the first result for the location', async () => {
    mockedReverseGeocode.mockResolvedValue([
      result({ streetNumber: '7', street: 'Xinyi Road', city: 'Taipei' }),
      result({ street: 'Somewhere else' }),
    ]);

    await expect(lookupAddress(taipei)).resolves.toBe('7 Xinyi Road, Taipei');
    expect(mockedReverseGeocode).toHaveBeenCalledWith({
      latitude: taipei.lat,
      longitude: taipei.lng,
    });
  });

  it('returns null when nothing is found', async () => {
    mockedReverseGeocode.mockResolvedValue([]);

    await expect(lookupAddress(taipei)).resolves.toBeNull();
  });

  it('returns null instead of throwing when the lookup fails', async () => {
    mockedReverseGeocode.mockRejectedValue(new Error('Geocoder is not running'));

    await expect(lookupAddress(taipei)).resolves.toBeNull();
  });
});
