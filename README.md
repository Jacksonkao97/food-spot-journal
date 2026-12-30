# Food Spot Journal

[![CI](https://github.com/Jacksonkao97/food-spot-journal/actions/workflows/ci.yml/badge.svg)](https://github.com/Jacksonkao97/food-spot-journal/actions/workflows/ci.yml)

Snap a photo of a meal, the app tags where you are, and every spot you've tried shows up on a map.

A local-first React Native (Expo) app built as a mobile development portfolio project.

> **Status:** v1 feature-complete. Each version tag publishes an installable APK on [Releases](https://github.com/Jacksonkao97/food-spot-journal/releases); you can also run it in Expo Go (below).

<!-- Demo GIF and screenshots go here: docs/media/demo.gif and docs/media/*.png, recorded on a Pixel. -->

## Features

- **Passport**: your food passport on the home screen (spots, meals, regulars, average rating) and the last few days as photo tiles.
- **Add a meal**: the + button opens a drawer with two buttons, take a photo or pick one from the gallery. The drawer then shows a small map to drag under the pin, finds the spot's name (or lets you type it, or choose a spot you've been to), and takes a rating, and a dish if you like. Notes and the address can be edited afterwards.
- **Location**: tagged automatically (photo EXIF, else the phone), and fixed by dragging the map. On Android the gallery asks for photo access first, because Android hides where photos were taken without it.
- **Spots**: every meal belongs to a spot. Saving suggests logged spots within 50 m, or names a new one with its address looked up for you. A spot's page has its photos, average rating, days since your last visit, every visit, and "Add another visit".
- **Map**: every spot as a photo pin with its visit count, clustered when zoomed out, with search, filters (regulars, top rated, not back lately) and directions.
- **Journal**: a month calendar of meal photos, or a list with day headings.
- **You**: your passport card, totals, best streak and regulars.
- **Edit and delete**: edit anything, move a meal to another spot, delete with **Undo**.
- **Offline-first**: SQLite on the device (Drizzle ORM) is the source of truth, so everything works without a network. Only maps, addresses and suggested place names need one. Names come from [Overture Maps](https://docs.overturemaps.org/attribution), with [OpenStreetMap](https://www.openstreetmap.org/copyright) data through Photon as the backup, and stay on the phone for a month.
- **Polish**: the "Food Passport" look (Unbounded and DM Sans, cobalt and coral), light and dark themes (including the maps), accessible labels on every control, and clear states for empty lists, denied permissions and crashes.

## Architecture

```mermaid
flowchart TB
  subgraph UI["UI · src/app (routes) → src/features/*/…Screen.tsx"]
    Screens["Screens + components<br/>StyleSheet + theme tokens"]
    Forms["Forms<br/>react-hook-form + Zod"]
  end
  subgraph State["State"]
    Hooks["Query hooks · TanStack Query<br/>(src/features/*/hooks)"]
    Draft["Capture draft · Zustand<br/>(photo, location, target spot)"]
    Snackbar["Snackbar · Zustand"]
  end
  subgraph Data["Data"]
    Repos["Repositories<br/>spots · entries (Zod in, domain objects out)"]
    DB[("expo-sqlite + Drizzle<br/>migrations on start")]
    Files[("Photos<br/>app documents/photos")]
  end
  subgraph Native["Device"]
    Camera["expo-camera · expo-image-picker"]
    Location["expo-location"]
    Maps["react-native-maps + supercluster"]
  end

  Screens --> Hooks --> Repos --> DB
  Screens --> Forms
  Screens --> Draft
  Screens --> Snackbar
  Screens --> Maps
  Draft --> Camera
  Draft --> Location
  Hooks -. save .-> Files
```

- **Routes are thin.** Every file in `src/app` is a one-line re-export of a screen in `src/features` (a test enforces it), so all logic is in feature folders.
- **Screens never touch the database.** Screen → query hook → repository → Drizzle. Each mutation refreshes the spot and entry queries.
- **Zod schemas are the domain types**, shared by forms, repositories and (in Phase 2) sync.
- **Pure logic in `src/lib`** (distance, nearby spots, location priority, clustering, EXIF, timeline grouping) has 100% test coverage.
- Decisions and their trade-offs are written up as [ADRs](docs/adr/README.md).

```
src/
  app/        routes (one-line re-exports)
  features/   capture, map, journal, spots, entries, photos, navigation, settings
  data/       repositories factory, query keys, providers
  db/         Drizzle schema, migrations, test database
  lib/        pure, fully tested helpers
  theme/      colour, spacing and type tokens; light + dark
  ui/         primitives: Screen, Text, Button, Card, TextField, AppBar, Chip, RatingStars, snackbar…
```

## Testing

| Layer      | Tools                                                                         |
| ---------- | ----------------------------------------------------------------------------- |
| Unit       | Jest (jest-expo) for `src/lib`, schemas and stores                            |
| Repository | Real Drizzle schema and migrations on in-memory **better-sqlite3**            |
| Screen     | React Native Testing Library + `renderRouter`, with real repositories         |
| End-to-end | [Maestro](docs/e2e-testing.md) flows on an Android emulator via EAS Workflows |

GitHub Actions runs typecheck, lint (with Prettier), the full Jest suite with coverage, and a schema/migration drift check on every pull request. EAS Workflows publish each pull request and every push to `main` over the air ([how](docs/continuous-deployment.md)).

## Tech stack

Expo · Expo Router · TypeScript · expo-sqlite + Drizzle · TanStack Query · Zustand · react-hook-form + Zod · react-native-maps · Jest + React Native Testing Library · EAS Build, Update and Workflows · GitHub Actions. Firebase arrives in Phase 2.

## Getting started

Requirements: Node 22+ and the [Expo Go](https://expo.dev/go) app on an Android or iOS phone on the same Wi-Fi network as your computer.

```bash
npm install
npm run start:go   # starts Metro in Expo Go mode; scan the QR code with Expo Go
```

Every v1 feature runs in Expo Go, so no Android Studio is needed. If your phone can't reach your computer (for example on a guest or office network), use `npx expo start --go --tunnel`.

### Development build

Expo Go only ships a fixed set of native modules, and uses its own Maps key, icon and splash screen. For the real thing, use a [development build](https://docs.expo.dev/develop/development-builds/introduction/): build it in the cloud with `npx eas-cli@latest build --profile development --platform android` (see [docs/releasing.md](docs/releasing.md)), install it on the phone, then use `npm start`. Local builds with `npm run android` need Android Studio.

Development and release builds need a Google Maps API key for the map on Android (Expo Go doesn't). Copy `.env.example` to `.env.local` and follow [docs/google-maps-key.md](docs/google-maps-key.md) to create and restrict one.

### Scripts

| Script                    | What it does                                        |
| ------------------------- | --------------------------------------------------- |
| `npm run start:go`        | Start Metro for Expo Go                             |
| `npm start`               | Start Metro for an installed development build      |
| `npm run android` / `ios` | Build and install the dev client locally            |
| `npm run typecheck`       | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |
| `npm run lint`            | ESLint (eslint-config-expo) including Prettier      |
| `npm run format`          | Format everything with Prettier                     |
| `npm test`                | Jest (jest-expo) with React Native Testing Library  |
| `npm run test:watch`      | Jest in watch mode                                  |
| `npm run test:coverage`   | Jest with coverage (100% required for `src/lib`)    |
| `npm run db:generate`     | Generate a SQL migration after editing the schema   |

CI runs typecheck, lint and tests on every pull request and on `main` ([workflow](.github/workflows/ci.yml)). Tests sit next to the code they cover as `*.test.ts(x)`.

## Docs

- [Plan](docs/PLAN.md): goals, scope, architecture, data model, folder structure, roadmap
- [Architecture decision records](docs/adr/README.md)
- [Glossary](docs/GLOSSARY.md)
- [Google Maps API key](docs/google-maps-key.md): creating, restricting and supplying the Android key
- [Continuous deployment](docs/continuous-deployment.md): how pull requests and `main` reach your phone
- [Building and releasing](docs/releasing.md): EAS profiles, and how a `v*` tag becomes a GitHub Release with the APK
- [End-to-end tests](docs/e2e-testing.md): the Maestro flows and how to run them
- [Codebase tour](docs/codebase-tour.md): a reading order for learning the code
- [AGENTS.md](AGENTS.md): conventions for working in the codebase, feature by feature
