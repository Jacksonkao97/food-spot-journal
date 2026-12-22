import type { CaptureLocationSource } from '@/lib/captureLocation';
import type { IconName } from '@/ui';

import type { CaptureDraft, DraftLocation } from './captureDraftStore';

const foundLabel: Record<CaptureLocationSource, string> = {
  manual: 'Pin you placed',
  exif: 'Location from photo',
  device: 'Where you took the photo',
  spot: "The spot's location",
  here: 'Where you are now',
};

/** What the add drawer says under its map: where the pin comes from, and what to do. */
export function describeDraftLocation(
  draft: CaptureDraft,
  state: DraftLocation,
): { icon: IconName; text: string; hint: string } {
  switch (state.status) {
    case 'locating':
      return {
        icon: 'my-location',
        text: 'Finding your location…',
        hint: 'Or drag the map to where you ate.',
      };
    case 'found': {
      const { source } = state.location;
      return {
        icon: 'location-on',
        text: (source === 'manual' && draft.placeName) || foundLabel[source],
        hint:
          source === 'here' && draft.source === 'gallery'
            ? 'No location came with this photo. Drag the map if you ate somewhere else.'
            : 'Drag the map to move the pin.',
      };
    }
    case 'unavailable':
      return {
        icon: 'location-off',
        text: 'No location yet',
        hint: 'Drag the map to where you ate.',
      };
  }
}

/** "Today · 7:42 pm" or "20 Nov 2026 · 7:42 pm", in the phone's locale. */
export function formatTakenAt(date: Date, now = new Date()): string {
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const sameDay = date.toDateString() === now.toDateString();
  const day = sameDay
    ? 'Today'
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${day} · ${time}`;
}
