/**
 * Semantic colour roles. Components use these names, never raw hex values,
 * so light and dark mode only differ here.
 */
export type ColorPalette = {
  /** Screen background. */
  background: string;
  /** Cards, sheets and other raised surfaces. */
  surface: string;
  /** Subtle fills: secondary buttons, chips, pressed rows. */
  surfaceMuted: string;
  /** Hairlines and outlines. */
  border: string;
  /** Primary text. */
  text: string;
  /** Secondary text: captions, metadata, placeholders. */
  textMuted: string;
  /** Brand colour for primary actions and highlights. */
  primary: string;
  /** Text and icons drawn on top of `primary`. */
  onPrimary: string;
  /** Destructive actions and errors. */
  danger: string;
  /** Text and icons drawn on top of `danger`. */
  onDanger: string;
  /** Filled rating star. */
  star: string;
  /** Empty rating star. */
  starEmpty: string;
  /** Drop shadows under raised elements (iOS; Android uses `elevation`). */
  shadow: string;
  /** Behind the live camera preview. Black in both modes, like a viewfinder. */
  camera: string;
  /** Text and icons drawn over the camera preview. */
  onCamera: string;
  /** Translucent fill behind controls over the camera preview (#RRGGBBAA). */
  cameraScrim: string;
  /** Snackbars: a surface that stands out from the screen behind it. */
  inverseSurface: string;
  /** Text drawn on `inverseSurface`. */
  onInverseSurface: string;
  /** Action labels on `inverseSurface` (a snackbar's "Undo"). */
  inversePrimary: string;
};

export type ColorToken = keyof ColorPalette;

/** Warm, food-friendly palette: tomato orange on cream. */
export const lightColors: ColorPalette = {
  background: '#FFFAF5',
  surface: '#FFFFFF',
  surfaceMuted: '#F4EBE3',
  border: '#E3D6CB',
  text: '#211A16',
  textMuted: '#6B5E55',
  primary: '#C2410C',
  onPrimary: '#FFFFFF',
  danger: '#B42318',
  onDanger: '#FFFFFF',
  star: '#B97A00',
  starEmpty: '#9C8B7F',
  shadow: '#000000',
  camera: '#000000',
  onCamera: '#FFFFFF',
  cameraScrim: '#00000073',
  inverseSurface: '#362F2B',
  onInverseSurface: '#F6EFEA',
  inversePrimary: '#FFB68F',
};

export const darkColors: ColorPalette = {
  background: '#14100E',
  surface: '#1F1A17',
  surfaceMuted: '#2B2420',
  border: '#3D342E',
  text: '#F6EFEA',
  textMuted: '#B5A89F',
  primary: '#FF8A4C',
  onPrimary: '#211A16',
  danger: '#FF7A70',
  onDanger: '#211A16',
  star: '#FFC233',
  starEmpty: '#7A6B62',
  shadow: '#000000',
  camera: '#000000',
  onCamera: '#FFFFFF',
  cameraScrim: '#00000073',
  inverseSurface: '#F6EFEA',
  onInverseSurface: '#211A16',
  inversePrimary: '#A8380A',
};
