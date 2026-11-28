import {
  fromLatLng,
  MAX_ZOOM,
  regionAround,
  regionAtZoom,
  regionForPoints,
  regionToBBox,
  regionToZoom,
  STREET_DELTA,
  toLatLng,
  WORLD_REGION,
} from './mapRegion';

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

describe('regionToZoom', () => {
  const withSpan = (longitudeDelta: number) => ({ ...regionAround(taipei), longitudeDelta });

  it('counts how many times the world span was halved', () => {
    expect(regionToZoom(withSpan(360))).toBe(0);
    expect(regionToZoom(withSpan(45))).toBe(3);
    expect(regionToZoom(withSpan(STREET_DELTA))).toBe(16);
  });

  it('rounds to the nearest whole level', () => {
    expect(regionToZoom(withSpan(50))).toBe(3);
    expect(regionToZoom(withSpan(30))).toBe(4);
  });

  it('stays between 0 and MAX_ZOOM', () => {
    expect(regionToZoom(WORLD_REGION)).toBe(2);
    expect(regionToZoom(withSpan(720))).toBe(0);
    expect(regionToZoom(withSpan(0.000001))).toBe(MAX_ZOOM);
    expect(regionToZoom(withSpan(0))).toBe(MAX_ZOOM);
    expect(regionToZoom(withSpan(Number.NaN))).toBe(MAX_ZOOM);
  });
});

describe('regionToBBox', () => {
  it('returns west, south, east and north edges', () => {
    expect(
      regionToBBox({ latitude: 10, longitude: 20, latitudeDelta: 4, longitudeDelta: 6 }),
    ).toEqual([17, 8, 23, 12]);
  });

  it('keeps latitudes on the globe but lets longitudes run past the antimeridian', () => {
    expect(
      regionToBBox({ latitude: 80, longitude: 179, latitudeDelta: 40, longitudeDelta: 4 }),
    ).toEqual([177, 60, 181, 90]);
    expect(
      regionToBBox({ latitude: -80, longitude: 0, latitudeDelta: 40, longitudeDelta: 4 }),
    ).toEqual([-2, -90, 2, -60]);
  });
});

describe('regionAtZoom', () => {
  it('spans the zoom level across and narrows latitude away from the equator', () => {
    const equator = regionAtZoom({ lat: 0, lng: 10 }, 3);
    expect(equator).toEqual({ latitude: 0, longitude: 10, latitudeDelta: 45, longitudeDelta: 45 });

    const north = regionAtZoom({ lat: 60, lng: 10 }, 3);
    expect(north.longitudeDelta).toBe(45);
    expect(north.latitudeDelta).toBeCloseTo(22.5);
  });

  it('round-trips with regionToZoom', () => {
    expect(regionToZoom(regionAtZoom(taipei, 12))).toBe(12);
  });
});

describe('regionForPoints', () => {
  it('returns null without points', () => {
    expect(regionForPoints([])).toBeNull();
  });

  it('shows a single point at street level', () => {
    expect(regionForPoints([taipei])).toEqual(regionAround(taipei));
  });

  it('centres on the points with padding around them', () => {
    const region = regionForPoints([
      { lat: 25, lng: 121 },
      { lat: 25.2, lng: 121.6 },
      { lat: 25.1, lng: 121.3 },
    ]);

    expect(region?.latitude).toBeCloseTo(25.1);
    expect(region?.longitude).toBeCloseTo(121.3);
    expect(region?.latitudeDelta).toBeCloseTo(0.3);
    expect(region?.longitudeDelta).toBeCloseTo(0.9);
  });

  it('never asks for more than the whole globe', () => {
    const region = regionForPoints([
      { lat: -80, lng: -170 },
      { lat: 80, lng: 170 },
    ]);

    expect(region).toMatchObject({ latitudeDelta: 180, longitudeDelta: 360 });
  });
});
