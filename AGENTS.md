This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Every file in `src/app/` (layouts included) is a one-line re-export of a component in `src/features/*`, for example `export { MapScreen as default } from '@/features/map/MapScreen';`. `src/features/navigation/routeFiles.test.ts` enforces this. Navigators live in `src/features/navigation` (root stack, tabs, custom tab bar) and `src/features/capture/CaptureLayout.tsx`.
- Tabs use the JS tabs navigator from `expo-router/js-tabs` (the `Tabs` export from `expo-router` is deprecated) with our own `TabBar`, which draws the raised capture button. It runs in Expo Go.
- Navigation tests render the route tree with `renderRouter` from `expo-router/testing-library`; see `src/features/navigation/navigation.test.tsx`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## Database

- expo-sqlite + Drizzle ORM (ADR 0002). The schema lives in `src/db/schema.ts`; migrations in `src/db/migrations/` are generated, never hand-edited.
- After changing the schema run `npm run db:generate` and commit the new files. CI fails if the schema and migrations disagree. Restart Metro with `npx expo start -c` so the new SQL is bundled.
- The app applies migrations on start (`DatabaseProvider` in the root layout). Columns are snake_case in SQL and camelCase in TypeScript; timestamps are `Date` (stored as ms).
- Every table has `id` (UUID text), `createdAt`, `updatedAt`, `deletedAt` (soft delete) and `syncStatus`. Reads must exclude rows with `deletedAt` set.
- Code that talks to the database takes the `Database` type from `src/db/types.ts`, so tests can pass an in-memory better-sqlite3 database from `createTestDb()` in `src/db/testing` (never import `src/db/client.ts` in tests).

## Data layer

- Screens never touch the database: screen → query hook (`src/features/*/hooks`) → repository (`src/features/*/*Repository.ts`) → Drizzle.
- Zod schemas (`*.schema.ts`) are the domain types; repositories parse input with them and return domain objects, never raw rows.
- Repositories are built by `createRepositories({ db, newId, now })` and reach hooks through `RepositoryProvider`. Writes set `updatedAt = now()` and `syncStatus = 'pending'`; deletes are soft and cascade in a transaction; reads exclude soft-deleted rows; missing rows throw `NotFoundError`.
- Every query key lives in `src/data/queryKeys.ts`. Mutations call `useInvalidateJournal()` on success, which refreshes all spot and entry queries.
- Repository tests use `createTestRepositories()` from `src/data/testing.ts` (in-memory db, fixed clock with `tick()`). Hook tests wrap in `QueryClientProvider` with `createQueryClient({ gcTime: Infinity })` and `RepositoryProvider`.

## Capture flow

