// MetaStock Design System

export const DarkColors = {
  bg: '#0F0E17',
  surface: '#1A1926',
  surfaceHigh: '#221F32',
  border: '#2E2B42',
  borderBright: '#3D3960',
  violet: '#7C6FE0',
  violetLight: '#A89EF0',
  violetDim: '#3D3768',
  violetBg: '#1E1B30',
  cream: '#F5F0E8',
  creamDim: '#B8B0A0',
  green: '#4ADE80',
  greenDim: '#166534',
  greenBg: '#0D2818',
  amber: '#FBBF24',
  amberDim: '#92400E',
  amberBg: '#271A08',
  red: '#F87171',
  redDim: '#991B1B',
  redBg: '#2A1010',
  textPrimary: '#F5F0E8',
  textSecondary: '#8B85A0',
  textTertiary: '#524F6A',
  photo: '#7C6FE0',
  video: '#4ADE80',
  vector: '#FBBF24',
  png: '#F97316',
};

export const LightColors = {
  bg: '#F7F5F0',
  surface: '#FFFFFF',
  surfaceHigh: '#EEECEA',
  border: '#DDD9D1',
  borderBright: '#C8C3BA',
  violet: '#6B5DD8',
  violetLight: '#5B4DC8',
  violetDim: '#C4BCE8',
  violetBg: '#ECEAFA',
  cream: '#FFFFFF',
  creamDim: '#8B8898',
  green: '#16A34A',
  greenDim: '#BBF7D0',
  greenBg: '#F0FDF4',
  amber: '#B45309',
  amberDim: '#FDE68A',
  amberBg: '#FFFBEB',
  red: '#DC2626',
  redDim: '#FECACA',
  redBg: '#FEF2F2',
  textPrimary: '#17141F',
  textSecondary: '#6A6680',
  textTertiary: '#9B98AE',
  photo: '#6B5DD8',
  video: '#16A34A',
  vector: '#B45309',
  png: '#EA580C',
};

// Keep Colors as an alias to DarkColors for any legacy static usage
export const Colors = DarkColors;

export type ColorPalette = typeof DarkColors;

export const Typography = {
  display: 'Fraunces_700Bold',
  displayItalic: 'Fraunces_700Bold_Italic',
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  mono: 'SpaceMono_400Regular',
};

export const Radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 999,
};

export const Shadow = {
  violet: {
    shadowColor: '#7C6FE0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
};
