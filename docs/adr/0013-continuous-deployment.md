# 0013. Ship JavaScript with EAS Update, build only on native changes

- Status: Accepted
- Date: 2026-12-22

## Context

Trying a change on a phone took a build or a computer running Metro, and a release needed a tag (ADR 0012). Most changes are JavaScript only. The Expo Free plan has 60 CI minutes and 15 Android builds a month.

## Decision

- **EAS Workflows** publish an EAS Update for every pull request (`preview` channel) and every push to `main` (`production` channel).
- The runtime version is the **fingerprint** policy, so an update can't reach a build with different native code.
- A build runs only when no build has the current fingerprint, or by hand. Path filters keep even the fingerprint job from running on JavaScript-only changes.
- A `production-apk` profile (production settings, installable APK) is what `main` builds and what tagged GitHub Releases attach. The `preview` profile listens to the `preview` channel, so releasing it would send unmerged PRs to people who installed a release.
- The Maestro workflow runs by hand only: it used a build per pull request, and Maestro jobs aren't in the Free plan.
- Android only, until there is an iPhone build.

## Consequences

- Merging to `main` changes the app on installed phones without a tag. Tags still make GitHub Releases.
- GitHub can't enforce the CI checks before a merge on a private repository with a free account, so waiting for them is a habit, not a rule.
- An EAS environment variable read in `app.config.ts` is part of the fingerprint. It needs the same value in every environment, or preview updates don't match the builds.
- How to use it: [continuous-deployment.md](../continuous-deployment.md).
