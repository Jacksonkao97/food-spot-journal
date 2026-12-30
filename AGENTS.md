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
- Tabs use the JS tabs navigator from `expo-router/js-tabs` (the `Tabs` export from `expo-router` is deprecated) with our own `TabBar`: Passport (`/`), Map (`/map`), a raised + button ("Add a meal", pushes `/capture`), Journal (`/journal`), You (`/you`). Tab headers are the large `AppBar` (its height comes from the title alone, so header controls don't push the title down); stack screens use `StackHeader` (an `AppBar`) as their `header`, except the spot page, which draws its own Back and ⋯ buttons over its photo. It runs in Expo Go.
- The add flow (`/capture`) is a `transparentModal`, so its drawer sits over the screen it was opened from. `/map?spotId=…` opens the Map tab with that spot picked.
- Navigation tests render the route tree with `renderRouter` from `expo-router/testing-library`; see `src/features/navigation/navigation.test.tsx`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

- Merging to `main` ships to installed apps: `.eas/workflows/` publishes an EAS Update (`production` channel) and builds a new APK when the fingerprint changed. Pull requests go to the `preview` channel. See `docs/continuous-deployment.md`.
- The runtime version is the fingerprint, so anything native (packages with native code, `app.config.ts`, icons) means a new build from a small monthly allowance. Keep native changes in their own PR where you can.
- Any environment variable `app.config.ts` reads needs the same value in every EAS environment, or updates won't match builds.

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

- `src/features/capture`: the + button opens `AddSheetScreen` (`/capture`), a `BottomSheet` from `@/ui` (closes on a tap outside, a drag down, its handle or back; it always slides down first and then calls `onClose`, which leaves the route, so leave it with its `ref`'s `close()` rather than `router.back()`). Before a photo it shows only two buttons (`AddChooseStep`; Jackson's call, 2026-12-22): Take a photo (asks for the camera, and only once it's allowed pushes `/capture/camera`, `CaptureScreen` + `components/CameraViewfinder`, whose preview is 3:4 with black bars so it shows the same picture as the photo, which goes back to the drawer once there's a photo) and From gallery (`useGalleryImport` → `galleryPhoto.ts`). A refused permission keeps the camera or gallery closed and shows `AccessOffNotice`. With a photo the drawer grows into `AddDetailsStep`: photo with Retake / Choose another, `MealMap`, the spot, dish (optional) and `StarPicker` rating. There are no address or notes fields there (Jackson's call, 2026-12-22): a new spot's address is still looked up and saved, and both can be edited later on the spot's and the meal's edit screens. Save is always on and says what is missing: location, a new spot's name, rating.
- `MealMap` is the drawer's small map. The pin is an overlay fixed in the middle and the map moves under it: a drag (`onRegionChangeComplete` with `isGesture`, or after `onPanDrag` on Apple Maps), a map tap, or a tap on a store (`onPoiClick`, Google Maps only, which also gives the name) sets the draft's `manualLocation` and `placeName`; tapping one of the user's own spots picks it. Without any location it opens around the phone, the locked spot or the nearest spot, with no location set until the user moves it.
- The entry in progress lives in the Zustand store `useCaptureDraftStore` (`captureDraftStore.ts`): `source` (`camera` / `gallery`), photo URI and size, `capturedAt` (the default `visitedAt`), `exifLocation` (gallery) and the device location lookup (camera only; `null` for gallery photos). The store also holds `targetSpotId` (below), which outlives retakes. `CaptureLayout` calls `reset()` when the flow closes, clearing both. Read the location with `getDraftLocation(draft, targetSpot, here)`, which applies `resolveCaptureLocation` from `src/lib/captureLocation.ts`.
- The meal form is react-hook-form + `entryFormSchema` (`src/features/entries/entryForm.schema.ts`); `toNewEntry` turns its output into the repository input. `EditEntryScreen` still uses `EntryFormFields`; the drawer has its own spot field. The form's `location` field mirrors the draft location, and saving without one shows "Place a pin where you ate".
- Spot suggestions (Jackson's call, 2026-12-22: a list to tap, not one guess): the "Spot Name" field is also the search box. Below it `SpotSuggestions` shows chips from `suggestSpots`, 6 at first and up to 24 behind "More". Before typing: the user's own spots within 100 m, then the nearest food places within 1 km. While typing: every place whose name fits (`nameMatch.ts` forgives typos, spaces, word order and extra words), food first; when none does, what is nearby, under "No place found for …" (ADR 0015). Nothing is preselected, because the nearest place is usually the wrong one in a mall. A chip of a visited spot picks that spot, any other chip fills in the name (and moves the pin there only when the photo has no location of its own, so the pin was a guess), and typed text is kept as it is. Until places arrive the field is off and covered by "Finding places…" and "Type it myself" (`TextField`'s `pending`). "Choose a visited spot" (`VisitedSpotsModal`) searches every visited spot and calls `setTargetSpotId`. `useSuggestedAddress` looks up a new spot's address (`addressLookup.ts`).
- Place data (ADR 0014 and 0015, all free, no key): `usePlacesAround` loads Overture Maps' places tile for the pin's 2.4 km square (`overturePlaces.ts`, a byte range of a PMTiles file; `placeTile.ts` reads the named places out of it and marks the food ones `suggested`; 0.5 to 3 MB per tile in a city). `placeTileCache.ts` keeps a tile in the cache folder for a month, and `usePreparePlaces` starts loading when the drawer opens. `placeLookup.ts` asks Photon (`photon.komoot.io`, OpenStreetMap data) when the tile fails, takes over 4 s or is empty, and once by name when the tile has no sure match and the user stopped typing; the field's hint then credits OpenStreetMap, which its licence asks for; keep it. When nothing loads, a "Try again" chip shows. Never ask Photon or Overpass on every key press: their public servers aren't meant for it.
- The dish is optional and stored as an empty string. Show it with `dishLabel` (`src/features/entries/entryFormat.ts`), which falls back to "Meal".
- "Add another visit": the spot screen pushes `/capture?spotId=…`; `AddSheetScreen` copies the param into `targetSpotId` and shows the spot fixed ("This will be visit N"), and `useTargetSpot()` loads the spot. The form picks it, and its location is the next fallback (`source: 'spot'`), used only once the device lookup is over. Last comes where the phone is now (`source: 'here'`, `useCurrentLocation`, which never asks for permission), for photos without a location.
- Saving (`useSaveEntry` → `saveEntryWithPhoto`): `storePhoto` first, then `entries.create` (spot, entry and photo rows in one transaction); if the write fails the stored file is deleted again. On success the drawer `router.replace`s the add modal with `/spot/[id]` (or slides away, when it was opened from that spot's page), which unmounts `CaptureLayout` and clears the draft.
- Maps: `react-native-maps` (ADR 0006). `LocationPickerMap` (edit screens) uses a draggable `Marker` and also moves the pin on a map tap, while the add drawer has `MealMap`; a pin the user places there is the draft's `manualLocation`, which `resolveCaptureLocation` ranks first. Jest uses `__mocks__/react-native-maps.tsx` automatically (plain Views; fire `press` / `dragEnd` with `{ nativeEvent: { coordinate } }`).
- Gallery photos: GPS and date taken come from EXIF via the pure helpers in `src/lib/exif.ts`. On Android 10+ `requestGalleryAccess` asks for `ACCESS_MEDIA_LOCATION` first (Android words it as access to photos and videos), and the gallery stays closed on a refusal (Jackson's call, 2026-12-22). It then opens the system file chooser with `File.pickFileAsync` (`ACTION_OPEN_DOCUMENT`) and reads the EXIF from the copied file (`src/lib/exifBytes.ts`). Don't switch to the photo picker: it always strips GPS, and expo-image-picker's `legacy` option uses `ACTION_GET_CONTENT`, which newer Android versions can hand to the photo picker as well. iOS uses expo-image-picker, which returns GPS without a prompt.
- Camera permission is required; location is optional (the user places a pin later). Both are re-read when the app returns from Settings (`useCapturePermissions`). Permission strings live in the `expo-camera` / `expo-location` plugin entries in `app.config.ts`.
- `getDeviceLocation()` never throws: fresh fix with a timeout, then a recent last known fix, else `null`.
- Tests mock `expo-camera`, `expo-location`, `expo-image-picker`, `requestGalleryAccess`, `fetchFoodTile`, `lookupPlaces` and `deviceLocation` (and run as iOS; `galleryPhoto.test.ts` covers Android); `addFlow.test.tsx` covers the drawer, camera, gallery, form, pin and save flow with real repositories over an in-memory database.

## Map tab

- `src/features/map/MapScreen.tsx` (`/map`): every spot from `useSpots()` as a photo pin (`SpotMarker`: latest photo, ×visits, ring colour by regular / top rated), clustered with supercluster, under a search field (`searchSpots`) and filter chips (`filterSpots` / `MAP_FILTERS` in `src/features/spots/spotSearch.ts`: All, Regulars, Top rated, Not back lately). It waits for the spots query, then opens on the phone's location (`useCurrentLocation`; if the fix arrives later it flies there, unless the user already moved the map), or without one on `regionForPoints(spots)` (or `WORLD_REGION` when empty). With no spots it shows a "No spots yet" card and flies to the first spot when one is saved while it's open.
- Clustering is pure and lives in `src/lib/spotClusters.ts` (`createSpotClusterIndex(spots).markersIn(region)`, `expansionRegion(clusterId, center)`), with region/zoom/bbox helpers in `src/lib/mapRegion.ts`. `useSpotMarkers` rebuilds the index only when the spot list changes; the region comes from `onRegionChangeComplete`.
- Tapping a cluster zooms until it splits. Tapping a spot shows `SpotPreviewCard` (latest photo from `useLatestSpotPhoto` → `entries.latestPhotoBySpot`, name, distance, visits, rating, Directions, "See the spot"); a map tap or its close button dismisses it. A `spotId` param picks that spot and flies to it. Markers set `stopPropagation`, and the map ignores `action: 'marker-press'` presses (iOS reports marker taps to the map too).
- "Centre on me" calls `locateMe()` (`src/features/map/locateMe.ts`): asks for location permission if it's off, never throws, and returns `found` / `denied` (with `canAskAgain`, so the notice can offer Settings) / `unavailable`. The blue dot shows once permission is on.
- Google Maps key: `GOOGLE_MAPS_ANDROID_API_KEY` from `.env.local` or EAS env, read in `app.config.ts` (see `docs/google-maps-key.md`). Expo Go needs none. Never commit a key.
- Tests: `mapScreen.test.tsx` uses real repositories; the map mock doesn't move, so tests fire `regionChangeComplete` with the region they expect after an `animateToRegion`. TanStack Query notifies on a timer, so after invalidating in a test, `waitFor` the result.

## Journal tab

- `src/features/journal/JournalScreen.tsx`: a Month / List toggle in the header. Month: `MonthCalendar` (Monday-first grid from `src/lib/calendar.ts`, each day with a meal shows its photo) with the picked day's meals below; until a day is tapped it picks the newest day with meals in the month. List: a `SectionList` with one sticky heading per local calendar day.
- Grouping is pure and lives in `src/lib/timeline.ts`: `groupByDay(entries, now)` (sections keyed `YYYY-MM-DD`) and `formatDayTitle` ("Today", "Yesterday", then the weekday and date in the phone's locale, with the year for earlier years). The screen refreshes `now` on focus so the relative titles roll over after midnight.
- `EntryCard` (`src/features/entries/components/EntryCard.tsx`, shared with the spot page) shows the photo, dish, "★ n" and "spot · time", with a "New spot" badge on first visits. Tapping it pushes `/entry/[id]`. With no entries the screen shows "No meals yet".
- Tests: `journalScreen.test.tsx` uses real repositories and builds dates from the real clock (the screen reads it too) with local-time constructors, so it passes in any time zone. Locale output varies between ICU versions, so compare against `formatDayTitle` / `formatVisitTime` rather than hard-coded strings.

## Passport and You tabs

- `PassportScreen` (`/`): the passport card (spots, "+N this month", meals, regulars, average rating from `passportStats`) and the three latest days as photo tiles (`PhotoTile`, badge from `visitNumbers` / `visitLabel`).
- `YouScreen` (`/you`): the passport ID card (`profileStats`, `passportCode`), totals with the best streak, "Your regulars" bars, the Appearance picker (System / Light / Dark, `AppearancePicker`) and settings rows (placeholders via `showComingSoon`).

## Spot and entry detail

- `SpotDetailScreen` (`/spot/[id]`, no stack header): a `FlatList` of `useSpotEntries(id)` (newest first) under `SpotHeader`: the meal photos to swipe through (or a `StaticMap`), name, address and distance, and stat cards (average rating, `formatSinceLastVisit`, visits with `visitTier`). Back and a ⋯ `Menu` (Edit spot, Share spot, Delete spot) float over the photo; Map (`/map?spotId=`) and "Add another visit" (`/capture?spotId=`) sit in a bottom bar. Cards use `EntryCard variant="spot"`, which shows the date and notes instead of the spot name, and push `/entry/[id]`.
- `EntryDetailScreen` (`/entry/[id]`): the whole photo at its own aspect ratio, dish, rating, `formatVisitDateTime`, a card that pushes the spot, and notes when there are any. Its header has Edit and Delete (see below).
- Both screens show nothing while the local query loads, "Spot not found" / "Meal not found" when the row is missing or soft-deleted, and an error state if the read throws.
- `StaticMap` (`src/features/map/components`) is the non-interactive lite-mode map with one pin.
- Date and time formatters (`formatVisitTime`, `formatVisitDate`, `formatVisitDateTime`) live in `src/lib/timeline.ts`.
- Tests: `spotDetail.test.tsx` and `entryDetail.test.tsx` use real repositories and probe routes for the screens they open.

## Editing and deleting

- The entry page puts Edit and Delete `IconButton`s in the stack header (`Stack.Screen options={{ headerRight }}` inside the screen, laid out by `HeaderActions`); the spot page has them in its ⋯ menu (`role="menuitem"`). Both render in `renderRouter` tests, so tests press them by name.
- `EditEntryScreen` (`/entry/[id]/edit`) reuses `EntryFormFields` with its own `useForm`: `entryToForm(entry)` → `entryFormSchema` → `toEntryUpdate(values)`. The spot list is `spotChoices(nearby, currentSpot, location)`, so the meal's own spot stays listed after its pin moves away. "New spot" creates it in the same transaction (`entries.update(id, { spot: { type: 'new', ... } })`). The visit time isn't editable.
- `EditSpotScreen` (`/spot/[id]/edit`): name, address and pin (`spotForm.schema.ts`). Moving a spot moves only its pin; visits keep their own lat/lng.
- Pins on edit screens use `LocationPickerModal` (an RN `Modal` around `LocationPickerMap`), so no route or store has to carry the result back.
- Deleting asks first with `confirmDestructive` (the platform alert), leaves the screen, then soft-deletes. `softDelete` returns a `Deletion` (`{ deletedAt }`); `restore(id, deletion)` clears exactly the rows that deletion stamped, so visits deleted earlier stay deleted and a restored entry needs its spot to be active. `useDeleteEntry` / `useDeleteSpot` resolve to `{ undo }`, which only closes over repositories and the query client, so it still works after the screen has gone.
- The snackbar is app-wide: `showSnackbar({ message, action })` from `@/ui` (a Zustand store), drawn by `SnackbarHost` in `RootLayout` above the tab bar, hidden after `SNACKBAR_DURATION_MS`. Its colours are the `inverseSurface` / `onInverseSurface` / `inversePrimary` tokens.
- Tests answer the confirm dialog by spying on `Alert.alert` and calling the chosen button's `onPress`; see `entryDetail.test.tsx` and `spotDetail.test.tsx`. Start from `/` and `router.push` the detail screen, so going back has somewhere to land.

## Errors, permissions and empty states

- A screen that throws while rendering is caught by `RootErrorBoundary`, re-exported as Expo Router's `ErrorBoundary` from the root `_layout` (the one named export `routeFiles.test.ts` allows). It renders without the app's providers, so it must not read data. "Try again" calls Expo Router's `retry`.
- Query errors don't throw: each screen shows its own "Couldn't load…" `EmptyState`. A failed migration shows the `DatabaseProvider` error screen.
- Permissions: location is asked for when the app opens (`useLocationOnOpen` in `RootStack`, which also looks up the position for the Map tab), and again from the viewfinder's "Location off" chip and the Map's "Centre on me", which offer Settings once it's blocked. The camera is asked for by "Take a photo", before its screen opens (`AccessOffNotice` when refused, with "Open settings" once denied for good). "From gallery" does the same for photos on Android.
- No location: the drawer's map asks to be dragged to where the meal was; saving without one shows "Place a pin where you ate".
- Empty states: Passport ("Your passport is empty"), Map ("No spots yet" card, "No spots match" for a search), Journal ("No meals yet"), spot page (`NoVisits` card). `EmptyState` draws its icon straight on the background (no tile), and the Passport and Journal empty states have no button: the tab bar's + is how you add a meal (Jackson's call, 2026-12-19).
- Light and dark: `useTheme()` follows the phone unless the user picked Light or Dark under You → Appearance (`useAppearanceStore` in `src/theme/appearance.ts`, which also calls `Appearance.setColorScheme` so alerts and other native UI match). The choice is saved with `expo-sqlite/kv-store` by `useAppearancePersistence` in `RootLayout` (Jest mocks the kv-store in `jest.setup.ts`).
- Dark mode: every colour comes from the theme (`src/theme/darkMode.test.ts` fails on a hex or `rgb()` colour outside `src/theme`). Maps take `mapAppearance(theme)`: `userInterfaceStyle` for Apple Maps and a dark `customMapStyle` for Google Maps on Android, which has no dark mode of its own.

## Photo storage

- ADR 0010. `src/features/photos/photoStorage.ts`: `storePhoto(uri, newId)` shrinks a camera or gallery photo to fit 1600 × 1600 px (downsampled while decoding, via `expo-image-manipulator`'s `maxWidth` / `maxHeight`), saves it as JPEG and moves it to `<document dir>/photos/<uuid>.jpg`. It returns `{ localPath, width, height }`, the photo input of `entryRepository.create`.
- The database stores only the **relative** path (`photos/<uuid>.jpg`). Show a photo with `photoUri(localPath)`, which resolves it against the current document directory; never store or cache the absolute URI.
- `deletePhoto(localPath)` never throws and refuses any path outside `photos/` (`isPhotoPath` in `src/lib/photoPath.ts`). Soft deletes keep files; only a permanent removal (Phase 2 purge) or a failed save should delete one.
- Files use the `expo-file-system` object API (`File`, `Directory`, `Paths`), not the legacy functions. Tests fake both modules; see `photoStorage.test.ts`.

## Styling

- Plain `StyleSheet` with typed tokens from `@/theme` (ADR 0007). Never hard-code colours, spacing or font sizes in screens: use `theme.colors.*`, `spacing`, `radius` and `typography`.
- The look is Direction 3, "Food Passport", from the canvas artifact "Food Spot Journal UI concepts" (Jackson picked it on 2026-12-19): cobalt `primary` with coral `accent`, Unbounded for display text and DM Sans for the rest, rounded-rectangle buttons, radii up to 28 for sheets.
- `Text` maps `fontWeight` to the matching font file (`fontFamilyFor` in `src/theme/tokens.ts`; the `displayVariants` display, figure, title, headline and section use Unbounded) and drops `fontWeight`, so Android never fakes bold. `RootLayout` waits for `useAppFonts()`.
- Build screens from the `@/ui` primitives (`Screen`, `Text`, `Button`, `Card`, `IconButton`, `RatingStars`, `StarPicker`, `BottomSheet`, `Menu`, `Icon`, `AppBar`, `Chip`, `Badge`).
- Features the design shows that the app doesn't have yet (account sync, CSV export) are placeholders that call `showComingSoon(feature)` from `@/ui`. Grep for it when building one of them. Colour-dependent styles go through `useThemedStyles(makeStyles)` with `makeStyles` declared at module level.
- Icons come from `@expo/vector-icons` MaterialIcons via `Icon`. Icon-only controls need an `aria-label`.
- New colour pairs that draw text or meaningful graphics get a row in the contrast test (`src/theme/theme.test.ts`).
- Controls drawn over the camera preview use `camera`, `onCamera` and `cameraScrim` (the same in light and dark), and `IconButton variant="overlay"`.

## Motion

- `react-native-reanimated` 4 (with `react-native-worklets`) and `expo-haptics`, both in Expo Go. Not core `Animated` for new work (`BottomSheet` still uses it).
- Durations and the ease-out curve are the `motion` tokens in `src/theme/tokens.ts`; shared `entering` / `exiting` builders are `layoutMotion` in `src/ui/motion.ts` (`riseIn`, `sinkOut`, `fadeIn`). They follow the system Reduce Motion setting.
- Press feedback: `PressableScale` from `@/ui` shrinks a control while held (0.97, or 0.98 for cards, 0.92 for icon buttons and the + button) with a Reanimated CSS transition. `Button`, `IconButton`, `Card`, `Chip`, `PhotoTile`, the star buttons and the + button use it. Tabs don't: they switch too often for motion.
- Where things move: the picked star pops (`StarPicker`), the map's spot card and the snackbar rise in and sink out, empty states fade in. Haptics: a selection tick on a new rating, a success buzz when a meal is saved. Haptics are never the only feedback.
- Jest loads Reanimated's web build through `jest.resolver.js` and calls `setUpTests()` in `jest.setup.ts`, so animations jump to their end state in tests.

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
