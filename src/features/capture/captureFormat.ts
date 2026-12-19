import type { CaptureLocationSource } from '@/lib/captureLocation';
import type { IconName } from '@/ui';

import type { CaptureDraft, DraftLocation } from './captureDraftStore';

const foundLabel: Record<CaptureLocationSource, string> = {
  manual: 'Pin you placed',
  exif: 'Location from photo',
  device: 'Location tagged',
  spot: "Using the spot's location",
};

/** What the add drawer says about the meal's location, with a matching icon. */
export function describeDraftLocation(
  draft: CaptureDraft,
  state: DraftLocation,
): { icon: IconName; text: string; missing: boolean } {
  switch (state.status) {
    case 'locating':
      return { icon: 'my-location', text: 'Finding your location…', missing: false };
    case 'found':
      return { icon: 'location-on', text: foundLabel[state.location.source], missing: false };
    case 'unavailable':
      return {
        icon: 'location-off',
        text: draft.photoLocationBlocked
          ? 'Photo locations are off for this app'
          : draft.source === 'gallery'
            ? 'This photo has no location'
            : 'No location found',
        missing: true,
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
