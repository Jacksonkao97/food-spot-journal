# 0014. Suggest places from Overture Maps, not Google Places

- Status: Accepted, extended by [0015](0015-forgiving-place-search.md)
- Date: 2026-12-22

## Context

A new spot's name was filled in with the nearest food place in OpenStreetMap, from Photon. That fails in a shopping mall: GPS is tens of metres off indoors and doesn't know the floor, so one guess is usually wrong. A list with a search needs data that knows the shops in malls, and it has to stay free.

Food places within 100 m of the middle of seven malls around Kuala Lumpur (OpenStreetMap from 2026-03-31; Overture 2026-12-16, without the closed and doubtful ones the app skips):

| Mall           | OpenStreetMap | Overture Maps |
| -------------- | ------------- | ------------- |
| Pavilion KL    | 26            | 245           |
| Suria KLCC     | 17            | 120           |
| LaLaport BBCC  | 11            | 61            |
| Exchange TRX   | 6             | 61            |
| Mid Valley     | 4             | 152           |
| Sunway Pyramid | 4             | 157           |
| 1 Utama        | 1             | 100           |

- **Google Places** knows mall shops well, but needs billing turned on.
- **Overpass** (OpenStreetMap) asks apps not to use its public servers as a backend.
- **Overture Maps** is open data from Meta, Microsoft, Foursquare and others, mostly CDLA Permissive 2.0, free and without a key. It has no search API, but each monthly release has a public PMTiles archive that can be read one map tile at a time.

## Decision

- Read Overture's places tile around the pin, keep its food places in memory, and search them on the phone.
- Suggest a list, never fill in a guess.
- Photon stays as the backup when the tile can't be read.

## Consequences

- In a big mall the shop is rarely among the 6 shown, because dozens are within GPS error. Typing a few letters finds most of them. Of the 142 food places OpenStreetMap has in and right around these malls, 78% were also in Overture, 16% were among the first 6 with a simulated GPS error of about 25 m each way, and 74% were after typing three letters.
- The first lookup in an area downloads 0.5 to 3 MB. After that, searching is instant and sends nothing.
- Only the 2.4 km square is sent, not the exact location (the Photon backup does get the pin's coordinates).
- Overture publishes the archives to look at its data and promises nothing about them. If they go away, a small extract hosted by us would replace them.
- Some places are out of date or slightly misplaced, and floors aren't known.
