// Design tokens — TypeScript константы (зеркало variables.css)
// Используются в JS-анимациях (Framer Motion), тестах и условной логике

export const colors = {
  bg:          '#FAFAF8',
  bgSecondary: '#F4F2EE',
  surface:     '#FFFFFF',
  border:      '#E8E4DC',

  dark:        '#0F0F0E',
  darkSurface: '#1A1A18',
  darkBorder:  '#2A2A28',

  textPrimary:   '#1A1A18',
  textSecondary: '#6B6860',
  textMuted:     '#9B9890',
  textInverse:   '#FAFAF8',

  accent:       '#2D6A4F',
  accentLight:  '#3D8A67',
  accentDark:   '#1E4D38',
  accentSubtle: '#EBF5F0',
} as const

export const fonts = {
  display: "'Cormorant Garamond', Georgia, serif",
  body:    "'DM Sans', system-ui, sans-serif",
  mono:    "'DM Mono', 'JetBrains Mono', monospace",
} as const

export const spacing = {
  1: 4,  2: 8,  3: 12, 4: 16,
  5: 20, 6: 24, 8: 32, 10: 40,
  12: 48, 16: 64, 20: 80, 24: 96,
} as const

export const radius = {
  sm:   4,
  md:   8,
  lg:   16,
  xl:   24,
  '2xl': 32,
  full: 9999,
} as const

export const transitions = {
  fast:   '150ms ease',
  base:   '250ms ease',
  slow:   '400ms cubic-bezier(0.22, 1, 0.36, 1)',
  spring: '500ms cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const

export const easings = {
  smooth: [0.22, 1, 0.36, 1] as const,
  spring: [0.34, 1.56, 0.64, 1] as const,
} as const

export const breakpoints = {
  sm:  640,
  md:  768,
  lg:  1024,
  xl:  1280,
  '2xl': 1536,
} as const
