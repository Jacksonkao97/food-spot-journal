# Food Spot Journal: Plan

> Snap a photo of a meal, the app tags where you are, and every spot you've tried shows up on a map.

This document is the agreed plan from the planning session held before any code was written. The reasoning behind each major choice lives in the [architecture decision records](./adr/README.md), and the domain language lives in the [glossary](./GLOSSARY.md).

## 1. Goals

This is a portfolio project aimed at Mobile Application Developer roles. It should prove two things above all:

1. **Solid architecture**: offline-first, strictly typed, tested, with CI/CD and clear decision records.
2. **Native depth**: a custom camera, location and EXIF handling, maps with clustering, file storage and permissions done properly.

Full-stack features (auth, cloud sync) come in Phase 2, which also becomes a story about evolving the architecture.

Constraints: one developer, no deadline. The primary test device is a Google Pixel (Android); iOS is built and checked too.

## 2. v1 scope

**In v1**

- Take a photo with an in-app camera, or pick one from the gallery (reading its GPS data from EXIF)
- Location is tagged automatically, with a manual fix (drag a pin) when it's wrong or missing
- Choose an existing nearby Spot (within about 50 m) or create a new one with a name
- Entry details: dish name, rating from 1 to 5, notes
- **Map** tab: every spot as a clustered marker
- **Journal** tab: a timeline of entries
- Spot detail (every entry at that spot) and entry detail
- Edit and delete (soft delete)
- Light and dark mode

