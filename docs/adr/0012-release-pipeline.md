# 0012. Release by tag: GitHub Actions builds on EAS and publishes the APK

- Status: Accepted
- Date: 2026-12-02

## Context

v1 ships as an APK on GitHub Releases (PLAN section 10), not on the Play Store yet. Builds run on EAS (ADR 0001). Releasing should be one step and leave a record of what was built from which commit.

## Decision

- `eas.json` profiles: `development` (dev client), `preview` (release-mode APK), `production` (AAB with remote version codes), and `e2e-test` (debug-signed APK for Maestro).
- Pushing a `v*` tag runs `.github/workflows/release.yml`: it builds the `preview` profile on EAS from that tag, downloads the APK and creates a GitHub Release with it attached and notes generated from merged PRs.
- End-to-end tests run on EAS Workflows (`.eas/workflows/e2e-test-android.yml`), where the emulator is, rather than on GitHub's runners.

## Consequences

- A release is `git tag v1.x.y && git push --tags`; the APK on the release page always matches its tag.
- Needs an `EXPO_TOKEN` secret and the EAS project id in `app.config.ts` (docs/releasing.md).
- Each release uses one EAS build from the free monthly allowance.
- The signing keystore lives on EAS. Moving to the Play Store later adds Play App Signing on top.
