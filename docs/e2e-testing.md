# End-to-end tests (Maestro)

Unit and screen tests (Jest + React Native Testing Library) cover almost everything, but they fake the camera, the gallery, the map and the database driver. [Maestro](https://maestro.dev/) flows drive the real Android app on an emulator to check that the pieces work together ([ADR 0009](./adr/0009-testing-strategy.md)).

## The flows

| Flow                             | What it proves                                                                                                         |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `.maestro/add-first-meal.yaml`   | New spot placed on the drawer's map → gallery photo → new spot saved → its marker is on the map                        |
| `.maestro/add-second-visit.yaml` | "Add another visit" with a photo that has no GPS → the spot's location fills in → the spot shows 2 visits, 4.5 average |
| `.maestro/delete-meal.yaml`      | Delete a meal from its page → "Meal deleted" → the Journal is empty → Undo brings it back                              |

`subflows/` holds the shared steps (fresh start with permissions granted, picking a photo, logging the first ramen). `media/` has the two test photos: `ramen.jpg` carries Shibuya GPS and a date in its EXIF, `gyoza.jpg` only a date. Android's photo picker hides the GPS.

Steps find things by the same accessible names the screen tests use (button labels, `aria-label`s), so they also check the app stays usable with a screen reader. `src/features/navigation/maestroFlows.test.ts` runs in Jest on every PR and fails when a flow looks for text the app no longer shows, or refers to a file that doesn't exist.

## Running them

**On EAS Workflows** (no emulator needed): `.eas/workflows/e2e-test-android.yml` builds the `e2e-test` profile (a debug-signed APK) and runs the flows. It needs the EAS project from [releasing.md](./releasing.md) step 1 and a paid Expo plan, because Maestro jobs aren't in the Free plan. It only runs by hand, since each run also uses one of the monthly builds:

```bash
npx eas-cli@latest workflow:run .eas/workflows/e2e-test-android.yml
```

**Locally**, with an Android emulator running and the Maestro CLI installed:

```bash
npx eas-cli@latest build --profile e2e-test --platform android --local   # or download one from EAS
adb install <the .apk>
maestro test .maestro/
```

## Notes

- The `e2e-test` profile is signed with a debug key, so add that key's SHA-1 to the Google Maps key's restrictions if you want map tiles in the run. Markers and taps work without tiles.
- On Android the gallery button opens the system photo picker, which doesn't show file names; `subflows/pick-photo.yaml` taps its first photo.
- `add-first-meal.yaml` taps the middle of the map to hit the marker: with one spot the map opens centred on it.
