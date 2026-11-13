# 0006. react-native-maps with supercluster

- Status: Accepted
- Date: 2026-11-13

## Context

The map is the app's signature screen. Options were react-native-maps, @rnmapbox/maps and expo-maps.

## Decision

Use **react-native-maps** (Google Maps on Android, Apple Maps on iOS), with **supercluster** for marker clustering.

## Consequences

- The most widely used and documented option, which matters for a developer new to React Native.
- Android needs a Google Maps API key. It is kept out of git (via EAS env and `.env.local`) and restricted to the app's package name and signing certificate. It can live in the same Google Cloud project as Firebase.
- Less visual customisation than Mapbox; acceptable for v1.
