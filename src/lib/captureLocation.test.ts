import { resolveCaptureLocation } from './captureLocation';

const exif = { lat: 25.0339, lng: 121.5645 };
const device = { lat: 25.04, lng: 121.56 };
const manual = { lat: 25.05, lng: 121.55 };
const spot = { lat: 25.06, lng: 121.54 };

describe('resolveCaptureLocation', () => {
  it('prefers a manual pin over everything', () => {
    expect(resolveCaptureLocation(exif, device, manual)).toEqual({ ...manual, source: 'manual' });
  });

  it('prefers photo EXIF GPS over the device location', () => {
    expect(resolveCaptureLocation(exif, device, null)).toEqual({ ...exif, source: 'exif' });
  });

  it('falls back to the device location', () => {
    expect(resolveCaptureLocation(null, device, undefined)).toEqual({
      ...device,
      source: 'device',
    });
  });

  it("uses the spot's location only when nothing else is known", () => {
    expect(resolveCaptureLocation(null, device, null, spot)?.source).toBe('device');
    expect(resolveCaptureLocation(exif, null, null, spot)?.source).toBe('exif');
    expect(resolveCaptureLocation(null, null, null, spot)).toEqual({ ...spot, source: 'spot' });
  });

  it('starts where the phone is now when even the spot is unknown', () => {
    const here = { lat: 25.07, lng: 121.53 };
    expect(resolveCaptureLocation(null, null, null, spot, here)?.source).toBe('spot');
    expect(resolveCaptureLocation(null, null, null, null, here)).toEqual({
      ...here,
      source: 'here',
    });
  });

  it('returns null when nothing is available, so the UI asks for a pin', () => {
    expect(resolveCaptureLocation(null, null, null)).toBeNull();
    expect(resolveCaptureLocation(undefined, undefined, undefined)).toBeNull();
  });

  it('skips EXIF with no GPS fix (0, 0)', () => {
    expect(resolveCaptureLocation({ lat: 0, lng: 0 }, device, null)?.source).toBe('device');
  });

  it('skips out-of-range or non-numeric values', () => {
    expect(resolveCaptureLocation({ lat: 123, lng: 0 }, device, null)?.source).toBe('device');
    expect(resolveCaptureLocation(exif, device, { lat: Number.NaN, lng: 1 })?.source).toBe('exif');
  });

  it('keeps a real location on the equator or prime meridian', () => {
    expect(resolveCaptureLocation({ lat: 0, lng: 32.5 }, null, null)).toEqual({
      lat: 0,
      lng: 32.5,
      source: 'exif',
    });
  });

  it('returns only coordinates and source, not extra fields', () => {
    const withAccuracy = { ...device, accuracy: 12 };
    expect(resolveCaptureLocation(null, withAccuracy, null)).toEqual({
      ...device,
      source: 'device',
    });
  });
});
