import {
  Figtree_400Regular,
  Figtree_600SemiBold,
  Figtree_700Bold,
  useFonts,
} from '@expo-google-fonts/figtree';

import { fontFamilies } from './tokens';

/**
 * Loads the Figtree weights the type scale uses. Resolves to `true` once they are
 * ready, or once loading failed (the app then falls back to the system font).
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    [fontFamilies['400']]: Figtree_400Regular,
    [fontFamilies['600']]: Figtree_600SemiBold,
    [fontFamilies['700']]: Figtree_700Bold,
  });
  return loaded || error !== null;
}
