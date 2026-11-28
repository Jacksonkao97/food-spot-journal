import {
  boundingBox,
  distanceM,
  EARTH_RADIUS_M,
  findNearbySpots,
  formatDistance,
  isInBoundingBox,
  isValidCoordinates,
  NEARBY_RADIUS_M,
  type Coordinates,
} from './geo';

/** Metres per degree of latitude (and of longitude at the equator). */
const M_PER_DEGREE = (Math.PI / 180) * EARTH_RADIUS_M;

/** A point `metres` north of `origin`. */
const north = (origin: Coordinates, metres: number): Coordinates => ({
  lat: origin.lat + metres / M_PER_DEGREE,
  lng: origin.lng,
});

const taipei101: Coordinates = { lat: 25.033964, lng: 121.564468 };

describe('isValidCoordinates', () => {
  it.each([[{ lat: 0, lng: 0 }], [{ lat: 90, lng: 180 }], [{ lat: -90, lng: -180 }], [taipei101]])(
    'accepts %p',
    (coords) => {
      expect(isValidCoordinates(coords)).toBe(true);
    },
  );

  it.each([
    [{ lat: 90.1, lng: 0 }],
    [{ lat: 0, lng: -180.1 }],
    [{ lat: Number.NaN, lng: 0 }],
    [{ lat: 0, lng: Number.POSITIVE_INFINITY }],
  ])('rejects %p', (coords) => {
    expect(isValidCoordinates(coords)).toBe(false);
  });
});

describe('distanceM', () => {
  it('is zero for the same point', () => {
    expect(distanceM(taipei101, taipei101)).toBe(0);
  });

  it('measures one degree of latitude', () => {
    expect(distanceM({ lat: 10, lng: 20 }, { lat: 11, lng: 20 })).toBeCloseTo(M_PER_DEGREE, 3);
  });

  it('measures short distances to the centimetre', () => {
    expect(distanceM(taipei101, north(taipei101, 50))).toBeCloseTo(50, 2);
  });

  it('matches a known long-haul distance (Nashville BNA to Los Angeles LAX)', () => {
    // Classic haversine reference: 2887.26 km at R = 6372.8 km, scaled to our radius.
    const expected = 2_887_260 * (EARTH_RADIUS_M / 6_372_800);
    const bna = { lat: 36.12, lng: -86.67 };
    const lax = { lat: 33.94, lng: -118.4 };
    expect(Math.abs(distanceM(bna, lax) - expected)).toBeLessThan(10);
  });

  it('is symmetric', () => {
    const other = { lat: 24.1477, lng: 120.6736 };
    expect(distanceM(taipei101, other)).toBe(distanceM(other, taipei101));
  });

  it('takes the short way across the antimeridian', () => {
    const d = distanceM({ lat: 0, lng: 179.9995 }, { lat: 0, lng: -179.9995 });
    expect(d).toBeCloseTo(0.001 * M_PER_DEGREE, 3);
  });

  it('handles antipodal points', () => {
    expect(distanceM({ lat: 0, lng: 0 }, { lat: 0, lng: 180 })).toBeCloseTo(
      Math.PI * EARTH_RADIUS_M,
      3,
    );
  });
});

describe('findNearbySpots', () => {
  const spot = (id: string, metresNorth: number) => ({ id, ...north(taipei101, metresNorth) });

  it('defaults to a 50 m radius', () => {
    expect(NEARBY_RADIUS_M).toBe(50);
    const result = findNearbySpots(taipei101, [spot('in', 49), spot('out', 51)]);
    expect(result.map((s) => s.id)).toEqual(['in']);
  });

  it('includes a spot exactly on the radius', () => {
    const edge = spot('edge', 0);
    const far = spot('far', 30);
    expect(findNearbySpots(taipei101, [edge, far], distanceM(taipei101, far))).toHaveLength(2);
  });

  it('sorts nearest first and attaches the distance', () => {
    const result = findNearbySpots(taipei101, [spot('far', 40), spot('near', 5), spot('mid', 20)]);

    expect(result.map((s) => s.id)).toEqual(['near', 'mid', 'far']);
    expect(result[0]?.distanceM).toBeCloseTo(5, 2);
  });

  it('keeps the caller’s spot fields', () => {
    const [match] = findNearbySpots(taipei101, [{ ...spot('a', 1), name: 'Ramen Spot' }]);
    expect(match).toMatchObject({ id: 'a', name: 'Ramen Spot' });
  });

  it('accepts a custom radius', () => {
    const spots = [spot('a', 80), spot('b', 150)];
    expect(findNearbySpots(taipei101, spots, 100).map((s) => s.id)).toEqual(['a']);
  });

  it('returns an empty list when nothing is close', () => {
    expect(findNearbySpots(taipei101, [])).toEqual([]);
    expect(findNearbySpots(taipei101, [spot('far', 5000)])).toEqual([]);
  });
});

