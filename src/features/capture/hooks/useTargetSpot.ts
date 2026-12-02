import type { SpotSummary } from '@/features/spots/spot.schema';
import { useSpot } from '@/features/spots/hooks/useSpots';

import { useCaptureDraftStore } from '../captureDraftStore';

/**
 * The spot this capture flow is adding a visit to, once it has loaded. `null`
 * from the capture button, while loading, or if the spot no longer exists.
 */
export function useTargetSpot(): SpotSummary | null {
  const targetSpotId = useCaptureDraftStore((s) => s.targetSpotId);
  const { data } = useSpot(targetSpotId);
  return (targetSpotId && data) || null;
}
