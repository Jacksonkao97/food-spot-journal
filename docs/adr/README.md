# Architecture decision records

Each record captures one significant decision: the context, what we chose, and what it costs us. Records are never edited to change a decision. A new record supersedes the old one instead.

| #                                                         | Decision                                                   | Status   |
| --------------------------------------------------------- | ---------------------------------------------------------- | -------- |
| [0001](./0001-expo-with-dev-builds.md)                    | Use Expo with dev builds, not bare React Native CLI        | Accepted |
| [0002](./0002-local-first-sqlite-drizzle.md)              | Local-first, with SQLite + Drizzle as the source of truth  | Accepted |
| [0003](./0003-firebase-as-phase-2-backend.md)             | Firebase as the Phase 2 backend                            | Accepted |
| [0004](./0004-spot-entry-domain-model.md)                 | Model the domain as Spots that have many Entries           | Accepted |
| [0005](./0005-repository-layer-tanstack-query-zustand.md) | Repository layer + TanStack Query + Zustand                | Accepted |
| [0006](./0006-react-native-maps.md)                       | react-native-maps with supercluster                        | Accepted |
| [0007](./0007-stylesheet-and-theme-tokens.md)             | Plain StyleSheet with typed theme tokens                   | Accepted |
| [0008](./0008-feature-based-folder-structure.md)          | Feature-based folder structure with thin routes            | Accepted |
| [0009](./0009-testing-strategy.md)                        | Testing strategy                                           | Accepted |
| [0010](./0010-photo-storage.md)                           | Store resized photo copies in the app's own storage        | Accepted |
| [0011](./0011-soft-delete-with-undo.md)                   | Soft delete, undone by the deletion's timestamp            | Accepted |
| [0012](./0012-release-pipeline.md)                        | Release by tag: GitHub Actions builds on EAS               | Accepted |
| [0013](./0013-continuous-deployment.md)                   | Ship JavaScript with EAS Update, build on native changes   | Accepted |
| [0014](./0014-open-place-data.md)                         | Suggest places from Overture Maps, not Google Places       | Accepted |
| [0015](./0015-forgiving-place-search.md)                  | Search open places forgivingly, and keep them on the phone | Accepted |

## Template

```md
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN
- Date: YYYY-MM-DD

## Context

## Decision

## Consequences
```
