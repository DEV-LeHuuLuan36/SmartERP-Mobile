export const colors = {
  primary: '#0F172A',
  accent: '#1D4ED8',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  border: '#E2E8F0',
  text: '#0F172A',
  mutedText: '#64748B',
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
  info: '#2563EB',
  white: '#FFFFFF',
  pastelBlue: '#DBEAFE',
  pastelTeal: '#CCFBF1',
  pastelOrange: '#FFEDD5',
  pastelPurple: '#EDE9FE',
} as const;

export const typography = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 28,
  display: 34,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

export const shadows = {
  card: {
    shadowColor: colors.primary,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  floating: {
    shadowColor: colors.primary,
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
} as const;

export const theme = {
  colors,
  typography,
  spacing,
  radius,
  shadows,
} as const;

export type AppTheme = typeof theme;
