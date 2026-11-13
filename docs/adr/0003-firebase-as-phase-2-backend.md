# 0003. Firebase as the Phase 2 backend

- Status: Accepted
- Date: 2026-11-13

## Context

Phase 2 adds sign-in, backup and sync across devices. The developer already has a Firebase account and experience with it.

## Decision

Use **Firebase** in Phase 2, through `@react-native-firebase`:

- **Auth**: Google Sign-In. Data logged before signing in is attached to the account on first sign-in.
- **Firestore**: one user, many devices. Conflicts resolve as last write wins on `updatedAt`.
- **Storage**: entry photos; `entry_photos.remoteUrl` is filled after upload.
- **Crashlytics**: crash reporting. Until then, an error boundary with a fallback screen.

Social features (friends, public feeds) are out of scope.

## Consequences

- One vendor for auth, data, files and crashes.
- `@react-native-firebase` requires a dev build, which [0001](./0001-expo-with-dev-builds.md) already gives us.
- Last-write-wins is simple but can drop a concurrent edit; acceptable for a single-user journal.
