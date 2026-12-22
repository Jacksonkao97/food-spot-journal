# Building and releasing

The app builds in the cloud with [EAS Build](https://docs.expo.dev/build/introduction/), so no Android Studio or Xcode is needed. `eas.json` has these profiles. Most days you don't build at all: merging to `main` ships the JavaScript over the air ([continuous-deployment.md](./continuous-deployment.md)).

| Profile          | What it makes                                                                      | Use it for                                                 |
| ---------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `development`    | Android APK / iOS simulator build with `expo-dev-client`                           | Day-to-day work with `npm start` once Expo Go isn't enough |
| `preview`        | Release-mode Android APK, installable from a link; gets updates from pull requests | Trying unmerged work in the real app                       |
| `production-apk` | `production` as an installable APK; gets updates from `main`                       | Your phone; the APK on GitHub Releases                     |
| `production`     | Android App Bundle (AAB), version code bumped by EAS                               | The Play Store, later                                      |

Each profile reads EAS environment variables from the environment of the same name, which is where the Google Maps key lives.

## One-time setup

1. **EAS project (done).** The project is [food-spot-journal on expo.dev](https://expo.dev/accounts/jacksonkaos-team/projects/food-spot-journal), owned by the `jacksonkaos-team` account. Its id and owner are set in `app.config.ts`, so you only need to sign in once on your machine:

   ```bash
   npx eas-cli@latest login
   ```

   Your Expo user has to be a member of `jacksonkaos-team` (it is, as the owner).

2. **Add the Google Maps key** to all three environments, following [google-maps-key.md](./google-maps-key.md) step 3. Without it the map is blank in every build (Expo Go is unaffected).

3. **Let GitHub Actions build.** Create an access token at [expo.dev → Account settings → Access tokens](https://expo.dev/settings/access-tokens) and save it as the repository secret `EXPO_TOKEN` (GitHub → Settings → Secrets and variables → Actions).

4. **First build, by hand.** The first Android build creates the signing keystore on EAS, which needs one interactive answer:

   ```bash
   npx eas-cli@latest build --platform android --profile production-apk
   ```

   Then add the keystore's SHA-1 to the Maps key restrictions (google-maps-key.md step 2).

## Day to day

- Development build: `npx eas-cli@latest build --profile development --platform android`, install it from the link EAS prints, then `npm start`.
- Preview APK for yourself: `npx eas-cli@latest build --profile preview --platform android`.

## Releasing a version

1. Bump `version` in `app.config.ts` if it changed, merge to `main`.
2. Tag and push:

   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```

3. The **Release** workflow (`.github/workflows/release.yml`) builds the `production-apk` profile on EAS, then publishes a GitHub Release named after the tag with `food-spot-journal-v1.0.0.apk` attached and notes generated from the merged PRs. It takes about 15 minutes. To retry a failed run for an existing tag, run the workflow by hand from the Actions tab and enter the tag.

Installing the APK on Android needs "Install unknown apps" allowed for the browser or file manager that opens it.
