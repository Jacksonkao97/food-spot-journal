import { create } from 'zustand';

import { resolveCaptureLocation, type CaptureLocation } from '@/lib/captureLocation';
import type { Coordinates } from '@/lib/geo';

export type CapturedPhoto = {
  /** Temporary file URI from the camera or picker. `storePhoto` copies it into app storage on save. */
  uri: string;
  width: number;
  height: number;
};

/** Where the draft's photo came from. */
export type CaptureSource = 'camera' | 'gallery';

/**
 * The phone's location at capture time. It is looked up while the user reviews
 * the photo, so the review screen can show `locating` for a moment.
 */
export type DeviceLocationState =
  { status: 'locating' } | { status: 'found'; coords: Coordinates } | { status: 'unavailable' };

/** An entry in progress: everything the capture flow knows before the details form. */
export type CaptureDraft = {
  /** Changes with every photo, so a slow location lookup can't land on a newer draft. */
  id: number;
  source: CaptureSource;
  photo: CapturedPhoto;
  /**
   * When the photo was taken; the default `visitedAt`. Camera: the shutter press.
   * Gallery: the EXIF date taken, or the import time when the photo has none.
   */
  capturedAt: Date;
  /** GPS stored in a gallery photo. Always `null` for camera photos. */
  exifLocation: Coordinates | null;
  /**
   * The phone's location at capture time. `null` for gallery photos: the phone
   * is rarely still where an older photo was taken, so it isn't looked up.
   */
  deviceLocation: DeviceLocationState | null;
  /** A pin the user placed on the map. Once set, it wins over EXIF and device locations. */
  manualLocation: Coordinates | null;
  /**
   * True for a gallery photo picked while Android refused access to photo
   * locations, so its GPS (if any) was hidden. The review screen offers Settings.
   */
  photoLocationBlocked: boolean;
};

type CaptureDraftState = {
  draft: CaptureDraft | null;
  /**
   * The spot the flow is adding a visit to ("Add another visit" on a spot), or
   * `null` from the capture button. Outlives retakes; `reset` clears it.
   */
  targetSpotId: string | null;
  /** True once the user chose "New spot" in the add drawer, before taking the photo. */
  newSpotChosen: boolean;
  /** Starts a draft for a photo just taken, replacing any old one. Returns its id. */
  startCameraDraft: (photo: CapturedPhoto, capturedAt: Date) => number;
  /** Starts a draft for a photo picked from the gallery, replacing any old one. Returns its id. */
  startGalleryDraft: (
    photo: CapturedPhoto,
    takenAt: Date,
    exifLocation: Coordinates | null,
    photoLocationBlocked?: boolean,
  ) => number;
  /** Records the device location lookup's result, if `draftId` is still the current camera draft. */
  setDeviceLocation: (draftId: number, coords: Coordinates | null) => void;
  /** Records a pin the user placed, if `draftId` is still the current draft. */
  setManualLocation: (draftId: number, coords: Coordinates) => void;
  /** Throws the photo away (retake). Keeps the target spot. */
  clearDraft: () => void;
  /** Adds the meal to an existing spot (`newSpotChosen` turns off). */
  setTargetSpotId: (spotId: string | null) => void;
  /** Adds the meal to a new spot, placed where the photo was taken. */
  chooseNewSpot: () => void;
  /** Ends the capture flow: forgets the draft and the target spot. */
  reset: () => void;
};

let nextDraftId = 1;

export const useCaptureDraftStore = create<CaptureDraftState>()((set) => ({
  draft: null,
  targetSpotId: null,
  newSpotChosen: false,
  startCameraDraft: (photo, capturedAt) => {
    const id = nextDraftId++;
    set({
      draft: {
        id,
        source: 'camera',
        photo,
        capturedAt,
        exifLocation: null,
        deviceLocation: { status: 'locating' },
        manualLocation: null,
        photoLocationBlocked: false,
      },
    });
    return id;
  },
  startGalleryDraft: (photo, takenAt, exifLocation, photoLocationBlocked = false) => {
    const id = nextDraftId++;
    set({
      draft: {
        id,
        source: 'gallery',
        photo,
        capturedAt: takenAt,
        exifLocation,
        deviceLocation: null,
        manualLocation: null,
        photoLocationBlocked,
      },
    });
    return id;
  },
  setDeviceLocation: (draftId, coords) =>
    set(({ draft }) => {
      if (draft?.id !== draftId || draft.deviceLocation == null) return {};
      return {
        draft: {
          ...draft,
          deviceLocation: coords ? { status: 'found', coords } : { status: 'unavailable' },
        },
      };
    }),
  setManualLocation: (draftId, coords) =>
    set(({ draft }) =>
      draft?.id === draftId ? { draft: { ...draft, manualLocation: coords } } : {},
    ),
  clearDraft: () => set({ draft: null }),
  setTargetSpotId: (targetSpotId) => set({ targetSpotId, newSpotChosen: false }),
  chooseNewSpot: () => set({ targetSpotId: null, newSpotChosen: true }),
  reset: () => set({ draft: null, targetSpotId: null, newSpotChosen: false }),
}));

/**
 * The draft's location so far, picked by `resolveCaptureLocation`: manual pin,
 * EXIF, device, then the target spot's location. The spot only counts once the
 * device lookup is over, so a fix that is on its way still wins.
 */
export type DraftLocation =
  | { status: 'locating' }
  | { status: 'found'; location: CaptureLocation }
  | { status: 'unavailable' };

export function getDraftLocation(
  draft: CaptureDraft,
  targetSpot: Coordinates | null = null,
): DraftLocation {
  const device = draft.deviceLocation;
  const locating = device?.status === 'locating';
  const location = resolveCaptureLocation(
    draft.exifLocation,
    device?.status === 'found' ? device.coords : null,
    draft.manualLocation,
    locating ? null : targetSpot,
  );
  if (location) return { status: 'found', location };
  if (locating) return { status: 'locating' };
  return { status: 'unavailable' };
}
