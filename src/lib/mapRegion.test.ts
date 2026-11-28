import { fromLatLng, regionAround, STREET_DELTA, toLatLng } from './mapRegion';

const taipei = { lat: 25.033964, lng: 121.564468 };

describe('map region helpers', () => {
  it('converts between app coordinates and map coordinates', () => {
    const latLng = toLatLng(taipei);

    expect(latLng).toEqual({ latitude: taipei.lat, longitude: taipei.lng });
    expect(fromLatLng(latLng)).toEqual(taipei);
  });

  it('centres a street-level region on a point by default', () => {
    expect(regionAround(taipei)).toEqual({
      latitude: taipei.lat,
      longitude: taipei.lng,
      latitudeDelta: STREET_DELTA,
      longitudeDelta: STREET_DELTA,
    });
    expect(regionAround(taipei, 1).latitudeDelta).toBe(1);
  });
});
