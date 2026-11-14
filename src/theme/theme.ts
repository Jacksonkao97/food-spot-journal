import { darkColors, lightColors, type ColorPalette } from './colors';
import { minTouchTarget, radius, spacing, typography } from './tokens';

export type ColorSchemeName = 'light' | 'dark';

export type Theme = {
  scheme: ColorSchemeName;
  colors: ColorPalette;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  minTouchTarget: number;
};

const shared = { spacing, radius, typography, minTouchTarget } as const;

export const lightTheme: Theme = { scheme: 'light', colors: lightColors, ...shared };
export const darkTheme: Theme = { scheme: 'dark', colors: darkColors, ...shared };

export const themes: Record<ColorSchemeName, Theme> = { light: lightTheme, dark: darkTheme };
