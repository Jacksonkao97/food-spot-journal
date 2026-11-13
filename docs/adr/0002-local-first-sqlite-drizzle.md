# 0002. Local-first, with SQLite + Drizzle as the source of truth

- Status: Accepted
- Date: 2026-11-13

## Context

Food is often logged in places with poor signal. Cloud sync is wanted eventually (see [0003](./0003-firebase-as-phase-2-backend.md)), but not before the core app works. Queries like "spots within 50 m" and "entries for a spot" need a real query engine.

## Decision

Use **expo-sqlite** with **Drizzle ORM** as the on-device source of truth. Every row is sync-ready from day one:

- UUID text primary keys (no auto-increment, so IDs never collide across devices)
- `createdAt`, `updatedAt`
- `deletedAt` for soft delete
- `syncStatus` (`pending` | `synced`)

## Alternatives considered

- **Firestore offline cache as the local DB**: ties v1 to Firebase before it is needed, and the cache isn't designed to be a primary store.
- **AsyncStorage or MMKV with JSON**: no querying; breaks down for spatial and relational lookups.

## Consequences

- The app works fully offline.
- Drizzle gives typed queries and generated migrations; the same schema can run on better-sqlite3 in tests.
- Adding sync later is additive: a sync engine reads `syncStatus` and `updatedAt`, so no schema rewrite is needed.
