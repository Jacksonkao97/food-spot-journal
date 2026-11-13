# Food Spot Journal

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

## Docs

- [Plan](docs/PLAN.md): goals, scope, architecture, data model, folder structure, roadmap
- [Architecture decision records](docs/adr/README.md)
- [Glossary](docs/GLOSSARY.md)
