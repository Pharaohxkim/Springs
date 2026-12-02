/**
 * Design tokens — the single hand-maintained source for code.
 *
 * A5 is the normative document; this file is its typed projection. Colour
 * values also appear as CSS custom properties in `src/index.css`; the test in
 * `tokens.test.ts` fails if the two drift, and if Tailwind references a
 * variable that does not exist.
 *
 * Contrast is part of the contract. Values in brackets are measured WCAG 2.1
 * ratios against `--paper` (and against the surface named in the comment).
 * Do not add a colour that carries text without recording its ratio here.
 *
 *   4.5:1  body text
 *   3.0:1  large text, UI boundaries, state indicators
 */
export const color = {
  paper: '#F5EFE3',
  'paper-raised': '#FBF7EE',
  'paper-sunk': '#EDE5D6',
  'paper-inverse': '#1A1714',

  ink: '#1A1714', // 15.59:1
  'ink-muted': '#5C554B', // 6.42:1
  'ink-faint': '#6E665B', // 4.94:1 — meta and captions
  'ink-disabled': '#8B8378', // 3.27:1 — disabled only, exempt
  'ink-inverse': '#FBF7EE', // 11.42:1 on petrol

  petrol: '#1F3A38', // 10.66:1
  'petrol-hover': '#244441',
  'petrol-press': '#193230',

  brass: '#A87537', // 3.48:1 — rules, focus, large numerals; never text
  'brass-soft': '#E9DCC2',
  'brass-ink': '#7A5220', // 6.00:1 on paper, 5.07:1 on brass-soft
  'brass-ink-hover': '#6E4A1B', // 6.90:1
  'brass-print': '#8C5A1E',

  'state-ok': '#3E6B4E', // 5.37:1
  'state-warn': '#8A5720', // 5.29:1
  'state-danger': '#9A3A2A', // 6.09:1
  'state-info': '#5C554B',

  line: '#D8CFBE', // decorative hairlines only
  'line-strong': '#B8AC97', // 1.95:1 — dividers, not boundaries
  'line-input': '#857A65', // 3.69:1 on paper, 3.38:1 on paper-sunk
  'rule-motif': '#E3DACA', // ruled-line watermark

  'focus-ring': '#A87537', // 3.48:1 on paper, 3.06:1 on petrol
} as const;

export const font = {
  display: 'Fraunces Variable, Fraunces, Georgia, serif',
  sans: 'Public Sans Variable, Public Sans, ui-sans-serif, system-ui, sans-serif',
  mono: 'JetBrains Mono Variable, JetBrains Mono, ui-monospace, monospace',
} as const;

export const fontSize = {
  display: { size: '2.25rem', lineHeight: '1.15', letterSpacing: '-0.02em' },
  h1: { size: '1.875rem', lineHeight: '1.3', letterSpacing: '-0.02em' },
  h2: { size: '1.5rem', lineHeight: '1.3', letterSpacing: '-0.01em' },
  h3: { size: '1.25rem', lineHeight: '1.3', letterSpacing: '-0.01em' },
  h4: { size: '1.125rem', lineHeight: '1.3', letterSpacing: '-0.01em' },
  body: { size: '0.9375rem', lineHeight: '1.55' },
  small: { size: '0.875rem', lineHeight: '1.55' },
  caption: { size: '0.75rem', lineHeight: '1.4', letterSpacing: '0.02em' },
  micro: { size: '0.6875rem', lineHeight: '1.4', letterSpacing: '0.02em' },
  /** Stamp labels: never below 12px, always 0.08em. */
  stamp: { size: '0.75rem', lineHeight: '1.2', letterSpacing: '0.08em' },
} as const;

export const fontWeight = {
  normal: '400',
  medium: '500',
  semibold: '600',
} as const;

export const space = {
  '0': '0px',
  px: '1px',
  '1': '4px',
  '2': '8px',
  '3': '12px',
  '4': '16px',
  '5': '20px',
  '6': '24px',
  '8': '32px',
  '10': '40px',
  '11': '44px',
  '12': '48px',
  '14': '56px',
  '16': '64px',
  '20': '80px',
  '24': '96px',
} as const;

export const radius = {
  sm: '4px',
  md: '6px',
  lg: '8px',
  pill: '999px',
} as const;

export const elevation = {
  1: '0 1px 2px rgba(26,23,20,0.06), 0 1px 3px rgba(26,23,20,0.04)',
  2: '0 2px 6px rgba(26,23,20,0.08), 0 4px 12px rgba(26,23,20,0.05)',
  3: '0 8px 24px rgba(26,23,20,0.10), 0 4px 8px rgba(26,23,20,0.06)',
} as const;

export const duration = {
  fast: '120ms',
  base: '200ms',
  slow: '320ms',
} as const;

export const ease = {
  standard: 'cubic-bezier(0.2, 0, 0, 1)',
  enter: 'cubic-bezier(0, 0, 0.2, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
} as const;

export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
} as const;

export const zIndex = {
  base: '0',
  raised: '10',
  nav: '20',
  overlay: '30',
  modal: '40',
  toast: '50',
  palette: '60',
} as const;

export const maxWidth = {
  form: '380px',
  prose: '68ch',
} as const;

/** WCAG 2.5.5 — every tappable control. */
export const touchTarget = '44px';

export const tokens = {
  color,
  font,
  fontSize,
  fontWeight,
  space,
  radius,
  duration,
  ease,
  breakpoints,
  zIndex,
  maxWidth,
  touchTarget,
} as const;

export type Tokens = typeof tokens;
export type ColorToken = keyof typeof color;
