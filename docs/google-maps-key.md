# Google Maps API key

The map uses Google Maps on Android ([ADR 0006](./adr/0006-react-native-maps.md)). **Expo Go brings its own key**, so nothing here is needed to try the app in Expo Go. Development, preview and release builds need the app's own key, or the map stays blank (grey tiles with a Google logo).

iOS uses Apple Maps and needs no key.

The key is never committed. `app.config.ts` reads it from the `GOOGLE_MAPS_ANDROID_API_KEY` environment variable, which comes from:

- `.env.local` (git-ignored) for local builds such as `npm run android` and `npx expo prebuild`;
- an EAS environment variable for cloud builds with `eas build`.

An EAS build without the key prints a warning.

## 1. Create the key

1. Open the [Google Cloud console](https://console.cloud.google.com/) and pick a project. The Firebase project for Phase 2 is a good home for it.
2. Go to **APIs & Services → Library**, search for **Maps SDK for Android** and click **Enable**. Google asks for a billing account on the project; loading maps in an Android app costs nothing, but set a budget alert under **Billing → Budgets & alerts** for peace of mind.
3. Go to **APIs & Services → Credentials → Create credentials → API key** and copy the key.

## 2. Restrict the key

Open the new key under **Credentials**:

1. **API restrictions** → **Restrict key** → tick only **Maps SDK for Android**.
2. **Application restrictions** → **Android apps** → **Add** one row per signing certificate, each with package name `io.github.jacksonkao97.foodspotjournal` and that certificate's SHA-1 fingerprint:
   - **EAS builds** (development and preview): run `npx eas-cli@latest credentials --platform android`, pick a build profile, and copy the **SHA1 Fingerprint** of the keystore. The keystore exists after the first `eas build` ([releasing.md](./releasing.md) step 4).
   - **Local builds** (`npm run android`): the debug keystore. Print its fingerprint with
     `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android`.
   - **Play Store** (later): the app signing key's SHA-1 from Play Console → **Test and release → App integrity**.
3. **Save**. Changes can take a few minutes to apply.

Until you have a fingerprint, the API restriction alone is fine; add the Android app restriction as soon as you have one.

## 3. Give the key to the builds

Local builds: create `.env.local` in the project root (it is git-ignored):

```bash
GOOGLE_MAPS_ANDROID_API_KEY=your-key-here
```

EAS builds (once the project is linked to EAS, [releasing.md](./releasing.md) step 1):

```bash
npx eas-cli@latest env:create --name GOOGLE_MAPS_ANDROID_API_KEY --value your-key-here \
  --environment development --environment preview --environment production \
  --visibility sensitive
```

The key ends up inside the APK, as every Android Maps key does; the restrictions above are what protect it.

## 4. Check it works

Build and install a development build, open the Map tab, and look for map tiles. If the map stays blank, run `adb logcat | grep -i "maps\|API key"`: an `Authorization failure` line means the package name or SHA-1 fingerprint in the key's restrictions doesn't match the build.
