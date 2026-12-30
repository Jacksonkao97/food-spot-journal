# 0015. Search open places forgivingly, and keep them on the phone

- Status: Accepted
- Date: 2026-12-29
- Builds on [0014](0014-open-place-data.md)

## Context

After a week of use, typing a name often found nothing, and then no nearby shops were offered either. We compared 574 food places that OpenStreetMap has in 13 areas (Kuala Lumpur, Selangor, Penang, Johor Bahru) with Overture's tiles, with a simulated GPS error of about 25 m each way:

| What the user does            | Found before | Found now |
| ----------------------------- | ------------ | --------- |
| Types the full name           | 50%          | 70%       |
| ... with one typing mistake   | 3%           | 66%       |
| ... with the area's name too  | 2%           | 62%       |
| Types nothing, first 6 places | 40%          | 39%       |
| Types nothing, whole list     | (6 at most)  | 60%       |

71% of them are in Overture at all, so the search was the weak part: it wanted the typed text letter for letter ("old town" missed "OldTown", "Restoran Sing Li" missed "Sing Li Restaurant"). It also skipped every place that Overture doesn't file under food, and a failed download looked the same as an empty area.

## Decision

- Match by words in any order, ignore spaces and words like "restaurant", and forgive a typing mistake or two (`nameMatch.ts`). Search every named place, food first.
- When nothing fits, offer the places nearby, under a line that says so.
- Before typing, offer the nearest food places up to 1 km away, 6 at first and up to 24 behind "More".
- When Overture has no sure match, ask Photon once by name, after the user stops typing. Its public server is for "very occasional searches", so it is never asked on every key press.
- Start loading when the add drawer opens, and keep each tile on the phone for a month. Ask Photon too when the tile takes over 4 seconds, and offer "Try again" when everything fails.

## Consequences

- About 3 in 10 food places are still missing from Overture. Photon finds some of them.
- Opening the drawer in a new area downloads a tile even when no meal is added.
- A name search sends the typed name and the pin's location to Photon.
- A search goes through up to 10,000 names, so the list may follow the typing by a moment; the field doesn't wait for it.
