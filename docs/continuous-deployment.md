# Continuous deployment

Pushing to GitHub ships the app, much like a web deploy ([ADR 0013](./adr/0013-continuous-deployment.md)). [EAS Workflows](https://docs.expo.dev/eas/workflows/get-started/) in `.eas/workflows/` publish the JavaScript over the air, and build a new APK only when native code changes.

| When                                    | Workflow                | What happens                                                                                      |
| --------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------- |
| Pull request to `main`                  | `preview-update.yml`    | Publishes an update to the `preview` channel and comments on the PR with a QR code                |
| Pull request that changes native code   | `development-build.yml` | Also builds a new development APK, if none matches the PR's fingerprint, and comments with a link |
| Push to `main`                          | `production-update.yml` | Publishes an update to the `production` channel                                                   |
| Push to `main` that changes native code | `production-build.yml`  | Also builds a new release APK (`production-apk`), if none matches the fingerprint                 |

Everything is Android only for now: there is no iPhone build to send updates to.

GitHub Actions still runs typecheck, lint and tests on every pull request (`.github/workflows/ci.yml`). The two run side by side: a preview can be published before the checks finish. **Merging is what ships to production, so wait for green checks before you merge.**

## One-time setup

1. **Google Maps key.** If you haven't yet, add it to all three EAS environments ([google-maps-key.md](./google-maps-key.md) step 3), with the same value in each. The key is part of the fingerprint, so adding it later means building again.
2. **First builds**, by hand, from an up-to-date `main`:

   ```bash
   npm install
   npx eas-cli@latest login
   npx eas-cli@latest build --platform android --profile development
   npx eas-cli@latest build --platform android --profile production-apk
   ```

   Say yes when the first one offers to generate a keystore. Open the link each prints on the phone to install it. The development build opens pull requests; the release APK follows `main`.

3. **Link the repository.** On expo.dev, open the project's [GitHub settings](https://expo.dev/accounts/jacksonkaos-team/projects/food-spot-journal/github), install the Expo GitHub App and pick this repository. The workflows run from the next push or pull request on.

Both builds are the same app to Android, so the phone holds one at a time: installing one replaces the other. If Android refuses because the installed version is newer, the old app has to be uninstalled first, which deletes the journal on that phone.

## Testing a pull request

Scan the QR code in the PR comment with the phone's camera; it opens in the development build. Or open the development build, log in under **Extensions**, and pick the update from the `preview` branch. Updates are named after their PR.

If the PR has a comment with a new development build, install that first. An update only opens in a build with the same fingerprint.

## Getting production updates

The release APK checks for an update when it starts, downloads it in the background and uses it from the next start. So close the app fully and open it again, up to twice, to see a change.

To undo a bad update, revert the commit on `main`, or run `npx eas-cli@latest update:rollback`.

## Building by hand

From the [Workflows page](https://expo.dev/accounts/jacksonkaos-team/projects/food-spot-journal/workflows), or:

```bash
npx eas-cli@latest workflow:run .eas/workflows/development-build.yml
npx eas-cli@latest workflow:run .eas/workflows/production-build.yml
```

These always build. Do this after changing a build profile in `eas.json` or an EAS environment variable, which the automatic builds don't notice.

## What counts as a native change

The app's runtime version is its [fingerprint](https://docs.expo.dev/versions/latest/sdk/fingerprint/): a hash of the native packages, the app config and the icons. Adding or upgrading a package with native code, changing a permission or the app name, or upgrading Expo changes it. Editing screens, styles, tests, npm scripts or the version number doesn't. `fingerprint.config.js` sets what is left out.

To compare two commits, run `npx expo-updates fingerprint:generate --platform android` on each.

## Staying on the free plan

Expo's [Free plan](https://expo.dev/pricing) has 60 CI minutes and 15 Android builds a month. It never charges for going over: things stop until the 1st.

- **CI minutes** go to updates and fingerprints. Build jobs don't use them. Changes to docs and tests alone start nothing, and a new push to a PR cancels the run before it.
- **Builds:** a native change usually takes two, one for the PR and one for `main`. A `v*` release tag takes one more.
- The Maestro end-to-end tests need a paid plan on EAS, so that workflow only runs by hand ([e2e-testing.md](./e2e-testing.md)).

See what is left under [Billing → Usage](https://expo.dev/accounts/jacksonkaos-team/settings/billing).
