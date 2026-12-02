# Food Spot Journal

[![CI](https://github.com/Jacksonkao97/food-spot-journal/actions/workflows/ci.yml/badge.svg)](https://github.com/Jacksonkao97/food-spot-journal/actions/workflows/ci.yml)

Snap a photo of a meal, the app tags where you are, and every spot you've tried shows up on a map.

A local-first React Native (Expo) app built as a mobile development portfolio project.

> **Status:** planning complete, implementation starting. A demo GIF and install link will appear here once v1 ships.

## Highlights (planned for v1)

- Custom in-app camera, plus gallery import that reads GPS from photo EXIF
- Every meal grouped under a **Spot**, with nearby-spot suggestions when saving
- Clustered map of every spot you've tried
- Works fully offline: SQLite (Drizzle) on the device as the source of truth
- Strict TypeScript, tests in CI, documented architecture decisions

## Tech stack

Expo · Expo Router · TypeScript · expo-sqlite + Drizzle · TanStack Query · Zustand · react-hook-form + Zod · react-native-maps · Jest + React Native Testing Library · EAS Build · GitHub Actions. Firebase arrives in Phase 2.

## Getting started

Requirements: Node 22+ and the [Expo Go](https://expo.dev/go) app on an Android or iOS phone on the same Wi-Fi network as your computer.

```bash
npm install
npm run start:go   # starts Metro in Expo Go mode; scan the QR code with Expo Go
```

Everything built so far runs in Expo Go, so no Android Studio is needed. If your phone can't reach your computer (for example on a guest or office network), use `npx expo start --go --tunnel`.

### Development build (later)

Expo Go only ships a fixed set of native modules. Once the app needs one it doesn't include, it moves to a [development build](https://docs.expo.dev/develop/development-builds/introduction/): build it in the cloud with `npx eas-cli@latest build --profile development --platform android` (see [docs/releasing.md](docs/releasing.md)), install it on the phone, then use `npm start`. Local builds with `npm run android` need Android Studio.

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
