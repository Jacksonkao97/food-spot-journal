# 0009. Testing strategy

- Status: Accepted
- Date: 2026-11-13

## Context

Tests and CI are a core part of what this portfolio app should demonstrate. Native modules such as expo-sqlite and the camera don't run in Jest.

## Decision

1. **Unit** (Jest, jest-expo): all pure logic in `src/lib`, such as distance, nearby-spot matching and location priority.
2. **Repository**: the real Drizzle schema and migrations run against **better-sqlite3** in Node, so database code is tested without a device.
3. **Component** (React Native Testing Library): key screens and the details form, with native modules mocked.
4. **E2E** (Maestro on an Android emulator): 2 or 3 critical flows, added once the capture flow is stable.

CI (GitHub Actions) runs typecheck, lint and tests on every pull request.

## Consequences

- Most logic is tested fast and without a phone.
- expo-sqlite and better-sqlite3 behave slightly differently; E2E tests catch what repository tests miss.
