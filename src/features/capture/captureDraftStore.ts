import { create } from 'zustand';

import type { Coordinates } from '@/lib/geo';

export type CapturedPhoto = {
  /** Temporary file URI from the camera. Copied into app storage on save (issue #11). */
  uri: string;
  width: number;
  height: number;
};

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
  photo: CapturedPhoto;
  /** When the photo was taken; the default `visitedAt`. */
  capturedAt: Date;
  deviceLocation: DeviceLocationState;
};

type CaptureDraftState = {
  draft: CaptureDraft | null;
  /** Starts a new draft for a fresh photo, replacing any old one. Returns its id. */
  startDraft: (photo: CapturedPhoto, capturedAt: Date) => number;
  /** Records the device location lookup's result, if `draftId` is still the current draft. */
  setDeviceLocation: (draftId: number, coords: Coordinates | null) => void;
  clearDraft: () => void;
};

let nextDraftId = 1;

export const useCaptureDraftStore = create<CaptureDraftState>()((set) => ({
  draft: null,
  startDraft: (photo, capturedAt) => {
    const id = nextDraftId++;
    set({ draft: { id, photo, capturedAt, deviceLocation: { status: 'locating' } } });
    return id;
  },
  setDeviceLocation: (draftId, coords) =>
    set(({ draft }) => {
      if (draft?.id !== draftId) return {};
      return {
        draft: {
          ...draft,
          deviceLocation: coords ? { status: 'found', coords } : { status: 'unavailable' },
        },
      };
    }),
  clearDraft: () => set({ draft: null }),
}));
