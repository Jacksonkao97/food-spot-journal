import { useCameraPermissions } from 'expo-camera';
import { useForegroundPermissions } from 'expo-location';
import { useEffect } from 'react';
import { AppState } from 'react-native';

/**
 * Camera and foreground location permissions for the capture flow.
 * Both are re-read when the app returns to the foreground, so turning a
 * permission on in system Settings takes effect without reopening the screen.
 * `null` means the status hasn't loaded yet.
 */
export function useCapturePermissions() {
  const [camera, requestCamera, getCamera] = useCameraPermissions();
  const [location, requestLocation, getLocation] = useForegroundPermissions();

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void getCamera();
        void getLocation();
      }
    });
    return () => subscription.remove();
  }, [getCamera, getLocation]);

  return { camera, requestCamera, location, requestLocation };
}
