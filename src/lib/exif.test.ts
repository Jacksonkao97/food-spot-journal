import { parseExifDate, readExifDate, readExifLocation } from './exif';

describe('readExifLocation', () => {
  it('reads Android signed decimal degrees', () => {
    expect(
      readExifLocation({
        GPSLatitude: -33.856784,
        GPSLatitudeRef: 'S',
        GPSLongitude: 151.215297,
        GPSLongitudeRef: 'E',
      }),
    ).toEqual({ lat: -33.856784, lng: 151.215297 });
  });

  it('applies iOS hemisphere refs to positive degrees', () => {
    expect(
      readExifLocation({
        GPSLatitude: 40.689247,
        GPSLatitudeRef: 'N',
        GPSLongitude: 74.044502,
        GPSLongitudeRef: 'W',
      }),
    ).toEqual({ lat: 40.689247, lng: -74.044502 });
    expect(
      readExifLocation({
        GPSLatitude: 33.856784,
        GPSLatitudeRef: 's',
        GPSLongitude: 151.215297,
        GPSLongitudeRef: 'E',
      }),
    ).toEqual({ lat: -33.856784, lng: 151.215297 });
  });

  it('keeps the sign when there is no ref', () => {
    expect(
      readExifLocation({ GPSLatitude: -12.5, GPSLongitude: -77, GPSLatitudeRef: ' ' }),
    ).toEqual({ lat: -12.5, lng: -77 });
  });

  it('accepts numbers sent as decimal strings', () => {
    expect(readExifLocation({ GPSLatitude: '25.0339', GPSLongitude: '121.5645' })).toEqual({
      lat: 25.0339,
      lng: 121.5645,
    });
  });

  it('returns null without a full GPS position', () => {
    expect(readExifLocation(null)).toBeNull();
    expect(readExifLocation(undefined)).toBeNull();
    expect(readExifLocation({})).toBeNull();
    expect(readExifLocation({ GPSLatitude: 25.0339 })).toBeNull();
  });

  it('ignores values it cannot read as degrees', () => {
    // Android leaves the raw rational string when it can't compute decimal degrees.
    expect(readExifLocation({ GPSLatitude: '25/1,2/1,0/1', GPSLongitude: 121.5 })).toBeNull();
    expect(readExifLocation({ GPSLatitude: '', GPSLongitude: 121.5 })).toBeNull();
    expect(readExifLocation({ GPSLatitude: Number.NaN, GPSLongitude: 121.5 })).toBeNull();
    expect(readExifLocation({ GPSLatitude: [25, 2, 0], GPSLongitude: 121.5 })).toBeNull();
  });
});

describe('parseExifDate', () => {
  it('reads an EXIF date as local time', () => {
    const date = parseExifDate('2026:11:20 19:42:10');

    expect(date).toEqual(new Date(2026, 10, 20, 19, 42, 10));
  });

  it('uses the UTC offset when there is one', () => {
    expect(parseExifDate('2026:11:20 19:42:10', '+08:00')).toEqual(
      new Date('2026-11-20T11:42:10Z'),
    );
    expect(parseExifDate('2026:11:20 19:42:10', '-05:30')).toEqual(
      new Date('2026-11-21T01:12:10Z'),
    );
  });

  it('falls back to local time when the offset is malformed', () => {
    expect(parseExifDate('2026:11:20 19:42:10', 'Z')).toEqual(new Date(2026, 10, 20, 19, 42, 10));
  });

  it('rejects blank, malformed and impossible dates', () => {
    expect(parseExifDate(undefined)).toBeNull();
    expect(parseExifDate(20261120)).toBeNull();
    expect(parseExifDate('    :  :     :  :  ')).toBeNull();
    expect(parseExifDate('2026-11-20')).toBeNull();
    expect(parseExifDate('0000:00:00 00:00:00')).toBeNull();
    expect(parseExifDate('2026:02:31 12:00:00')).toBeNull();
    expect(parseExifDate('2026:13:01 12:00:00')).toBeNull();
    expect(parseExifDate('2026:11:20 24:00:00')).toBeNull();
    expect(parseExifDate('2026:11:20 12:60:00')).toBeNull();
    expect(parseExifDate('2026:11:20 12:00:60')).toBeNull();
  });
});

describe('readExifDate', () => {
  it('prefers the shutter time over digitised and modified times', () => {
    expect(
      readExifDate({
        DateTimeOriginal: '2026:11:20 19:42:10',
        OffsetTimeOriginal: '+00:00',
        DateTimeDigitized: '2026:11:21 08:00:00',
        DateTime: '2026:11:25 08:00:00',
      }),
    ).toEqual(new Date('2026-11-20T19:42:10Z'));
  });

  it('falls back to the digitised time, then the modified time', () => {
    expect(
      readExifDate({ DateTimeOriginal: 'garbage', DateTimeDigitized: '2026:11:21 08:00:00' }),
    ).toEqual(new Date(2026, 10, 21, 8, 0, 0));
    expect(readExifDate({ DateTime: '2026:11:25 08:00:00', OffsetTime: '+01:00' })).toEqual(
      new Date('2026-11-25T07:00:00Z'),
    );
  });

  it('returns null when the photo has no date', () => {
    expect(readExifDate(null)).toBeNull();
    expect(readExifDate(undefined)).toBeNull();
    expect(readExifDate({ Make: 'Google' })).toBeNull();
  });
});
