# 0010. Store resized photo copies in the app's own storage

- Status: Accepted
- Date: 2026-11-13

## Context

Gallery URIs break if the user deletes the original, and full-size Pixel photos are 3 to 5 MB each. Photos will be uploaded to Firebase Storage in Phase 2.

## Decision

On save, resize the photo to about 1600 px on the long edge as JPEG (expo-image-manipulator) and copy it into the app's document directory (expo-file-system). Store a **relative** path in `entry_photos.localPath`. Display with expo-image.

## Consequences

- Journal photos survive gallery clean-ups and app restarts.
- Small files make Phase 2 uploads cheap.
- Relative paths survive the app container path changing between installs on iOS.
- The original full-resolution photo is not kept by the app.
