# Codebase tour

A suggested order for reading the code, from the outside in. Each stop says what to look at and what to take away. Have the app open in Expo Go (`npm run start:go`) and try each feature before reading it.

## 1. How it's put together (30 min)

1. `README.md`: features, the architecture diagram and the testing table.
2. `docs/PLAN.md` sections 2 to 6, then skim the ADR titles in `docs/adr/README.md`. Come back to single ADRs when a stop below mentions them.
3. `docs/GLOSSARY.md`: Spot, Entry, capture location. The code uses these words exactly.
4. `AGENTS.md`: the working conventions, one section per feature. Treat it as the index for the rest of this tour.

## 2. Data, bottom up (1 to 2 h)

The data layer is plain TypeScript, the part that will feel most familiar.

1. `src/db/schema.ts`: three tables (`spots`, `entries`, `entry_photos`), the shared columns (`id`, timestamps, `deletedAt`, `syncStatus`), indexes. Then one generated migration in `src/db/migrations/` and `src/db/DatabaseProvider.tsx`, which applies them on start. (ADR 0002)
2. `src/lib/schemas.ts`, `src/features/spots/spot.schema.ts`, `src/features/entries/entry.schema.ts`: Zod schemas are the domain types. Note `newEntrySchema`'s spot target (existing or new).
3. `src/features/spots/spotRepository.ts` and `src/features/entries/entryRepository.ts`: queries that exclude soft-deleted rows, derived figures (visit count, average rating) in SQL, transactions, `softDelete` / `restore` (ADR 0011). Read `entryRepository.test.ts` alongside: it runs the real schema on in-memory SQLite.
4. `src/data/`: `repositories.ts` (the factory), `RepositoryProvider.tsx`, `queryKeys.ts`, `useInvalidateJournal.ts`. Then the hooks in `src/features/*/hooks/useSpots.ts` and `useEntries.ts`: how TanStack Query wraps the repositories. (ADR 0005)

## 3. Pure logic (1 h)

`src/lib` has no React and 100% coverage, so read each file with its test:

- `geo.ts` (distance, nearby spots, bounding box), `captureLocation.ts` (which location wins), `exif.ts` (GPS and dates from photo metadata), `timeline.ts` (grouping by day, date formats), `mapRegion.ts` + `spotClusters.ts` (map zoom maths and supercluster).

## 4. App shell and UI kit (1 h)

1. `src/app/`: every route is one line. `src/features/navigation/routeFiles.test.ts` enforces it. (ADR 0008)
2. `src/features/navigation/RootLayout.tsx` (providers, snackbar host, error boundary), `RootStack.tsx` (which screens are modals), `TabsLayout.tsx` + `TabBar.tsx` (Passport, Map, the raised + button, Journal, You).
3. `src/theme/`: colour tokens for light and dark, spacing and type scales, `useThemedStyles`, and the two guard tests (`theme.test.ts` for contrast, `darkMode.test.ts` for stray colours). (ADR 0007)
4. `src/ui/`: `Screen`, `Text`, `Button`, `Card`, `TextField`, `RatingStars`, `StarPicker`, `BottomSheet`, `Menu`, `EmptyState`, the snackbar. Every screen is built from these.

## 5. Features, in the order a user meets them (half a day)

1. **Passport** (`src/features/passport/PassportScreen.tsx`, `passportStats.ts`): the home screen.
2. **Adding a meal**, the biggest feature. Read in flow order:
   - `captureDraftStore.ts`: the Zustand store holding the photo, locations and the picked spot while the drawer is open.
   - `AddSheetScreen.tsx` + `components/AddChooseStep.tsx`: the drawer with its two buttons, camera or gallery.
   - `CaptureScreen.tsx` + `components/CameraViewfinder.tsx` + `hooks/useCapturePermissions.ts`: camera and permissions.
   - `galleryPhoto.ts` + `src/lib/exifBytes.ts`: asking first, and how Android photos keep their GPS.
   - `components/AddDetailsStep.tsx` (react-hook-form + `entryForm.schema.ts`, nearby spot suggestions) with `components/MealMap.tsx` for the pin, `VisitedSpotsModal.tsx` to search old spots, `SpotSuggestions.tsx` for the places nearby, and `src/features/spots/overturePlaces.ts` + `nameMatch.ts` + `spotSuggestions.ts` to find and rank them (ADRs 0014 and 0015).
   - `saveEntry.ts` + `src/features/photos/photoStorage.ts`: store the photo, write the rows in one transaction, clean up on failure. (ADR 0010)
   - Test: `addFlow.test.tsx` (mocked native modules, real database).
3. **Map** (`src/features/map/MapScreen.tsx`, `hooks/useSpotMarkers.ts`, `components/SpotMarker.tsx`, `components/SpotPreviewCard.tsx`, `locateMe.ts`). Test: `mapScreen.test.tsx`.
4. **Journal** (`src/features/journal/JournalScreen.tsx`, `components/MonthCalendar.tsx`): month calendar or a `SectionList` with sticky day headings.
5. **Spot and meal pages** (`src/features/spots/SpotDetailScreen.tsx`, `src/features/entries/EntryDetailScreen.tsx`): the ⋯ menu and header actions, delete with undo.
6. **You** (`src/features/profile/YouScreen.tsx`, `profileStats.ts`).
7. **Editing** (`EditEntryScreen.tsx`, `EditSpotScreen.tsx`): the same form fields as capture, reused with a different `useForm`, and `LocationPickerModal`.

## 6. Quality and shipping (1 h)

1. `.github/workflows/ci.yml`: what runs on every PR.
2. `.maestro/` + `docs/e2e-testing.md`: the end-to-end flows, and `maestroFlows.test.ts`, which keeps them honest.
3. `eas.json`, `app.config.ts`, `.github/workflows/release.yml`, `docs/releasing.md`: from a tag to an APK on GitHub Releases. (ADR 0012)

## Things worth being able to explain in an interview

- Why the database, not the server, is the source of truth, and how soft deletes and `syncStatus` prepare for Phase 2 sync.
- Why screens never touch the database, and what TanStack Query adds over calling repositories directly.
- How the app picks a meal's location (`resolveCaptureLocation`) and why Android hides photo GPS.
- How undo works without an undo log (ADR 0011).
- How tests use a real SQLite database and real navigation, and what is still mocked (camera, location, maps).