describe('boundingBox', () => {
  /** Points on a circle of `radiusM` around `center`, every 15°. */
  function ring(center: Coordinates, radiusM: number): Coordinates[] {
    const angular = radiusM / EARTH_RADIUS_M;
    const lat1 = (center.lat * Math.PI) / 180;
    const lng1 = (center.lng * Math.PI) / 180;
    return Array.from({ length: 24 }, (_, i) => {
      const bearing = (i * 15 * Math.PI) / 180;
      const lat2 = Math.asin(
        Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(bearing),
      );
      const lng2 =
        lng1 +
        Math.atan2(
          Math.sin(bearing) * Math.sin(angular) * Math.cos(lat1),
          Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
        );
      const lng = (((lng2 * 180) / Math.PI + 540) % 360) - 180;
      return { lat: (lat2 * 180) / Math.PI, lng };
    });
  }

  it.each([
    ['Taipei', taipei101, 50],
    ['the equator', { lat: 0, lng: 0 }, 1000],
    ['the far north', { lat: 78.22, lng: 15.65 }, 5000],
    ['the far south', { lat: -77.85, lng: 166.67 }, 5000],
  ])('contains every point within the radius around %s', (_label, center, radiusM) => {
    const box = boundingBox(center, radiusM);
    for (const point of ring(center, radiusM * 0.999)) {
      expect(isInBoundingBox(point, box)).toBe(true);
    }
  });

  it('is tight: a point just outside the box in latitude is excluded', () => {
    const box = boundingBox(taipei101, 50);
    expect(isInBoundingBox(north(taipei101, 51), box)).toBe(false);
    expect(isInBoundingBox(north(taipei101, -51), box)).toBe(false);
  });

  it('excludes a point east or west of the box', () => {
    const box = boundingBox(taipei101, 50);
    expect(isInBoundingBox({ lat: taipei101.lat, lng: taipei101.lng + 0.01 }, box)).toBe(false);
    expect(isInBoundingBox({ lat: taipei101.lat, lng: taipei101.lng - 0.01 }, box)).toBe(false);
  });

  it('wraps across the antimeridian, with minLng > maxLng', () => {
    const center = { lat: 0, lng: 179.9999 };
    const box = boundingBox(center, 50);

    expect(box.minLng).toBeGreaterThan(box.maxLng);
    expect(isInBoundingBox({ lat: 0, lng: -179.9999 }, box)).toBe(true);
    expect(isInBoundingBox({ lat: 0, lng: 179.9 }, box)).toBe(false);
    expect(isInBoundingBox({ lat: 0, lng: -179.9 }, box)).toBe(false);
  });

  it('wraps across the antimeridian from the west side too', () => {
    const box = boundingBox({ lat: 0, lng: -179.9999 }, 50);
    expect(box.minLng).toBeGreaterThan(box.maxLng);
    expect(isInBoundingBox({ lat: 0, lng: 179.9999 }, box)).toBe(true);
  });

  it('covers every longitude when the radius reaches a pole', () => {
    const box = boundingBox({ lat: 89.9999, lng: 10 }, 50);
    expect(box).toMatchObject({ maxLat: 90, minLng: -180, maxLng: 180 });
    expect(isInBoundingBox({ lat: 89.99995, lng: -170 }, box)).toBe(true);
  });

  it('clamps latitude at the south pole', () => {
    const box = boundingBox({ lat: -89.9999, lng: 10 }, 50);
    expect(box.minLat).toBe(-90);
  });
});

describe('formatDistance', () => {
  it('shows whole metres under a kilometre', () => {
    expect(formatDistance(0)).toBe('0 m');
    expect(formatDistance(12.4)).toBe('12 m');
    expect(formatDistance(999.4)).toBe('999 m');
  });

  it('shows kilometres with one decimal from 1 km', () => {
    expect(formatDistance(999.6)).toBe('1.0 km');
    expect(formatDistance(1450)).toBe('1.4 km');
  });
});
