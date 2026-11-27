import { useCaptureDraftStore } from './captureDraftStore';

const photo = { uri: 'file:///cache/photo.jpg', width: 3000, height: 4000 };
const takenAt = new Date('2026-11-27T12:30:00Z');
const coords = { lat: 25.033, lng: 121.5654 };

const store = () => useCaptureDraftStore.getState();

describe('capture draft store', () => {
  beforeEach(() => store().clearDraft());

  it('starts empty', () => {
    expect(store().draft).toBeNull();
  });

  it('starts a draft that is still locating the device', () => {
    const id = store().startDraft(photo, takenAt);

    expect(store().draft).toEqual({
      id,
      photo,
      capturedAt: takenAt,
      deviceLocation: { status: 'locating' },
    });
  });

  it('records a found device location', () => {
    const id = store().startDraft(photo, takenAt);

    store().setDeviceLocation(id, coords);

    expect(store().draft?.deviceLocation).toEqual({ status: 'found', coords });
  });

  it('records a failed lookup as unavailable', () => {
    const id = store().startDraft(photo, takenAt);

    store().setDeviceLocation(id, null);

    expect(store().draft?.deviceLocation).toEqual({ status: 'unavailable' });
  });

  it('ignores a late location for a photo that was retaken', () => {
    const oldId = store().startDraft(photo, takenAt);
    const newId = store().startDraft({ ...photo, uri: 'file:///cache/retake.jpg' }, takenAt);

    store().setDeviceLocation(oldId, coords);

    expect(newId).not.toBe(oldId);
    expect(store().draft?.deviceLocation).toEqual({ status: 'locating' });
  });

  it('ignores a late location after the draft was cleared', () => {
    const id = store().startDraft(photo, takenAt);
    store().clearDraft();

    store().setDeviceLocation(id, coords);

    expect(store().draft).toBeNull();
  });
});
