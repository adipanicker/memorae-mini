export const colors = {
  bg: '#07060D',
  surface: '#121022',
  surfaceAlt: '#1B1830',
  border: 'rgba(255,255,255,0.08)',
  text: '#F4F2FF',
  textDim: '#9A97B5',
  primary: '#8B5CF6',
  primaryGlow: '#C084FC',
  pink: '#F472B6',
  blue: '#60A5FA',
  lime: '#C6F432',
} as const;

export const radii = {
  card: 20,
  sheet: 28,
  pill: 999,
} as const;

export const fonts = {
  regular: 'SpaceGrotesk_400Regular',
  medium: 'SpaceGrotesk_500Medium',
  semiBold: 'SpaceGrotesk_600SemiBold',
  bold: 'SpaceGrotesk_700Bold',
} as const;

export const theme = {
  colors,
  radii,
  fonts,
} as const;

export default theme;

