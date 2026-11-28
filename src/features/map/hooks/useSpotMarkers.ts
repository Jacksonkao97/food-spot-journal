import { useMemo } from 'react';

import type { Region } from '@/lib/mapRegion';
import { createSpotClusterIndex, type MapMarker } from '@/lib/spotClusters';

import type { SpotSummary } from '@/features/spots/spot.schema';

const NO_SPOTS: SpotSummary[] = [];

/**
 * Clustered markers for the visible region. The cluster index is rebuilt only
 * when the spot list changes; moving the map just queries it again.
 */
export function useSpotMarkers(spots: SpotSummary[] | undefined, region: Region) {
  const index = useMemo(() => createSpotClusterIndex(spots ?? NO_SPOTS), [spots]);
  const markers = useMemo<MapMarker<SpotSummary>[]>(() => index.markersIn(region), [index, region]);
  return { markers, index };
}