- `src/features/capture`: camera (`CaptureScreen` + `components/CameraViewfinder`) or gallery (`useGalleryImport` → `galleryPhoto.ts`) → review (`CaptureReviewScreen`) → details (`CaptureDetailsScreen`), with `CaptureLocationScreen` pushed on top to place or move the pin.
- The entry in progress lives in the Zustand store `useCaptureDraftStore` (`captureDraftStore.ts`): `source` (`camera` / `gallery`), photo URI and size, `capturedAt` (the default `visitedAt`), `exifLocation` (gallery) and the device location lookup (camera only; `null` for gallery photos). `CaptureLayout` clears it when the flow closes. Read the location with `getDraftLocation(draft)`, which applies `resolveCaptureLocation` from `src/lib/captureLocation.ts`.
- The details form is react-hook-form + `entryFormSchema` (`src/features/entries/entryForm.schema.ts`); `toNewEntry` turns its output into the repository input. The inputs live in `EntryFormFields` / `SpotPicker` (`src/features/entries/components`) so editing (issue #16) can reuse them with its own `useForm`. The form's `location` field mirrors the draft location, and saving without one shows "Place a pin where you ate".
- Spot suggestions: `useNearbySpots` (50 m). The nearest spot is preselected until the user picks one themselves; "New spot" shows name and address, and the address is prefilled from `useSuggestedAddress` (reverse geocoding via `lookupAddress`, never throws, cached under `queryKeys.addresses`) unless the user typed their own.
- Saving (`useSaveEntry` → `saveEntryWithPhoto`): `storePhoto` first, then `entries.create` (spot, entry and photo rows in one transaction); if the write fails the stored file is deleted again. On success the screen `router.replace`s the capture modal with `/spot/[id]`, which unmounts `CaptureLayout` and clears the draft.
- Maps: `react-native-maps` (ADR 0006). The pin screen uses a draggable `Marker` and also moves the pin on a map tap; a pin the user places is the draft's `manualLocation`, which `resolveCaptureLocation` ranks first. Jest uses `__mocks__/react-native-maps.tsx` automatically (plain Views; fire `press` / `dragEnd` with `{ nativeEvent: { coordinate } }`).
- Gallery photos: GPS and date taken come from EXIF via the pure helpers in `src/lib/exif.ts`. On Android 10+ GPS needs `ACCESS_MEDIA_LOCATION` (declared in `app.config.ts`, requested in `ensureMediaLocationAccess`) and the `legacy` picker, because the system Photo Picker strips location. The gallery works without camera permission.
- Camera permission is required; location is optional (the user places a pin later). Both are re-read when the app returns from Settings (`useCapturePermissions`). Permission strings live in the `expo-camera` / `expo-location` plugin entries in `app.config.ts`.
- `getDeviceLocation()` never throws: fresh fix with a timeout, then a recent last known fix, else `null`.
- Tests mock `expo-camera`, `expo-location` and `expo-image-picker`; see `captureFlow.test.tsx`. The details, suggestions, pin and save flow are covered in `captureDetails.test.tsx` with real repositories over an in-memory database.

## Photo storage

- ADR 0010. `src/features/photos/photoStorage.ts`: `storePhoto(uri, newId)` shrinks a camera or gallery photo to fit 1600 × 1600 px (downsampled while decoding, via `expo-image-manipulator`'s `maxWidth` / `maxHeight`), saves it as JPEG and moves it to `<document dir>/photos/<uuid>.jpg`. It returns `{ localPath, width, height }`, the photo input of `entryRepository.create`.
- The database stores only the **relative** path (`photos/<uuid>.jpg`). Show a photo with `photoUri(localPath)`, which resolves it against the current document directory; never store or cache the absolute URI.
- `deletePhoto(localPath)` never throws and refuses any path outside `photos/` (`isPhotoPath` in `src/lib/photoPath.ts`). Soft deletes keep files; only a permanent removal (Phase 2 purge) or a failed save should delete one.
- Files use the `expo-file-system` object API (`File`, `Directory`, `Paths`), not the legacy functions. Tests fake both modules; see `photoStorage.test.ts`.

## Styling

- Plain `StyleSheet` with typed tokens from `@/theme` (ADR 0007). Never hard-code colours, spacing or font sizes in screens: use `theme.colors.*`, `spacing`, `radius` and `typography`.
- Build screens from the `@/ui` primitives (`Screen`, `Text`, `Button`, `Card`, `IconButton`, `RatingStars`, `Icon`). Colour-dependent styles go through `useThemedStyles(makeStyles)` with `makeStyles` declared at module level.
- Icons come from `@expo/vector-icons` MaterialIcons via `Icon`. Icon-only controls need an `aria-label`.
- New colour pairs that draw text or meaningful graphics get a row in the contrast test (`src/theme/theme.test.ts`).
- Controls drawn over the camera preview use `camera`, `onCamera` and `cameraScrim` (the same in light and dark), and `IconButton variant="overlay"`.

## Testing

- Jest with the `jest-expo` preset, run with `npm test`. Tests sit next to the code they cover as `*.test.ts(x)`.
- Screens that use Expo Router APIs (`Stack.Screen`, `useRouter`, ...) need a router in tests: render them with `renderRouter` from `expo-router/testing-library`.

### React Native Testing Library in this project

This project uses `@testing-library/react-native` (v14, where `render` is async). Its APIs and testing conventions can differ from your training data.
Before writing or changing RNTL tests, read the relevant guide in
`node_modules/@testing-library/react-native/docs/`, starting with
`node_modules/@testing-library/react-native/docs/guides/llm-guidelines.md`.
Prefer those package docs over stale assumptions, and follow deprecation notices.
