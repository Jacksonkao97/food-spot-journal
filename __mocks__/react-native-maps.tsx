/**
 * Jest stand-in for react-native-maps, whose native views can't render in Node.
 * Jest uses it automatically for every test. The map and markers render as
 * plain Views that keep their props, so tests can find them and fire
 * `press` / `dragEnd` with a `{ nativeEvent: { coordinate } }` payload.
 * `animateToRegion` is a mock tests can inspect via `mockAnimateToRegion`.
 */
import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import { View } from 'react-native';

export const mockAnimateToRegion = jest.fn();

type MapViewProps = { children?: ReactNode; ref?: Ref<unknown>; [prop: string]: unknown };

function MapView({ children, ref, ...props }: MapViewProps) {
  useImperativeHandle(ref, () => ({ animateToRegion: mockAnimateToRegion }));
  return (
    <View testID="map-view" {...props}>
      {children}
    </View>
  );
}

type MarkerProps = {
  coordinate: { latitude: number; longitude: number };
  title?: string;
  [prop: string]: unknown;
};

export function Marker({ coordinate, title, ...props }: MarkerProps) {
  return (
    <View
      testID="map-marker"
      aria-label={`${title ?? 'Marker'} at ${coordinate.latitude}, ${coordinate.longitude}`}
      {...props}
    />
  );
}

export default MapView;
