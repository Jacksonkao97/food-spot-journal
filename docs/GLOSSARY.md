# Glossary

The words this project uses for its domain. Code, UI copy and docs should use these terms consistently.

**Spot**
A named place where food was eaten, such as a restaurant, stall or café. A Spot has a location, a name and an optional address. It appears as one marker on the map. _Avoid:_ place, restaurant, location (in code).

**Entry**
One meal at a Spot: a photo, the dish name, a rating, notes and when it happened. A Spot has many Entries. Revisiting a Spot creates a new Entry, not a new Spot. _Avoid:_ post, log, review.

**Entry photo**
An image belonging to an Entry, stored as a resized copy in the app's own storage. v1 allows one per Entry.

**Visit count**
The number of non-deleted Entries at a Spot. Always derived, never stored.

**Average rating**
The mean rating of a Spot's non-deleted Entries. Always derived, never stored.

**Nearby spot**
An existing Spot within the matching radius (about 50 m) of a new Entry's location. Nearby spots are offered as suggestions when saving an Entry.

**Capture flow**
The full-screen flow from pressing the capture button to saving: camera or gallery → review → details → save.

**Capture location**
Where the meal was eaten, stored on the Entry. A manual pin wins, then EXIF GPS, then the device location when the photo was taken. If none of those is known, the picked Spot's location fills in, then where the phone is now.

**Soft delete**
Deleting sets `deletedAt` instead of removing the row, so the deletion can be synced to other devices in Phase 2.

**Sync status**
Whether a row has been pushed to the cloud: `pending` or `synced`. Unused in v1, but present from the start.
