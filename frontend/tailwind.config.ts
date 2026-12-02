import type { Config } from 'tailwindcss';
import { tokens } from './src/foundation/design/tokens';

/**
 * Only token values are reachable. `theme.colors`, `fontSize`, `spacing`,
 * `borderRadius`, `boxShadow`, `transitionDuration` and `transitionTimingFunction`
 * are replaced, not extended, so `p-7`, `text-lg` or `bg-gray-100` do not
 * exist. If a value is not on the scale, the design is wrong.
 *
 * Colour values live as CSS custom properties (see `src/index.css`) so that
 * one token can be re-themed without a rebuild; `tokens.test.ts` enforces
 * that every variable referenced here exists there.
 */

const families = (value: string): string[] => value.split(',').map((part) => part.trim());

const fontSize = Object.fromEntries(
  Object.entries(tokens.fontSize).map(([key, value]) => [
    key,
    [
      value.size,
      {
        lineHeight: value.lineHeight,
        ...('letterSpacing' in value ? { letterSpacing: value.letterSpacing } : {}),
      },
    ],
  ]),
) as Record<string, [string, { lineHeight?: string; letterSpacing?: string }]>;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    screens: tokens.breakpoints,
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      paper: {
        DEFAULT: 'var(--paper)',
        raised: 'var(--paper-raised)',
        sunk: 'var(--paper-sunk)',
        inverse: 'var(--paper-inverse)',
      },
      ink: {
        DEFAULT: 'var(--ink)',
        muted: 'var(--ink-muted)',
        faint: 'var(--ink-faint)',
        disabled: 'var(--ink-disabled)',
        inverse: 'var(--ink-inverse)',
      },
      petrol: {
        DEFAULT: 'var(--petrol)',
        hover: 'var(--petrol-hover)',
        press: 'var(--petrol-press)',
      },
      brass: {
        DEFAULT: 'var(--brass)',
        soft: 'var(--brass-soft)',
        // Text-safe accent. `text-brass` fails contrast; `text-brass-ink` does not.
        ink: 'var(--brass-ink)',
        'ink-hover': 'var(--brass-ink-hover)',
      },
      state: {
        ok: 'var(--state-ok)',
        warn: 'var(--state-warn)',
        danger: 'var(--state-danger)',
        info: 'var(--state-info)',
      },
      line: {
        DEFAULT: 'var(--line)',
        strong: 'var(--line-strong)',
        input: 'var(--line-input)',
      },
      rule: 'var(--rule-motif)',
      'focus-ring': 'var(--focus-ring)',
    },
    fontFamily: {
      display: families(tokens.font.display),
      sans: families(tokens.font.sans),
      mono: families(tokens.font.mono),
    },
    fontSize,
    fontWeight: tokens.fontWeight,
    spacing: tokens.space,
    borderRadius: {
      none: '0',
      sm: tokens.radius.sm,
      md: tokens.radius.md,
      lg: tokens.radius.lg,
      pill: tokens.radius.pill,
    },
    boxShadow: {
      none: 'none',
      elev1: 'var(--elev-1)',
      elev2: 'var(--elev-2)',
      elev3: 'var(--elev-3)',
    },
    transitionDuration: tokens.duration,
    transitionTimingFunction: tokens.ease,
    zIndex: tokens.zIndex,
    extend: {
      maxWidth: tokens.maxWidth,
      // Replacing `colors` removes Tailwind's implicit grey defaults. Without
      // these, a bare `border` falls back to `currentColor` (ink) and `ring`
      // falls back to blue.
      borderColor: {
        DEFAULT: 'var(--line)',
      },
      divideColor: {
        DEFAULT: 'var(--line)',
      },
      ringColor: {
        DEFAULT: 'var(--focus-ring)',
      },
      outlineColor: {
        DEFAULT: 'var(--focus-ring)',
      },
      placeholderColor: {
        DEFAULT: 'var(--ink-muted)',
      },
      accentColor: {
        DEFAULT: 'var(--petrol)',
      },
      caretColor: {
        DEFAULT: 'var(--ink)',
      },
      backgroundImage: {
        // The ruled-line motif: stripes, not a colour gradient. Decorative
        // surfaces only; never behind body text at more than 6% opacity.
        ruled:
          'repeating-linear-gradient(to bottom, transparent 0, transparent 31px, var(--rule-motif) 31px, var(--rule-motif) 32px)',
      },
    },
  },
  plugins: [],
} satisfies Config;