**Later** (see the [roadmap](#10-roadmap)): tags, price, search and filter, stats, places autocomplete, cloud sync.

## 3. Tech stack

| Concern              | Choice                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| Framework            | Expo (dev builds) + React Native + TypeScript (strict)                                                    |
| Navigation           | Expo Router                                                                                               |
| Local database       | expo-sqlite + Drizzle ORM (typed schema, generated migrations)                                            |
| Server/async state   | TanStack Query over a repository layer                                                                    |
| UI/client state      | Zustand (e.g. the capture-flow draft)                                                                     |
| Forms and validation | react-hook-form + Zod                                                                                     |
| Camera               | expo-camera (custom capture screen)                                                                       |
| Gallery              | expo-image-picker with EXIF                                                                               |
| Location             | expo-location (current position, reverse geocoding)                                                       |
| Maps                 | react-native-maps (Google Maps on Android, Apple Maps on iOS) + supercluster                              |
| Images               | expo-image-manipulator (resize/compress), expo-file-system, expo-image                                    |
| Styling              | `StyleSheet` + typed theme tokens + own UI primitives                                                     |
| Testing              | Jest (jest-expo), React Native Testing Library, better-sqlite3 for repository tests, Maestro (E2E, later) |
| Tooling              | npm, ESLint (eslint-config-expo), Prettier                                                                |
| Build and release    | EAS Build, GitHub Actions                                                                                 |
| Phase 2 backend      | Firebase: Auth, Firestore, Storage, Crashlytics via `@react-native-firebase`                              |

## 4. Architecture

```mermaid
flowchart TD
  subgraph UI
    R[Expo Router routes<br/>src/app] --> S[Feature screens<br/>src/features/*]
    S --> C[Components + src/ui primitives]
  end
  S --> H[Query hooks<br/>useSpots, useEntry...]
  S --> Z[Zustand stores<br/>capture draft]
  H --> REPO[Repositories<br/>spotRepository, entryRepository]
  REPO --> DB[(SQLite via Drizzle)]
  REPO --> FS[[App document dir<br/>photos]]
  S --> NATIVE[Native modules<br/>camera, location, maps]
  REPO -. Phase 2 .-> SYNC[Sync engine] -.-> FB[(Firebase<br/>Firestore + Storage)]
```

Rules that keep it clean:

- **Screens never touch the database.** Screens call query hooks, hooks call repositories, and repositories call Drizzle. When Firebase arrives, only the repository and sync layer change.
- **SQLite is the source of truth on the device.** The app is fully usable with no signal.
- **Pure logic lives in `src/lib`** (distance, nearby-spot matching, EXIF parsing helpers), so it's trivially unit-testable.
- **Zod schemas are the domain types.** One definition of a valid Spot or Entry, used by forms, repositories and (later) sync.

### Capture flow

```mermaid
flowchart LR
  A[Capture button] --> B[Camera screen]
  A --> G[Gallery picker]
  B --> RV[Review photo]
  G --> RV
  RV --> D[Details form<br/>location, spot suggestions,<br/>dish, rating, notes]
  D --> SAVE[Save: resize photo,<br/>write rows in one transaction]
  SAVE --> M[Back to Map / Spot detail]
```

Location priority: EXIF GPS (gallery) → current device location (camera) → manual pin. On Android, the system photo picker hides GPS from gallery photos, so those get their location from the chosen spot or a pin.

## 5. Data model

All tables share: `id` (UUID text), `createdAt`, `updatedAt`, `deletedAt` (soft delete), `syncStatus` (`pending` | `synced`, used from Phase 2).

```mermaid
erDiagram
  SPOTS ||--o{ ENTRIES : has
  ENTRIES ||--o{ ENTRY_PHOTOS : has
  SPOTS {
    text id PK
    text name
    text address "optional, reverse geocoded"
    real lat
    real lng
  }
  ENTRIES {
    text id PK
    text spotId FK
    text dishName
    int rating "1 to 5"
    text notes
    int visitedAt
    real lat "where the photo was taken"
    real lng
  }
  ENTRY_PHOTOS {
    text id PK
    text entryId FK
    text localPath "relative to the document dir"
    int width
    int height
    int sortOrder
    text remoteUrl "null until Phase 2"
  }
```

- A spot's location is set when it is created and stays editable. Each entry keeps its own capture location.
- A spot's average rating and visit count are **derived** from its entries, never stored.
- v1 UI captures one photo per entry; the separate photos table means multiple photos later is a UI change, not a migration.
- Photos are copied into the app's document directory, resized to about 1600 px on the long edge as JPEG. The database stores a relative path, because the absolute container path can change between installs on iOS.

## 6. Navigation

```
(tabs)
  index      ← Map, the home screen at `/`: clustered spot markers
  journal    ← timeline of entries
capture/     ← full-screen modal flow: camera → review → details
spot/[id]    ← spot detail, all entries
entry/[id]   ← entry detail
entry/[id]/edit ← reuses the details form
settings     ← behind a header icon
```

## 7. Folder structure

Feature-based, with thin route files. See [ADR 0008](./adr/0008-feature-based-folder-structure.md).

```
src/
  app/                    Expo Router routes only; each re-exports a screen
    _layout.tsx           root layout: providers + root stack
    (tabs)/index.tsx      Map tab (home, `/`)
    (tabs)/journal.tsx
    capture/...
    spot/[id].tsx
    entry/[id]/index.tsx
    entry/[id]/edit.tsx
    settings.tsx
  features/
    spots/
      components/         SpotCard, SpotHeader, ...
      hooks/              useSpots, useSpot, useNearbySpots
      spotRepository.ts
      spot.schema.ts
      SpotDetailScreen.tsx
    entries/              same shape
    capture/              camera, review, details form, captureDraftStore.ts
    map/                  MapScreen, clustering
    journal/              JournalScreen (the timeline)
    navigation/           RootLayout, root stack, tabs layout, tab bar with capture button
    settings/             SettingsScreen
  db/                     Drizzle schema, client, migrations, test database
  data/                   QueryClient, query keys, repository wiring (DataProvider)
  lib/                    pure helpers: geo, nearby matching, image resize
  ui/                     design system primitives: Button, Card, Text, ...
  theme/                  tokens (colour, spacing, type), light and dark
docs/
  PLAN.md
  GLOSSARY.md
  adr/
```

Route files stay one line:

```tsx
// src/app/spot/[id].tsx
export { SpotDetailScreen as default } from '@/features/spots/SpotDetailScreen';
```

## 8. Quality: testing, tooling, CI/CD

**Testing** ([ADR 0009](./adr/0009-testing-strategy.md))

- Unit tests (Jest, jest-expo) for everything in `src/lib`.
- Repository tests run the real Drizzle schema and migrations against better-sqlite3 in Node.
- Component tests (React Native Testing Library) for key screens and the details form.
- Maestro E2E on an Android emulator for 2 or 3 critical flows once the capture flow is stable (e.g. capture → save → marker appears on the map).

**Tooling**: npm, TypeScript `strict` + `noUncheckedIndexedAccess`, `@/` path alias, ESLint (eslint-config-expo) + Prettier.

**CI/CD**

- GitHub Actions on every pull request: typecheck, lint, test.
- EAS Build profiles: `development` (dev client), `preview` (APK that follows pull requests), `production-apk` (APK that follows `main`, attached to GitHub Releases), `production` (AAB, for the Play Store later).
- Maestro on EAS Workflows once E2E tests exist.

**Git workflow**: short-lived feature branches → pull request → squash merge into `main`. Conventional Commits (`feat:`, `fix:`, `docs:`, ...). The backlog is tracked as GitHub issues.

**Secrets and config**: `app.config.ts` reads the Google Maps key (and later the Firebase config) from EAS environment variables, plus a git-ignored `.env.local` for development. No keys are committed. The Maps key is restricted to the Android package name and signing certificate.

## 9. v1 definition of done

- [ ] Every v1 feature works on a Pixel
- [x] Permission-denied, empty and no-location states are handled
- [x] Dark mode works
- [x] CI is green, with tests for `src/lib` and repositories
- [ ] Preview APK on GitHub Releases
- [ ] README with demo GIF and architecture diagram
- [x] ADRs up to date

## 10. Roadmap

| Phase  | Theme           | Contents                                                                                                                                                                                                   |
| ------ | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **v1** | Local-first MVP | Everything in [section 2](#2-v1-scope)                                                                                                                                                                     |
| **2**  | Firebase        | Google Sign-In via Firebase Auth; local data attached to the account on first sign-in; sync to Firestore (one user, many devices, last write wins on `updatedAt`); photos to Firebase Storage; Crashlytics |
| **3**  | Features        | Tags (cuisine), price, search and filter, stats (top-rated, most visited)                                                                                                                                  |
| **4**  | Extras          | Places API autocomplete, shareable spot card image, home-screen widget                                                                                                                                     |

Out of scope: social features (friends, public feeds).

**Release**: the APK on GitHub Releases plus a demo video is enough until the app is fully polished. Publishing on the Play Store comes after that. New personal developer accounts must run a closed test with at least 12 testers for 14 days before going to production, so recruit testers early.
