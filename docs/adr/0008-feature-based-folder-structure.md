# 0008. Feature-based folder structure with thin routes

- Status: Accepted
- Date: 2026-11-13

## Context

Expo Router uses file-based routing in `src/app`, like the Next.js App Router. The alternative to grouping by feature is grouping by type (`components/`, `hooks/`, `services/`, `stores/` at the top level).

## Decision

- `src/app` contains **routes only**. Each route file re-exports a screen from a feature folder.
- `src/features/<feature>/` holds everything for that feature: `components/`, `hooks/`, repository, Zod schema, screens and stores.
- Shared code lives in `src/ui`, `src/theme`, `src/db` and `src/lib`.

See [PLAN.md, section 7](../PLAN.md#7-folder-structure) for the full tree.

## Consequences

- Everything about a feature is in one place; adding sync or removing a feature touches one folder.
- No 40-file `hooks/` or `components/` folders as the app grows.
- Features must not reach into each other's internals; anything shared moves to `src/lib` or `src/ui`.
