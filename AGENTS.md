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
- Tabs use the JS tabs navigator from `expo-router/js-tabs` (the `Tabs` export from `expo-router` is deprecated) with our own `TabBar`, which draws the floating "Add Visit" pill above the bar (`ADD_VISIT_CLEARANCE` is the bottom padding a tab's scrolling content needs). Tab order: Journal (the home route `/`, `(tabs)/index.tsx`, so the app opens on it), Map (`/map`), Explore (`/explore`). Stack screens use `StackHeader` (an `AppBar`) as their `header`. It runs in Expo Go.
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
- The entry in progress lives in the Zustand store `useCaptureDraftStore` (`captureDraftStore.ts`): `source` (`camera` / `gallery`), photo URI and size, `capturedAt` (the default `visitedAt`), `exifLocation` (gallery) and the device location lookup (camera only; `null` for gallery photos). The store also holds `targetSpotId` (below), which outlives retakes. `CaptureLayout` calls `reset()` when the flow closes, clearing both. Read the location with `getDraftLocation(draft, targetSpot)`, which applies `resolveCaptureLocation` from `src/lib/captureLocation.ts`.
- The details form is react-hook-form + `entryFormSchema` (`src/features/entries/entryForm.schema.ts`); `toNewEntry` turns its output into the repository input. The inputs live in `EntryFormFields` / `SpotPicker` (`src/features/entries/components`) so editing (issue #16) can reuse them with its own `useForm`. The form's `location` field mirrors the draft location, and saving without one shows "Place a pin where you ate".
- Spot suggestions: `useNearbySpots` (50 m). The nearest spot is preselected until the user picks one themselves; "New spot" shows name and address, and the address is prefilled from `useSuggestedAddress` (reverse geocoding via `lookupAddress`, never throws, cached under `queryKeys.addresses`) unless the user typed their own.
- "Add another visit": the spot screen pushes `/capture?spotId=…`; `CaptureScreen` copies the param into `targetSpotId`, and `useTargetSpot()` loads the spot. The details form picks it (over the nearest suggestion), `spotChoices` (`src/features/spots/spotChoices.ts`) lists it first when it isn't within 50 m, and its location is the last fallback (`source: 'spot'`), used only once the device lookup is over.
- Saving (`useSaveEntry` → `saveEntryWithPhoto`): `storePhoto` first, then `entries.create` (spot, entry and photo rows in one transaction); if the write fails the stored file is deleted again. On success the screen `router.replace`s the capture modal with `/spot/[id]`, which unmounts `CaptureLayout` and clears the draft.
- Maps: `react-native-maps` (ADR 0006). The pin screen uses a draggable `Marker` and also moves the pin on a map tap; a pin the user places is the draft's `manualLocation`, which `resolveCaptureLocation` ranks first. Jest uses `__mocks__/react-native-maps.tsx` automatically (plain Views; fire `press` / `dragEnd` with `{ nativeEvent: { coordinate } }`).
- Gallery photos: GPS and date taken come from EXIF via the pure helpers in `src/lib/exif.ts`. On Android 10+ GPS needs `ACCESS_MEDIA_LOCATION` (declared in `app.config.ts`, requested in `ensureMediaLocationAccess`) and the `legacy` picker, because the system Photo Picker strips location. The gallery works without camera permission.
- Camera permission is required; location is optional (the user places a pin later). Both are re-read when the app returns from Settings (`useCapturePermissions`). Permission strings live in the `expo-camera` / `expo-location` plugin entries in `app.config.ts`.
- `getDeviceLocation()` never throws: fresh fix with a timeout, then a recent last known fix, else `null`.
- Tests mock `expo-camera`, `expo-location` and `expo-image-picker`; see `captureFlow.test.tsx`. The details, suggestions, pin and save flow are covered in `captureDetails.test.tsx` with real repositories over an in-memory database.

## Map tab

- `src/features/map/MapScreen.tsx` (`/map`): every spot from `useSpots()` as a marker, clustered with supercluster. It waits for the spots query, then opens on `regionForPoints(spots)` (or `WORLD_REGION` when empty, with a "No spots yet" card) and flies to the first spot when one is saved while it's open.
- Clustering is pure and lives in `src/lib/spotClusters.ts` (`createSpotClusterIndex(spots).markersIn(region)`, `expansionRegion(clusterId, center)`), with region/zoom/bbox helpers in `src/lib/mapRegion.ts`. `useSpotMarkers` rebuilds the index only when the spot list changes; the region comes from `onRegionChangeComplete`.
- Tapping a cluster zooms until it splits. Tapping a spot shows `SpotPreviewCard` (name, visit count, average rating, latest photo from `useLatestSpotPhoto` → `entries.latestPhotoBySpot`); tapping the card pushes `/spot/[id]`, a map tap or its close button dismisses it. Markers set `stopPropagation`, and the map ignores `action: 'marker-press'` presses (iOS reports marker taps to the map too).
- "Centre on me" calls `locateMe()` (`src/features/map/locateMe.ts`): asks for location permission only when pressed, never throws, and returns `found` / `denied` (with `canAskAgain`, so the notice can offer Settings) / `unavailable`. The blue dot shows once permission is on.
- Google Maps key: `GOOGLE_MAPS_ANDROID_API_KEY` from `.env.local` or EAS env, read in `app.config.ts` (see `docs/google-maps-key.md`). Expo Go needs none. Never commit a key.
- Tests: `mapScreen.test.tsx` uses real repositories; the map mock doesn't move, so tests fire `regionChangeComplete` with the region they expect after an `animateToRegion`. TanStack Query notifies on a timer, so after invalidating in a test, `waitFor` the result.

## Journal tab

- `src/features/journal/JournalScreen.tsx` is the home screen (`/`): every entry from `useEntries()` (`entries.listTimeline`, newest visit first) in a `SectionList` with one sticky heading per local calendar day. Only nearby rows render, so long journals stay fast, and it runs in Expo Go.
- Grouping is pure and lives in `src/lib/timeline.ts`: `groupByDay(entries, now)` (sections keyed `YYYY-MM-DD`) and `formatDayTitle` ("Today", "Yesterday", then the weekday and date in the phone's locale, with the year for earlier years). The screen refreshes `now` on focus so the relative titles roll over after midnight.
- `EntryCard` (`src/features/entries/components/EntryCard.tsx`, shared with the spot screen) shows the photo, dish, spot, rating and time; the day is in the section heading. Tapping it pushes `/entry/[id]`. With no entries the screen shows "No Food Spots Logged Yet" with a "Log First Visit" button.
- Thumbnails everywhere use `PhotoThumbnail` (`src/features/photos/components`), which resolves the stored relative path and shows a plate icon when there is no photo.
- Tests: `journalScreen.test.tsx` uses real repositories and builds dates from the real clock (the screen reads it too) with local-time constructors, so it passes in any time zone. Locale output varies between ICU versions, so compare against `formatDayTitle` / `formatVisitTime` rather than hard-coded strings.

## Explore tab

- `src/features/explore/ExploreScreen.tsx` (`/explore`): a two-column `FlatList` of `SpotGridCard`s (latest photo, badge, visits, average rating) under a `SearchBar` and cuisine `Chip`s.
- Search and badges are pure in `exploreFilters.ts`: `searchSpots` matches name and address ignoring case and accents; `spotBadge` gives "Top Rated" (average ≥ 4.5), "Regular" (≥ 3 visits) or "New" (created in the last 7 days).
- Cuisine chips other than "All Spots" are placeholders until spots have categories (Phase 3 tags).

## Spot and entry detail

- `SpotDetailScreen` (`/spot/[id]`): a `FlatList` of `useSpotEntries(id)` (newest first) under `SpotHeader`: a hero (latest photo, or a `StaticMap`), name, address, figure tiles (visits, photos, average rating), a Visit Summary card and the latest tasting notes (`spotHighlights.ts`), "Add Another Visit" and a "Visits" heading. Cards use `EntryCard variant="spot"`, which shows the date instead of the spot name, and push `/entry/[id]`.
- `EntryDetailScreen` (`/entry/[id]`): the whole photo at its own aspect ratio, dish, rating, `formatVisitDateTime`, a card that pushes the spot, and notes when there are any. Its header has Edit and Delete (see below).
- Both screens show nothing while the local query loads, "Spot not found" / "Meal not found" when the row is missing or soft-deleted, and an error state if the read throws.
- `StaticMap` (`src/features/map/components`) is the non-interactive lite-mode map with one pin, also used by the capture form's location card.
- Date and time formatters (`formatVisitTime`, `formatVisitDate`, `formatVisitDateTime`) live in `src/lib/timeline.ts`.
- Tests: `spotDetail.test.tsx` and `entryDetail.test.tsx` use real repositories and probe routes for the screens they open.

## Editing and deleting

- Both detail screens put Edit and Delete `IconButton`s in the stack header (`Stack.Screen options={{ headerRight }}` inside the screen, laid out by `HeaderActions`). Header buttons render in `renderRouter` tests, so tests press them by name.
- `EditEntryScreen` (`/entry/[id]/edit`) reuses `EntryFormFields` with its own `useForm`: `entryToForm(entry)` → `entryFormSchema` → `toEntryUpdate(values)`. The spot list is `spotChoices(nearby, currentSpot, location)`, so the meal's own spot stays listed after its pin moves away. "New spot" creates it in the same transaction (`entries.update(id, { spot: { type: 'new', ... } })`). The visit time isn't editable.
- `EditSpotScreen` (`/spot/[id]/edit`): name, address and pin (`spotForm.schema.ts`). Moving a spot moves only its pin; visits keep their own lat/lng.
- Pins on edit screens use `LocationPickerModal` (an RN `Modal` around `LocationPickerMap`, the same map the capture flow's location screen uses), so no route or store has to carry the result back.
- Deleting asks first with `confirmDestructive` (the platform alert), leaves the screen, then soft-deletes. `softDelete` returns a `Deletion` (`{ deletedAt }`); `restore(id, deletion)` clears exactly the rows that deletion stamped, so visits deleted earlier stay deleted and a restored entry needs its spot to be active. `useDeleteEntry` / `useDeleteSpot` resolve to `{ undo }`, which only closes over repositories and the query client, so it still works after the screen has gone.
- The snackbar is app-wide: `showSnackbar({ message, action })` from `@/ui` (a Zustand store), drawn by `SnackbarHost` in `RootLayout` above the tab bar, hidden after `SNACKBAR_DURATION_MS`. Its colours are the `inverseSurface` / `onInverseSurface` / `inversePrimary` tokens.
- Tests answer the confirm dialog by spying on `Alert.alert` and calling the chosen button's `onPress`; see `entryDetail.test.tsx` and `spotDetail.test.tsx`. Start from `/` and `router.push` the detail screen, so going back has somewhere to land.

## Errors, permissions and empty states

- A screen that throws while rendering is caught by `RootErrorBoundary`, re-exported as Expo Router's `ErrorBoundary` from the root `_layout` (the one named export `routeFiles.test.ts` allows). It renders without the app's providers, so it must not read data. "Try again" calls Expo Router's `retry`.
- Query errors don't throw: each screen shows its own "Couldn't load…" `EmptyState`. A failed migration shows the `DatabaseProvider` error screen.
- Permissions: camera (prompt, or "Open settings" once denied for good), location (the viewfinder's "Location off" chip asks again or opens Settings; the Map's "Centre on me" notice does the same), and photo locations on Android (a gallery draft records `photoLocationBlocked`, and the review screen offers "Open settings").
- No location at review: the button becomes "Place pin" and pushes details then the pin screen, so confirming the pin lands on the details form.
- Empty states: Map ("No spots yet" card), Journal ("No meals yet"), spot detail (`NoVisits` card).
- Dark mode: every colour comes from the theme (`src/theme/darkMode.test.ts` fails on a hex or `rgb()` colour outside `src/theme`). Maps take `mapAppearance(theme)`: `userInterfaceStyle` for Apple Maps and a dark `customMapStyle` for Google Maps on Android, which has no dark mode of its own.

## Photo storage

- ADR 0010. `src/features/photos/photoStorage.ts`: `storePhoto(uri, newId)` shrinks a camera or gallery photo to fit 1600 × 1600 px (downsampled while decoding, via `expo-image-manipulator`'s `maxWidth` / `maxHeight`), saves it as JPEG and moves it to `<document dir>/photos/<uuid>.jpg`. It returns `{ localPath, width, height }`, the photo input of `entryRepository.create`.
- The database stores only the **relative** path (`photos/<uuid>.jpg`). Show a photo with `photoUri(localPath)`, which resolves it against the current document directory; never store or cache the absolute URI.
- `deletePhoto(localPath)` never throws and refuses any path outside `photos/` (`isPhotoPath` in `src/lib/photoPath.ts`). Soft deletes keep files; only a permanent removal (Phase 2 purge) or a failed save should delete one.
- Files use the `expo-file-system` object API (`File`, `Directory`, `Paths`), not the legacy functions. Tests fake both modules; see `photoStorage.test.ts`.

## Styling

- Plain `StyleSheet` with typed tokens from `@/theme` (ADR 0007). Never hard-code colours, spacing or font sizes in screens: use `theme.colors.*`, `spacing`, `radius` and `typography`.
- The look comes from Jackson's Stitch project "BiteJournal App UI" (design system "Breeze"): Figtree, pill controls, radii 8/12/16/20. Extra screens for features that design lacked are in the Stitch project "BiteJournal – Extra Screens (for existing features)". The dark palette is Breeze's; the light palette is derived from it.
- `Text` maps `fontWeight` to the matching Figtree file (`fontFamilyFor` in `src/theme/tokens.ts`) and drops `fontWeight`, so Android never fakes bold. `RootLayout` waits for `useAppFonts()`.
- Build screens from the `@/ui` primitives (`Screen`, `Text`, `Button`, `Card`, `IconButton`, `RatingStars`, `Icon`, `AppBar`, `Chip`, `Badge`).
- Features the design shows that the app doesn't have yet (Saved spots, favourites, price tier, cuisine filters, file attachments) are placeholders that call `showComingSoon(feature)` from `@/ui`. Grep for it when building one of them. Colour-dependent styles go through `useThemedStyles(makeStyles)` with `makeStyles` declared at module level.
- Icons come from `@expo/vector-icons` MaterialIcons via `Icon`. Icon-only controls need an `aria-label`.
- New colour pairs that draw text or meaningful graphics get a row in the contrast test (`src/theme/theme.test.ts`).
- Controls drawn over the camera preview use `camera`, `onCamera` and `cameraScrim` (the same in light and dark), and `IconButton variant="overlay"`.

## Testing

- Jest with the `jest-expo` preset, run with `npm test`. Tests sit next to the code they cover as `*.test.ts(x)`.
- Screens that use Expo Router APIs (`Stack.Screen`, `useRouter`, ...) need a router in tests: render them with `renderRouter` from `expo-router/testing-library`.

### End-to-end (Maestro)

- Flows live in `.maestro/` and run on EAS Workflows (`.eas/workflows/e2e-test-android.yml`); see `docs/e2e-testing.md`. They select by the same accessible names as the screen tests.
- `src/features/navigation/maestroFlows.test.ts` checks every flow's text against the source, so renaming a label means updating the flow too.

### React Native Testing Library in this project

This project uses `@testing-library/react-native` (v14, where `render` is async). Its APIs and testing conventions can differ from your training data.
Before writing or changing RNTL tests, read the relevant guide in
`node_modules/@testing-library/react-native/docs/`, starting with
`node_modules/@testing-library/react-native/docs/guides/llm-guidelines.md`.
Prefer those package docs over stale assumptions, and follow deprecation notices.
