import { renderHook } from '@testing-library/react-native';
import * as ReactNative from 'react-native';

import type { ColorPalette, ColorToken } from './colors';
import { darkTheme, lightTheme, themes } from './theme';
import { useTheme } from './useTheme';

/** WCAG 2.x relative luminance of a #RRGGBB colour. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Foreground/background pairs the UI actually draws, with the WCAG AA minimum for each. */
const pairs: [fg: ColorToken, bg: ColorToken, min: number][] = [
  ['text', 'background', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'surfaceMuted', 4.5],
  ['textMuted', 'background', 4.5],
  ['textMuted', 'surface', 4.5],
  ['onPrimary', 'primary', 4.5],
  ['onPrimary', 'primaryRaised', 4.5], // stat boxes on the passport card
  ['onDanger', 'danger', 4.5],
  ['danger', 'background', 4.5], // error text
  ['danger', 'surface', 4.5], // error text in cards
  ['primary', 'surface', 4.5], // ghost button label, active tab
  ['primary', 'surfaceMuted', 3], // empty state icon
  // Stars are meaningful graphics, which need 3:1 (WCAG 1.4.11).
  ['star', 'surface', 3],
  ['star', 'background', 3],
  ['starEmpty', 'surface', 3],
  ['onCamera', 'camera', 4.5], // camera controls, permission and error text
  ['onInverseSurface', 'inverseSurface', 4.5], // snackbar message
  ['inversePrimary', 'inverseSurface', 4.5], // snackbar action
  ['onPrimarySoft', 'primarySoft', 4.5], // cluster counts, selected chips
  ['primary', 'primarySoft', 3], // icons on selected rows and badges
  ['secondary', 'background', 4.5], // "Regular" badge
  ['secondary', 'surface', 4.5],
  ['onAccent', 'accent', 4.5], // badges on photos
  ['onAccentSoft', 'accentSoft', 4.5], // "Regular" stat card
  ['secondary', 'accentSoft', 4.5], // "Regular" stat card value
  ['star', 'accentSoft', 3], // selected rating stars
  ['primary', 'background', 4.5], // links on the screen background
  ['onPrimarySoft', 'primarySoft', 4.5],
  ['onInverseSurface', 'inverseSurface', 4.5], // navy rating card
  ['tertiary', 'background', 4.5], // "Top Rated" badge
  ['success', 'surface', 3], // location found icon
  ['warning', 'surface', 3], // location off icon
  ['warning', 'background', 3],
];

describe.each(Object.values(themes))('$scheme theme', (theme) => {
  it.each(pairs)('%s on %s meets %d:1 contrast', (fg, bg, min) => {
    expect(contrast(theme.colors[fg], theme.colors[bg])).toBeGreaterThanOrEqual(min);
  });

  it('defines every colour as #RRGGBB, or #RRGGBBAA for scrims', () => {
    for (const [token, value] of Object.entries(theme.colors as ColorPalette)) {
      expect(value).toMatch(token.endsWith('Scrim') ? /^#[0-9A-F]{8}$/ : /^#[0-9A-F]{6}$/);
    }
  });
});

describe('useTheme', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['light', lightTheme],
    ['dark', darkTheme],
    [null, lightTheme],
  ] as const)(
    'returns the matching theme when the system scheme is %p',
    async (scheme, expected) => {
      jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue(scheme);

      const { result } = await renderHook(() => useTheme());

      expect(result.current).toBe(expected);
    },
  );
});
