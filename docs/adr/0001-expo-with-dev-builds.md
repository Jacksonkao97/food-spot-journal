# 0001. Use Expo with dev builds, not bare React Native CLI

- Status: Accepted
- Date: 2026-11-13

## Context

The app needs native capabilities: camera, location, EXIF, maps and file storage. The developer is strong in TypeScript but new to React Native. Expo is the framework the React Native team recommends for new apps.

## Decision

Use Expo with **development builds** (not Expo Go), Expo Router for navigation and EAS for builds and updates.

## Consequences

- Any native module can still be added through config plugins; there's no capability ceiling.
- No hand-maintained `ios/` and `android/` folders. Continuous Native Generation produces them.
- EAS gives reproducible APK and AAB builds and over-the-air updates.
- A dev client must be built once (and rebuilt when native dependencies change) before running on a device.
