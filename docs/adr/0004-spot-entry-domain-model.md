# 0004. Model the domain as Spots that have many Entries

- Status: Accepted
- Date: 2026-11-13

## Context

A journal of raw GPS pins gives one marker per photo. Revisits to the same restaurant would scatter and the map would carry no meaning. Grouping visits by place makes history, ratings and stats possible.

## Decision

- A **Spot** is a named place. An **Entry** is one meal at a Spot. A Spot has many Entries. See the [glossary](../GLOSSARY.md).
- When saving an Entry, suggest existing Spots within about 50 m of the capture location, or create a new named Spot.
- Photos live in a separate `entry_photos` table. v1 UI allows one per Entry.
- A Spot's visit count and average rating are derived, never stored.
- Places API autocomplete is deferred to Phase 4.

## Consequences

- One marker per place on the map; Spot detail shows the full history.
- Multiple photos per Entry later is a UI change, not a migration.
- Deriving aggregates avoids stale counters, at the cost of an aggregate query (cheap at journal scale).
