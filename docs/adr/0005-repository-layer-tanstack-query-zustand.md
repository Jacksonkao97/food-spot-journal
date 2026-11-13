# 0005. Repository layer + TanStack Query + Zustand

- Status: Accepted
- Date: 2026-11-13

## Context

Screens need cached, reactive access to data that will later also come from the cloud. Some UI state, such as the half-finished capture draft, spans several screens. The developer already knows TanStack Query and Zustand.

## Decision

- **Screens → query hooks → repositories → Drizzle.** Screens never import the database.
- **TanStack Query** wraps repository calls (`useSpots`, `useSpot(id)`, `useCreateEntry`) and invalidates queries after mutations.
- **Zustand** holds client-only UI state, such as the capture-flow draft.
- Redux Toolkit was rejected as more ceremony than this app needs.

## Consequences

- When Firebase sync arrives, only repositories and the sync layer change; screens don't.
- Repositories are plain async functions that are easy to test against better-sqlite3.
- Cache invalidation after writes must be done deliberately in mutation hooks.
