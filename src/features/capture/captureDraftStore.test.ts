import { getDraftLocation, useCaptureDraftStore, type CaptureDraft } from './captureDraftStore';

const photo = { uri: 'file:///cache/photo.jpg', width: 3000, height: 4000 };
const takenAt = new Date('2026-11-27T12:30:00Z');
const coords = { lat: 25.033, lng: 121.5654 };

const store = () => useCaptureDraftStore.getState();

describe('capture draft store', () => {
  beforeEach(() => store().clearDraft());

  it('starts empty', () => {
    expect(store().draft).toBeNull();
  });

  it('starts a camera draft that is still locating the device', () => {
    const id = store().startCameraDraft(photo, takenAt);

    expect(store().draft).toEqual({
      id,
      source: 'camera',
      photo,
      capturedAt: takenAt,
      exifLocation: null,
      deviceLocation: { status: 'locating' },
      manualLocation: null,
      placeName: null,
    });
  });

  it('starts a gallery draft with the EXIF location and no device lookup', () => {
    const id = store().startGalleryDraft(photo, takenAt, coords);

    expect(store().draft).toEqual({
      id,
      source: 'gallery',
      photo,
      capturedAt: takenAt,
      exifLocation: coords,
      deviceLocation: null,
      manualLocation: null,
      placeName: null,
    });
  });

  it('records a found device location', () => {
    const id = store().startCameraDraft(photo, takenAt);

    store().setDeviceLocation(id, coords);

    expect(store().draft?.deviceLocation).toEqual({ status: 'found', coords });
  });

  it('records a failed lookup as unavailable', () => {
    const id = store().startCameraDraft(photo, takenAt);

    store().setDeviceLocation(id, null);

    expect(store().draft?.deviceLocation).toEqual({ status: 'unavailable' });
  });

  it('ignores a late location for a photo that was retaken', () => {
    const oldId = store().startCameraDraft(photo, takenAt);
    const newId = store().startCameraDraft({ ...photo, uri: 'file:///cache/retake.jpg' }, takenAt);

    store().setDeviceLocation(oldId, coords);

    expect(newId).not.toBe(oldId);
    expect(store().draft?.deviceLocation).toEqual({ status: 'locating' });
  });

  it('never puts a device location on a gallery draft', () => {
    const id = store().startGalleryDraft(photo, takenAt, null);

    store().setDeviceLocation(id, coords);

    expect(store().draft?.deviceLocation).toBeNull();
  });

  it('ignores a late location after the draft was cleared', () => {
    const id = store().startCameraDraft(photo, takenAt);
    store().clearDraft();

    store().setDeviceLocation(id, coords);

    expect(store().draft).toBeNull();
  });

  it('records a pin the user placed', () => {
    const id = store().startGalleryDraft(photo, takenAt, null);
    const pin = { lat: 25.04, lng: 121.56 };

    store().setManualLocation(id, pin);

    expect(store().draft?.manualLocation).toEqual(pin);
  });

  it('ignores a pin for a draft that was replaced', () => {
    const oldId = store().startCameraDraft(photo, takenAt);
    store().startCameraDraft({ ...photo, uri: 'file:///cache/retake.jpg' }, takenAt);

    store().setManualLocation(oldId, coords);

    expect(store().draft?.manualLocation).toBeNull();
  });
});

describe('target spot ("Add another visit")', () => {
  beforeEach(() => store().reset());

  it('survives a retake and new photos', () => {
    store().setTargetSpotId('spot-1');
    store().startCameraDraft(photo, takenAt);
    store().clearDraft();
    store().startGalleryDraft(photo, takenAt, null);

    expect(store().targetSpotId).toBe('spot-1');
  });

  it('is forgotten with the draft when the flow ends', () => {
    store().setTargetSpotId('spot-1');
    store().startCameraDraft(photo, takenAt);

    store().reset();

    expect(store().draft).toBeNull();
    expect(store().targetSpotId).toBeNull();
  });
});

