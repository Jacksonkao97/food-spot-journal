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

Requirements: Node 22+, Android Studio (SDK + platform tools) for local Android builds, and a Pixel with USB debugging on (or an emulator).

```bash
npm install
npm run android   # builds the dev client, installs it on the connected device and starts Metro
```

After the first build, `npm start` is enough until a native dependency changes. This app uses a [development build](https://docs.expo.dev/develop/development-builds/introduction/), not Expo Go.

| Script                    | What it does                                        |
| ------------------------- | --------------------------------------------------- |
| `npm start`               | Start Metro for the installed dev client            |
| `npm run android` / `ios` | Build and install the dev client locally            |
| `npm run typecheck`       | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |
| `npm run lint`            | ESLint (eslint-config-expo) including Prettier      |
| `npm run format`          | Format everything with Prettier                     |
| `npm test`                | Jest (jest-expo) with React Native Testing Library  |
| `npm run test:watch`      | Jest in watch mode                                  |

CI runs typecheck, lint and tests on every pull request and on `main` ([workflow](.github/workflows/ci.yml)). Tests sit next to the code they cover as `*.test.ts(x)`.

## Docs

- [Plan](docs/PLAN.md): goals, scope, architecture, data model, folder structure, roadmap
- [Architecture decision records](docs/adr/README.md)
- [Glossary](docs/GLOSSARY.md)
