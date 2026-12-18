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
  /** Tinted fill for selected chips and rows, icon badges. */
  primarySoft: string;
  /** Text and icons drawn on top of `primarySoft`. */
  onPrimarySoft: string;
  /** Warm accent (terracotta): badges and highlights. */
  secondary: string;
  /** Fresh accent (sage): badges and highlights. */
  tertiary: string;
  /** Positive status, such as a location that was found. */
  success: string;
  /** Pending or attention status, such as location being off. */
  warning: string;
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

/**
 * Breeze, the BiteJournal design system from Stitch. The design is dark-first;
 * the light palette keeps the same roles and accents, darkened where needed for contrast.
 */
export const lightColors: ColorPalette = {
  background: '#F5F6F8',
  surface: '#FFFFFF',
  surfaceMuted: '#ECEEF1',
  border: '#DADDE2',
  text: '#101112',
  textMuted: '#5B5F66',
  primary: '#1F66D9',
  onPrimary: '#FFFFFF',
  primarySoft: '#DCE8FD',
  onPrimarySoft: '#0F2C5C',
  secondary: '#B04E22',
  tertiary: '#2E7D46',
  success: '#23803F',
  warning: '#9A5B00',
  danger: '#C2312B',
  onDanger: '#FFFFFF',
  star: '#C25A28',
  starEmpty: '#8C9097',
  shadow: '#000000',
  camera: '#000000',
  onCamera: '#FFFFFF',
  cameraScrim: '#00000073',
  inverseSurface: '#252628',
  onInverseSurface: '#F5F6F8',
  inversePrimary: '#8AB6FF',
};

export const darkColors: ColorPalette = {
  background: '#101112',
  surface: '#1C1D1E',
  surfaceMuted: '#252628',
  border: '#313336',
  text: '#F5F6F8',
  textMuted: '#A9ABAF',
  primary: '#3B86FF',
  onPrimary: '#101112',
  primarySoft: '#1E304F',
  onPrimarySoft: '#F5F6F8',
  secondary: '#E99366',
  tertiary: '#77CC90',
  success: '#60CB7C',
  warning: '#F5B34C',
  danger: '#F86F69',
  onDanger: '#101112',
  star: '#E99366',
  starEmpty: '#7E8186',
  shadow: '#000000',
  camera: '#000000',
  onCamera: '#FFFFFF',
  cameraScrim: '#00000073',
  inverseSurface: '#E7E8EB',
  onInverseSurface: '#101112',
  inversePrimary: '#1F5FCC',
};
