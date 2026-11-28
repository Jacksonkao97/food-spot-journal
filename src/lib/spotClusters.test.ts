import { regionAround, regionAtZoom, regionToZoom, WORLD_REGION } from './mapRegion';
import { CLUSTER_MAX_ZOOM, createSpotClusterIndex, type MapMarker } from './spotClusters';

type TestSpot = { id: string; name: string; lat: number; lng: number };

/** Three spots a few hundred metres apart in Taipei, and one in Tokyo. */
const spots: TestSpot[] = [
  { id: 'a', name: 'Ramen Spot', lat: 25.033, lng: 121.5654 },
  { id: 'b', name: 'Dumpling House', lat: 25.035, lng: 121.567 },
  { id: 'c', name: 'Night Market', lat: 25.031, lng: 121.563 },
  { id: 'd', name: 'Tokyo Sushi', lat: 35.6618, lng: 139.704 },
];
const taipei = { lat: 25.033, lng: 121.5654 };

const clusters = (markers: MapMarker<TestSpot>[]) =>
  markers.filter(
    (m): m is Extract<MapMarker<TestSpot>, { kind: 'cluster' }> => m.kind === 'cluster',
  );
const spotIds = (markers: MapMarker<TestSpot>[]) =>
  markers.flatMap((m) => (m.kind === 'spot' ? [m.spot.id] : [])).sort();

describe('createSpotClusterIndex', () => {
  it('returns nothing for an empty list', () => {
    expect(createSpotClusterIndex([]).markersIn(WORLD_REGION)).toEqual([]);
  });

  it('merges nearby spots into a counted cluster when zoomed out', () => {
    const markers = createSpotClusterIndex(spots).markersIn(regionAtZoom(taipei, 8));

    // Tokyo is outside a zoom-8 view of Taipei.
    expect(markers).toHaveLength(1);
    expect(clusters(markers)[0]).toMatchObject({ kind: 'cluster', count: 3 });
    expect(clusters(markers)[0]?.key).toBe(`cluster-${clusters(markers)[0]?.clusterId}`);
  });

  it('shows every spot on its own once zoomed in past the clustering limit', () => {
    const region = regionAtZoom(taipei, CLUSTER_MAX_ZOOM + 1);
    const markers = createSpotClusterIndex(spots).markersIn({
      ...region,
      // Wide enough to include all three Taipei spots at this zoom.
      latitudeDelta: 0.01,
      longitudeDelta: region.longitudeDelta * 2,
    });

    expect(clusters(markers)).toHaveLength(0);
    expect(spotIds(markers)).toEqual(['a', 'b', 'c']);
    expect(markers.find((m) => m.key === 'a')).toEqual({
      kind: 'spot',
      key: 'a',
      coordinate: { latitude: 25.033, longitude: 121.5654 },
      spot: spots[0],
    });
  });

  it('keeps distant cities apart on a world view', () => {
    const markers = createSpotClusterIndex(spots).markersIn({
      latitude: 30,
      longitude: 130,
      latitudeDelta: 30,
      longitudeDelta: 40,
    });

    expect(clusters(markers)).toHaveLength(1);
    expect(clusters(markers)[0]?.count).toBe(3);
    expect(spotIds(markers)).toEqual(['d']);
  });

  it('zooms into a cluster far enough to split it', () => {
    const index = createSpotClusterIndex(spots);
    const [cluster] = clusters(index.markersIn(regionAtZoom(taipei, 8)));
    if (!cluster) throw new Error('expected a cluster');

    const center = { lat: cluster.coordinate.latitude, lng: cluster.coordinate.longitude };
    const region = index.expansionRegion(cluster.clusterId, center);

    expect(region.latitude).toBe(center.lat);
    expect(region.longitude).toBe(center.lng);
    expect(regionToZoom(region)).toBeGreaterThan(8);
    expect(index.markersIn(region).length).toBeGreaterThan(1);
  });

  it('never zooms further in than the map allows', () => {
    // Two spots at the same place only split past the clustering limit.
    const twins = [
      { id: 'x', name: 'Upstairs', lat: 25.033, lng: 121.5654 },
      { id: 'y', name: 'Downstairs', lat: 25.033, lng: 121.5654 },
    ];
    const index = createSpotClusterIndex(twins);
    const [cluster] = clusters(index.markersIn(regionAround(taipei)));
    if (!cluster) throw new Error('expected a cluster');

    const region = index.expansionRegion(cluster.clusterId, taipei);

    expect(regionToZoom(region)).toBe(CLUSTER_MAX_ZOOM + 1);
  });
});