describe('new spot placed before the photo', () => {
  const pin = { lat: 25.04, lng: 121.56 };
  beforeEach(() => store().reset());

  it('puts a placed pin and the store it is on in the draft, and keeps them on a retake', () => {
    store().placeNewSpot(pin, 'Ichiran');
    store().startCameraDraft(photo, takenAt);
    expect(store().draft).toMatchObject({ manualLocation: pin, placeName: 'Ichiran' });

    store().startGalleryDraft(photo, takenAt, coords);
    expect(store().draft).toMatchObject({ manualLocation: pin, placeName: 'Ichiran' });
  });

  it('uses an untouched pin only for a gallery photo without its own location', () => {
    store().chooseNewSpot();
    store().startNewSpotAt(pin);

    store().startGalleryDraft(photo, takenAt, null);
    expect(store().draft?.manualLocation).toEqual(pin);

    store().startGalleryDraft(photo, takenAt, coords);
    expect(store().draft?.manualLocation).toBeNull();

    store().startCameraDraft(photo, takenAt);
    expect(store().draft?.manualLocation).toBeNull();
  });

  it("doesn't move a pin the user placed back to the phone", () => {
    store().placeNewSpot(pin, null);
    store().startNewSpotAt(coords);
    store().chooseNewSpot();

    expect(store().newSpot).toEqual({ pin, placed: true, name: null });
  });

  it('moves along when the pin is adjusted after the photo', () => {
    store().placeNewSpot(coords, 'Ichiran');
    const id = store().startCameraDraft(photo, takenAt);

    store().setManualLocation(id, pin);

    expect(store().newSpot).toEqual({ pin, placed: true, name: null });
    expect(store().draft?.placeName).toBeNull();
  });

  it('is forgotten when an existing spot is picked', () => {
    store().placeNewSpot(pin, 'Ichiran');
    store().setTargetSpotId('spot-1');
    store().startGalleryDraft(photo, takenAt, null);

    expect(store().newSpot).toBeNull();
    expect(store().draft).toMatchObject({ manualLocation: null, placeName: null });
  });
});

describe('getDraftLocation', () => {
  const draft = (overrides: Partial<CaptureDraft>): CaptureDraft => ({
    id: 1,
    source: 'camera',
    photo,
    capturedAt: takenAt,
    exifLocation: null,
    deviceLocation: null,
    manualLocation: null,
    placeName: null,
    ...overrides,
  });

  it('uses the photo GPS for a gallery photo', () => {
    expect(getDraftLocation(draft({ source: 'gallery', exifLocation: coords }))).toEqual({
      status: 'found',
      location: { ...coords, source: 'exif' },
    });
  });

  it('uses the device location for a camera photo once found', () => {
    expect(getDraftLocation(draft({ deviceLocation: { status: 'locating' } }))).toEqual({
      status: 'locating',
    });
    expect(getDraftLocation(draft({ deviceLocation: { status: 'found', coords } }))).toEqual({
      status: 'found',
      location: { ...coords, source: 'device' },
    });
  });

  it('prefers a pin the user placed over the photo and device locations', () => {
    const pin = { lat: 25.04, lng: 121.56 };
    expect(
      getDraftLocation(
        draft({
          exifLocation: coords,
          deviceLocation: { status: 'locating' },
          manualLocation: pin,
        }),
      ),
    ).toEqual({ status: 'found', location: { ...pin, source: 'manual' } });
  });

  it('is unavailable when nothing usable is known', () => {
    expect(getDraftLocation(draft({ deviceLocation: { status: 'unavailable' } }))).toEqual({
      status: 'unavailable',
    });
    expect(
      getDraftLocation(draft({ source: 'gallery', exifLocation: { lat: 0, lng: 0 } })),
    ).toEqual({ status: 'unavailable' });
  });

  it('falls back to the target spot once the device lookup is over', () => {
    const spot = { lat: 25.04, lng: 121.56 };
    expect(getDraftLocation(draft({ deviceLocation: { status: 'locating' } }), spot)).toEqual({
      status: 'locating',
    });
    expect(getDraftLocation(draft({ deviceLocation: { status: 'unavailable' } }), spot)).toEqual({
      status: 'found',
      location: { ...spot, source: 'spot' },
    });
    expect(getDraftLocation(draft({ deviceLocation: { status: 'found', coords } }), spot)).toEqual({
      status: 'found',
      location: { ...coords, source: 'device' },
    });
  });
});
