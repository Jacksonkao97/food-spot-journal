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
  /** A lighter step of `primary` for boxes drawn on a `primary` card. */
  primaryRaised: string;
  /** Tinted fill for selected chips and rows, icon badges. */
  primarySoft: string;
  /** Text and icons drawn on top of `primarySoft`. */
  onPrimarySoft: string;
  /** Warm accent text (coral): "Regular" and "New" labels, highlighted figures. */
  secondary: string;
  /** Coral fill for badges drawn over photos ("New spot", "Visit ×3"). */
  accent: string;
  /** Text drawn on top of `accent`. */
  onAccent: string;
  /** Soft coral fill: the "Regular" stat card, selected stars. */
  accentSoft: string;
  /** Text drawn on top of `accentSoft`. */
  onAccentSoft: string;
  /** Fresh accent (green): badges and highlights. */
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
  /** Translucent fill behind sheets and dialogs (#RRGGBBAA). */
  sheetScrim: string;
  /** Translucent dark fill behind labels drawn on photos (#RRGGBBAA). */
  photoScrim: string;
  /** Snackbars and the navy rating card: a surface that stands out from the screen behind it. */
  inverseSurface: string;
  /** Text drawn on `inverseSurface`. */
  onInverseSurface: string;
  /** Action labels on `inverseSurface` (a snackbar's "Undo"). */
  inversePrimary: string;
};

export type ColorToken = keyof ColorPalette;

/**
 * Food Passport (design direction 3): cool paper background, navy ink, cobalt for actions
 * and coral for the "you keep coming back" moments. Dark mode keeps the same roles.
 */
export const lightColors: ColorPalette = {
  background: '#EEF1F7',
  surface: '#FFFFFF',
  surfaceMuted: '#E4E8F2',
  border: '#D5DAE6',
  text: '#101733',
  textMuted: '#5A6280',
  primary: '#2D4BE0',
  onPrimary: '#FFFFFF',
  primaryRaised: '#4562E6',
  primarySoft: '#DFE5FB',
  onPrimarySoft: '#1B2C8F',
  secondary: '#B8361C',
  accent: '#FF6B4A',
  onAccent: '#1A0A05',
  accentSoft: '#FFE3DB',
  onAccentSoft: '#8A2A14',
  tertiary: '#276B3C',
  success: '#23803F',
  warning: '#9A5B00',
  danger: '#C2312B',
  onDanger: '#FFFFFF',
  star: '#E2492A',
  starEmpty: '#868DA8',
  shadow: '#101733',
  camera: '#000000',
  onCamera: '#FFFFFF',
  cameraScrim: '#00000073',
  sheetScrim: '#1017338C',
  photoScrim: '#101733B8',
  inverseSurface: '#101733',
  onInverseSurface: '#FFFFFF',
  inversePrimary: '#A9B8FF',
};

export const darkColors: ColorPalette = {
  background: '#0B1020',
  surface: '#161C33',
  surfaceMuted: '#222A45',
  border: '#2E3756',
  text: '#EEF1F7',
  textMuted: '#A3AAC4',
  primary: '#8FA2FF',
  onPrimary: '#0B1020',
  primaryRaised: '#A6B5FF',
  primarySoft: '#26306A',
  onPrimarySoft: '#E4E8FF',
  secondary: '#FF9B80',
  accent: '#FF7A5C',
  onAccent: '#1A0A05',
  accentSoft: '#4A2219',
  onAccentSoft: '#FFD3C7',
  tertiary: '#77CC90',
  success: '#60CB7C',
  warning: '#F5B34C',
  danger: '#F86F69',
  onDanger: '#0B1020',
  star: '#FF8A6B',
  starEmpty: '#6C7391',
  shadow: '#000000',
  camera: '#000000',
  onCamera: '#FFFFFF',
  cameraScrim: '#00000073',
  sheetScrim: '#000000A6',
  photoScrim: '#0B1020B8',
  inverseSurface: '#EEF1F7',
  onInverseSurface: '#101733',
  inversePrimary: '#2D4BE0',
};
