/** SS Europa brand colours — the same palette as the student website (ITALIA-STUDENT/src/styles/global.css). */
export const colors = {
  blue900: '#071f4d',
  blue800: '#0b2e6b',
  blue700: '#0b3d91',
  blue600: '#1450b8',
  blue500: '#1e66d6',
  blue100: '#e3edff',
  blue50: '#f2f6ff',
  green600: '#00894a',
  green500: '#13a35d',
  green100: '#dcf5e8',
  red600: '#c8202e',
  red500: '#e0414d',
  red100: '#fde4e6',
  gold500: '#f5b400',
  gold400: '#ffc933',
  gold100: '#fff4cf',
  orange500: '#ff8a00',
  orange100: '#ffedd5',
  purple600: '#7a3cc8',
  purple100: '#efe4ff',
  ink: '#0f1b33',
  ink2: '#33415c',
  muted: '#5f6b85',
  line: '#e4e9f2',
  lineStrong: '#cfd8e8',
  bg: '#f5f7fb',
  surface: '#ffffff',
  surface2: '#f8fafd',
  white: '#ffffff',
  // Older names used by the splash screen.
  deepNavy: '#071f4d',
  navy: '#0b2e6b',
  blue: '#1450b8',
  canvas: '#f5f7fb',
  gold: '#f5b400',
} as const;

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

export const shadow = {
  card: { shadowColor: '#0f1b33', shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  raised: { shadowColor: '#0b3d91', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
} as const;

/** Readable type sizes (body text never below 14). */
export const font = { xs: 12, sm: 13.5, md: 15, lg: 17, xl: 20, xxl: 24, hero: 28 } as const;
