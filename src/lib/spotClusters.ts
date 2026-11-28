import Supercluster from 'supercluster';

import type { Coordinates } from './geo';
import {
  MAX_ZOOM,
  regionAtZoom,
  regionToBBox,
  regionToZoom,
  toLatLng,
  type LatLng,
  type Region,
} from './mapRegion';

/** Markers closer than this on screen merge into a cluster (supercluster pixels, 512 per screen width). */
export const CLUSTER_RADIUS_PX = 60;

/**
 * The closest zoom that still clusters. Past it every spot gets its own marker,
 * even spots across the street from each other.
 */
export const CLUSTER_MAX_ZOOM = 16;

/** What the map draws: a single spot, or a numbered bubble standing in for several. */
export type MapMarker<T> =
  | { kind: 'spot'; key: string; coordinate: LatLng; spot: T }
  | { kind: 'cluster'; key: string; coordinate: LatLng; clusterId: number; count: number };

type SpotPoint<T> = { spot: T };

export type SpotClusterIndex<T> = {
  /** Markers inside `region`, clustered for its zoom level. */
  markersIn(region: Region): MapMarker<T>[];
  /** Where to move the map so the cluster splits apart. */
  expansionRegion(clusterId: number, center: Coordinates): Region;
};

/**
 * Builds a supercluster index over the spots. Building is the expensive part,
 * so build once per spot list and query it for every region change.
 */
export function createSpotClusterIndex<T extends Coordinates & { id: string }>(
  spots: readonly T[],
): SpotClusterIndex<T> {
  const index = new Supercluster<SpotPoint<T>>({
    radius: CLUSTER_RADIUS_PX,
    maxZoom: CLUSTER_MAX_ZOOM,
  });
  index.load(
    spots.map((spot) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [spot.lng, spot.lat] },
      properties: { spot },
    })),
  );

  return {
    markersIn(region) {
      return index.getClusters(regionToBBox(region), regionToZoom(region)).map((feature) => {
        // GeoJSON points are [lng, lat]; supercluster always returns both.
        const [lng, lat] = feature.geometry.coordinates as [number, number];
        const coordinate = toLatLng({ lat, lng });
        const props = feature.properties;
        if ('cluster_id' in props) {
          return {
            kind: 'cluster',
            key: `cluster-${props.cluster_id}`,
            coordinate,
            clusterId: props.cluster_id,
            count: props.point_count,
          };
        }
        // A single point: the spot itself.
        return {
          kind: 'spot',
          key: props.spot.id,
          coordinate: toLatLng(props.spot),
          spot: props.spot,
        };
      });
    },

    expansionRegion(clusterId, center) {
      const zoom = Math.min(index.getClusterExpansionZoom(clusterId), MAX_ZOOM);
      return regionAtZoom(center, zoom);
    },
  };
}
