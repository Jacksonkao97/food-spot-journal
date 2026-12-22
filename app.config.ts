import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * App config in TypeScript instead of app.json, so values can come from
 * environment variables later (Google Maps key, Firebase config) without
 * committing secrets. See docs/PLAN.md section 8.
 */
const ANDROID_PACKAGE = 'io.github.jacksonkao97.foodspotjournal';
const IOS_BUNDLE_ID = 'io.github.jacksonkao97.foodspotjournal';

/**
 * The EAS project this app builds under: expo.dev/accounts/jacksonkaos-team/projects/food-spot-journal.
 * The id isn't secret. The owner has to match the project's account, because EAS
 * otherwise looks for the project under whoever is signed in. See docs/releasing.md.
 */
const EAS_OWNER = 'jacksonkaos-team';
const EAS_PROJECT_ID = 'ee111b8a-c093-4830-b8db-77373fccca9a';

/** Google Maps key for Android builds; see docs/google-maps-key.md. Expo Go doesn't need it. */
const GOOGLE_MAPS_ANDROID_API_KEY = process.env.GOOGLE_MAPS_ANDROID_API_KEY;

// EAS sets EAS_BUILD on its build servers. A build without the key shows a blank map.
if (process.env.EAS_BUILD === 'true' && !GOOGLE_MAPS_ANDROID_API_KEY) {
  console.warn(
    'GOOGLE_MAPS_ANDROID_API_KEY is not set, so the map will be blank in this Android build. ' +
      'See docs/google-maps-key.md.',
  );
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Food Spot Journal',
  slug: 'food-spot-journal',
  owner: EAS_OWNER,
  version: '1.0.0',
  scheme: 'foodspotjournal',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  // Over-the-air updates. The fingerprint is a hash of everything native, so an update only
  // reaches builds with the same native code. See docs/continuous-deployment.md.
  runtimeVersion: { policy: 'fingerprint' },
  updates: { url: `https://u.expo.dev/${EAS_PROJECT_ID}` },
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    supportsTablet: true,
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      backgroundColor: '#C2410C',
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
      'expo-splash-screen',
      {
        // The theme's light background and primary, so the app opens on the colours it starts in.
        backgroundColor: '#FFFAF5',
        image: './assets/splash-icon.png',
        imageWidth: 160,
        resizeMode: 'contain',
        dark: { backgroundColor: '#14100E', image: './assets/splash-icon-dark.png' },
      },
    ],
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
        androidGoogleMapsApiKey: GOOGLE_MAPS_ANDROID_API_KEY,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    ...config.extra,
    eas: { projectId: EAS_PROJECT_ID },
  },
});
