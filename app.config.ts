import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * App config in TypeScript instead of app.json, so values can come from
 * environment variables later (Google Maps key, Firebase config) without
 * committing secrets. See docs/PLAN.md section 8.
 */
const ANDROID_PACKAGE = 'io.github.jacksonkao97.foodspotjournal';
const IOS_BUNDLE_ID = 'io.github.jacksonkao97.foodspotjournal';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Food Spot Journal',
  slug: 'food-spot-journal',
  version: '1.0.0',
  scheme: 'foodspotjournal',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    supportsTablet: true,
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // Without it, Android strips GPS from gallery photos before the app sees them.
    permissions: ['android.permission.ACCESS_MEDIA_LOCATION'],
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-status-bar',
    'expo-dev-client',
    'expo-image',
    [
      'expo-camera',
      {
        cameraPermission: 'Food Spot Journal uses the camera to take photos of your meals.',
        // Photos only: no video, so no microphone permission and no barcode scanner.
        microphonePermission: false,
        recordAudioAndroid: false,
        barcodeScannerEnabled: false,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission:
          'Food Spot Journal lets you pick meal photos from your library and reads where they were taken.',
        // Same text as expo-camera above, so whichever plugin runs last doesn't change it.
        cameraPermission: 'Food Spot Journal uses the camera to take photos of your meals.',
        // Photos only: block the microphone permission the picker adds for video by default.
        microphonePermission: false,
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'Food Spot Journal tags each meal photo with where you took it, so it shows up on your map.',
        // Foreground only: the app never tracks location in the background.
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
      },
    ],
    [
      'react-native-maps',
      {
        // Google Maps on Android needs a key in development and release builds
        // (Expo Go brings its own). Read from EAS env or .env.local, never committed.
        // Without it the map stays blank in those builds; issue #13 sets the key up.
        androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
});
