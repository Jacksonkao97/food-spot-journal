import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { Unbounded_600SemiBold, Unbounded_700Bold } from '@expo-google-fonts/unbounded';
import { useFonts } from 'expo-font';

import { displayFontFamilies, fontFamilies } from './tokens';

/**
 * Loads the DM Sans and Unbounded weights the type scale uses. Resolves to `true` once they are
 * ready, or once loading failed (the app then falls back to the system font).
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    [fontFamilies['400']]: DMSans_400Regular,
    [fontFamilies['500']]: DMSans_500Medium,
    [fontFamilies['600']]: DMSans_600SemiBold,
    [fontFamilies['700']]: DMSans_700Bold,
    [displayFontFamilies['600']]: Unbounded_600SemiBold,
    [displayFontFamilies['700']]: Unbounded_700Bold,
  });
  return loaded || error !== null;
}
