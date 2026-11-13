# 0007. Plain StyleSheet with typed theme tokens

- Status: Accepted
- Date: 2026-11-13

## Context

Options were plain `StyleSheet`, NativeWind (Tailwind classes) and component kits like React Native Paper or Tamagui.

## Decision

Use React Native's `StyleSheet` with a small typed theme in `src/theme` (colour, spacing, radius, type scale; light and dark) and our own primitives in `src/ui` (`Text`, `Button`, `Card`, ...).

## Consequences

- Teaches React Native's layout model directly, with no styling dependency to fight during Expo upgrades.
- A small hand-built design system is itself portfolio material.
- More upfront work than adopting a kit.
