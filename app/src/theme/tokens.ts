// ManaBite design tokens. Palette inspired by Andhra/Telangana kitchens:
// chili red, turmeric gold, curry-leaf green, warm ivory, deep charcoal.
export const palette = {
  chili: { 50: '#FDEDEA', 100: '#FAD2CB', 300: '#EE8370', 500: '#D63A22', 600: '#B92E19', 700: '#8F2213', 900: '#4A110A' },
  turmeric: { 50: '#FEF7E3', 100: '#FCEAB6', 300: '#F6CB55', 500: '#E9A919', 600: '#C78B0E', 700: '#93660A' },
  curry: { 50: '#EAF4EC', 100: '#CDE6D2', 300: '#7DBA8A', 500: '#2F7D45', 600: '#256638', 700: '#1B4D2A' },
  ivory: { 50: '#FFFDF8', 100: '#FBF5EA', 200: '#F4EAD8', 300: '#E8D9BF' },
  charcoal: { 300: '#A39A90', 500: '#6E655C', 700: '#3A332D', 800: '#251F1B', 900: '#17120F', 950: '#0F0B09' },
  tamarind: '#7A4A2A',
  mango: '#F28C28',
  cardamom: '#6E8B3D',
  plum: '#7B3F61',
  ocean: '#2B6F8E',
} as const;

export type AccentKey = 'chili' | 'turmeric' | 'curry_leaf' | 'tamarind' | 'mango' | 'cardamom' | 'plum' | 'ocean';
export const accents: Record<AccentKey, string> = {
  chili: palette.chili[500],
  turmeric: palette.turmeric[600],
  curry_leaf: palette.curry[500],
  tamarind: palette.tamarind,
  mango: palette.mango,
  cardamom: palette.cardamom,
  plum: palette.plum,
  ocean: palette.ocean,
};

export interface ColorScheme {
  background: string;
  surface: string;
  surfaceAlt: string;
  elevated: string;
  border: string;
  text: string;
  textMuted: string;
  textInverse: string;
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  secondary: string;
  success: string;
  warning: string;
  danger: string;
  star: string;
  overlay: string;
  skeleton: string;
  tabBar: string;
}

// Text/background pairs chosen for WCAG AA (4.5:1) on body text.
export const light: ColorScheme = {
  background: palette.ivory[100],
  surface: palette.ivory[50],
  surfaceAlt: palette.ivory[200],
  elevated: '#FFFFFF',
  border: palette.ivory[300],
  text: palette.charcoal[900],
  textMuted: palette.charcoal[500],
  textInverse: palette.ivory[50],
  primary: palette.chili[600],
  primaryPressed: palette.chili[700],
  onPrimary: '#FFFFFF',
  secondary: palette.curry[600],
  success: palette.curry[600],
  warning: palette.turmeric[700],
  danger: palette.chili[700],
  star: palette.turmeric[500],
  overlay: 'rgba(23,18,15,0.45)',
  skeleton: palette.ivory[200],
  tabBar: palette.ivory[50],
};

export const dark: ColorScheme = {
  background: palette.charcoal[950],
  surface: palette.charcoal[900],
  surfaceAlt: palette.charcoal[800],
  elevated: palette.charcoal[800],
  border: palette.charcoal[700],
  text: palette.ivory[100],
  textMuted: palette.charcoal[300],
  textInverse: palette.charcoal[900],
  primary: palette.chili[300],
  primaryPressed: palette.chili[100],
  onPrimary: palette.charcoal[950],
  secondary: palette.curry[300],
  success: palette.curry[300],
  warning: palette.turmeric[300],
  danger: palette.chili[300],
  star: palette.turmeric[300],
  overlay: 'rgba(0,0,0,0.6)',
  skeleton: palette.charcoal[800],
  tabBar: palette.charcoal[900],
};

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const radii = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;
export const fonts = {
  display: 'Fraunces_700Bold',
  displaySemi: 'Fraunces_600SemiBold',
  body: 'PlusJakartaSans_400Regular',
  bodyMedium: 'PlusJakartaSans_500Medium',
  bodySemi: 'PlusJakartaSans_600SemiBold',
  bodyBold: 'PlusJakartaSans_700Bold',
  telugu: 'NotoSansTelugu_400Regular',
  teluguBold: 'NotoSansTelugu_600SemiBold',
} as const;

export const typography = {
  hero: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38 },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: fonts.bodyBold, fontSize: 18, lineHeight: 24 },
  subheading: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
  micro: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 14, letterSpacing: 0.4 },
} as const;
export type TypographyVariant = keyof typeof typography;

export const elevation = {
  card: { shadowColor: '#3A2A1A', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  raised: { shadowColor: '#3A2A1A', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
} as const;

export const motion = {
  fast: 150,
  base: 220,
  slow: 360,
  spring: { damping: 14, stiffness: 180, mass: 0.8 },
  bouncy: { damping: 8, stiffness: 220, mass: 0.6 },
} as const;

export const touchTarget = 44;
