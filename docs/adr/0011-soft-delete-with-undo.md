# 0011. Soft delete, undone by the deletion's timestamp

- Status: Accepted
- Date: 2026-12-02

## Context

Every row already has `deletedAt` (ADR 0002) so deletions can sync in Phase 2. Deleting a spot also deletes its entries and photos. Users expect an **Undo** after a delete, and undo must not bring back rows that were deleted separately before (an entry deleted last week shouldn't reappear when its spot's deletion is undone).

## Decision

- `softDelete` stamps every row it deletes (the spot, its entries, their photos) with **one** timestamp in one transaction, and returns it as a `Deletion` (`{ deletedAt }`).
- `restore(id, deletion)` clears `deletedAt` only on rows carrying exactly that timestamp, also in one transaction. A restored entry needs its spot to be active.
- The delete hooks resolve to `{ undo }`, a closure over the repositories and the query client only, so the app-wide snackbar can call it after the screen that deleted has closed.

## Consequences

- Undo is exact without an undo log or extra columns, and works the same for one entry or a whole spot.
- Restores mark rows `pending` again, so Phase 2 sync sees an undo as an ordinary update (last write wins on `updatedAt`).
- Photo files are kept for soft-deleted rows; a later purge (Phase 2) removes them once the deletion has synced.
- Two deletions in the same millisecond would share a stamp. Deletes come from taps, so that can't happen in practice.
