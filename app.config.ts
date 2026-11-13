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
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: ['expo-router', 'expo-status-bar', 'expo-dev-client'],
  experiments: {
    typedRoutes: true,
  },
});
