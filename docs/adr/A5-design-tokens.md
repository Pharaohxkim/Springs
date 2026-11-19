# A5 — Design Tokens & Feel Rules

Status: Accepted
Date: 2026-11-07
Version: 1.1.0 (contrast patch; Springs-ID login; print rules)
Related: A1, A2, A3, A7

## Direction

The Register. Institutional clarity with warmth. Reference aesthetic:
a school's paper register, a well-kept ledger, a rubber stamp, a crest.
Not nostalgic for nostalgia's sake — the visual language of a serious
institution, made warm and current.

What this means in practice:
- Warm paper, not clinical white
- Deep water-green ink, not navy or teal
- Warm ochre accent, not sunset orange
- Serif for display, characterful sans for UI, mono for figures and IDs
- Ruled lines, stamp badges, a crest — applied sparingly
- Considered motion, never bouncy
- No gradients, no glassmorphism, no glow, no emoji in product UI

## Colour tokens

All values are the source of truth. Components read tokens, never literals.
The same values live in `frontend/src/foundation/design/tokens.ts`; a test
fails if the two drift.

    --paper:            #F5EFE3   /* app background, page surface */
    --paper-raised:     #FBF7EE   /* cards, sheets, dropdowns */
    --paper-sunk:       #EDE5D6   /* inputs, sidebars, recessed panels */

    --ink:              #1A1714   /* primary text, icons               15.59:1 */
    --ink-muted:        #5C554B   /* secondary text                     6.42:1 */
    --ink-faint:        #6E665B   /* meta, captions                     4.94:1 */
    --ink-disabled:     #8B8378   /* disabled only (exempt)             3.27:1 */
    --ink-inverse:      #FBF7EE   /* text on petrol                    11.42:1 */

    --petrol:           #1F3A38   /* primary action, active nav, brand 10.66:1 */
    --petrol-hover:     #244441
    --petrol-press:     #193230

    --brass:            #A87537   /* rules, focus, large numerals       3.48:1 */
    --brass-soft:       #E9DCC2   /* accent wash, tag backgrounds              */
    --brass-ink:        #7A5220   /* text-safe accent                   6.00:1 */
    --brass-ink-hover:  #6E4A1B   /*                                    6.90:1 */
    --brass-print:      #8C5A1E   /* CMYK-safe; see Print                      */

    --state-ok:         #3E6B4E   /*                                     5.37:1 */
    --state-warn:       #8A5720   /* warning text, distinct from accent   5.29:1 */
    --state-danger:     #9A3A2A   /*                                     6.09:1 */
    --state-info:       #5C554B   /* muted; info is not a loud state           */

    --line:             #D8CFBE   /* decorative hairlines, ruled lines   1.35:1 */
    --line-strong:      #B8AC97   /* emphasized dividers                 1.95:1 */
    --line-input:       #857A65   /* interactive boundaries     3.69 / 3.38:1 */
    --rule-motif:       #E3DACA   /* ruled-line watermark                     */

    --focus-ring:       #A87537   /* 3.48:1 on paper, 3.06:1 on petrol         */

### Contrast contract

Thresholds: 4.5:1 body text; 3:1 large text and UI boundaries
(WCAG 2.1 AA, 1.4.3 and 1.4.11). Ratios are against `--paper` unless noted.

| Token | Ratio | Allowed use |
|---|---|---|
| `--ink` | 15.59:1 | All text |
| `--ink-muted` | 6.42:1 | Secondary text, placeholders |
| `--ink-faint` | 4.94:1 | Captions, meta |
| `--ink-disabled` | 3.27:1 | Disabled controls only |
| `--brass-ink` | 6.00:1 (5.07 on brass-soft) | Links, small emphasis, tag and stamp text |
| `--brass` | 3.48:1 | Rules, focus ring, 3px indicators, large numerals — **never text** |
| `--state-warn` | 5.29:1 | Warning text |
| `--line-input` | 3.69 / 3.38:1 on paper / sunk | Form-control boundaries |
| `--line`, `--line-strong` | 1.35 / 1.95:1 | Decorative only; not a control boundary |

Every token that can carry text must list its measured ratio here before it
is added. A token without a ratio is not a token.

### Usage rules

- Body backgrounds: `--paper`.
- Cards, sheets, modals: `--paper-raised`.
- Inputs, sidebars: `--paper-sunk`.
- Text: `--ink` on paper; `--ink-inverse` on petrol only.
- Primary action: `--petrol` background, `--ink-inverse` text.
- Secondary action: `--paper-raised`, `--ink` text, `--line-input` border.
- Destructive: `--state-danger`.
- Focus ring: 2px `--focus-ring`, 2px offset, never removed.
- Never use `--brass` as a background for large surfaces, and never as
  text colour — use `--brass-ink`.
- Interactive boundaries use `--line-input`; decorative rules use `--line`.

### Forbidden

- No gradients anywhere (the ruled-line motif is stripes, not a colour blend).
- No glassmorphism / backdrop blur.
- No drop shadows except true elevation (modals, sheets, dropdowns, toasts).
  Cards use `--line` borders and `--paper-raised` for hierarchy. Buttons
  carry no shadow.
- No emoji in product UI.
- No colour outside the token set, unless added to this document and to
  `tokens.ts` by revision.
- No pure black `#000` or pure white `#FFF`.
- No border-radius >8px on containers, >6px on buttons, `999px` only on
  avatars and circular icons.

## Typography

### Families

| Role | Family | Notes |
|---|---|---|
| Display / headings | **Fraunces** (variable; `soft` and `wonk` at 0) | h1/h2, page titles, document titles, empty-state headings |
| UI body | **Public Sans** | Institutional, free, characterful without being quirky. Fallbacks: Instrument Sans, Geist Sans |
| Figures and IDs | **JetBrains Mono** | Money, IDs, counts, codes; tabular by construction |

Fraunces is a display face: never below `h2` (24px), never for labels, never
for numbers. Optical sizing is automatic so 30px headings do not render with
144pt hairlines.

Loaded via `@fontsource-variable` packages, self-hosted and bundled. No font
CDN.

### Scale

    --text-display:  2.25rem   /* 36px */
    --text-h1:       1.875rem  /* 30px */
    --text-h2:       1.5rem    /* 24px */
    --text-h3:       1.25rem   /* 20px */
    --text-h4:       1.125rem  /* 18px */
    --text-body:     0.9375rem /* 15px */
    --text-small:    0.875rem  /* 14px */
    --text-caption:  0.75rem   /* 12px */
    --text-stamp:    0.75rem   /* 12px, 0.08em — stamp labels */
    --text-micro:    0.6875rem /* 11px, non-essential meta only */

### Line heights

    --lh-display: 1.15
    --lh-heading: 1.3
    --lh-body:    1.55
    --lh-caption: 1.4

### Weights

- Display: 500 (medium Fraunces), 600 for emphasis only
- Headings: 600
- Body: 400 (regular), 500 for emphasis
- Captions: 500
- Mono: 400, 500

### Letter spacing

- Display: -0.02em
- Headings: -0.01em
- Body: 0
- Captions/micro: 0.02em
- Stamp labels: 0.08em

### Rules

- Body text is never smaller than 0.875rem (14px). Captions (12px) and
  micro (11px) are for labels and meta, never for sentences.
- Line length maximum 68 characters for reading surfaces.
- Figures use JetBrains Mono with tabular numerals.
- Money is right-aligned, with the currency symbol and thousands separators.
- Money has defined states: negative (`-KES 1,200.00`, credit notes), zero
  (`KES 0.00`), and unavailable (`—`, never `KES 0.00`). A null amount is not
  a zero amount.
- Dates render as `dd MMM yyyy` in Africa/Nairobi; never a raw ISO string.

## Spacing

4px base. The scale is the only sanctioned set of values.

    --space-1:  4px
    --space-2:  8px
    --space-3:  12px
    --space-4:  16px
    --space-5:  20px
    --space-6:  24px
    --space-8:  32px
    --space-10: 40px
    --space-12: 48px
    --space-16: 64px
    --space-20: 80px
    --space-24: 96px

Use `--space-N` tokens; never hardcode `margin: 13px`. If a value is not on
the scale, the design is wrong.

## Radius

    --radius-sm: 4px      /* inputs, small chips */
    --radius-md: 6px      /* buttons, cards, tags */
    --radius-lg: 8px      /* sheets, modals */
    --radius-pill: 999px  /* avatars, circular icon buttons only */

## Elevation

No shadows on cards. Shadows only for true elevation:

    --elev-1: 0 1px 2px rgba(26,23,20,0.06), 0 1px 3px rgba(26,23,20,0.04);
    --elev-2: 0 2px 6px rgba(26,23,20,0.08), 0 4px 12px rgba(26,23,20,0.05);
    --elev-3: 0 8px 24px rgba(26,23,20,0.10), 0 4px 8px rgba(26,23,20,0.06);

Used on: dropdowns (elev-1), modals/sheets (elev-2), popovers and toasts
(elev-3). Cards use `--paper-raised` + `1px solid --line`. No shadow.

## Motion

    --duration-fast:  120ms
    --duration-base:  200ms
    --duration-slow:  320ms

    --ease-standard: cubic-bezier(0.2, 0, 0, 1);
    --ease-enter:    cubic-bezier(0, 0, 0.2, 1);
    --ease-exit:     cubic-bezier(0.4, 0, 1, 1);

No spring physics. No overshoot. No bounce.

### Press

- All primary controls: `scale(0.98)`, 120ms `--ease-standard`.
- Surface colour moves one step (`--petrol` -> `--petrol-press`).
- No shadow collapse: buttons carry no shadow.
- Mobile: `Haptics.impact({ style: 'light' })`.
- Release: `scale(1)` over 120ms.

### Hover (desktop only)

- Surface shifts one token step (e.g. `--paper-raised` -> `--paper-sunk`).
- Text links darken: `--brass-ink` -> `--brass-ink-hover`.
- 80ms, no scale, no colour saturation change.

### Focus

- 2px `--focus-ring`, 2px offset.
- Never removed. Never replaced by an outline on inputs only.
- `:focus-visible` is default; `:focus` only for programmatic focus.
- On petrol surfaces the ring is brass at 3.06:1: legal, but add a 1px
  `--paper-raised` gap so it never sits on the edge.

### Navigation transitions

- Depth, not travel: incoming screen fades in over 200ms `--ease-standard`
  with an 8–12px rise. Full-width slides are not used.
- Native targets (Capacitor) use the platform transition; Android predictive
  back and the iOS edge swipe must not be fought.
- Scroll position is restored per route.
- Modal (desktop): `scale(0.98 -> 1)` + `opacity(0 -> 1)`, 200ms
  `--ease-enter`.
- Sheet (mobile): `translateY(100% -> 0)`, 320ms `--ease-enter`. Backdrop
  fades in 200ms `--ease-standard`.

### Success / error feedback

- Success: checkmark drawn via SVG stroke, 200ms. Haptic
  `Haptics.notification({ type: 'success' })`.
- Error: field ring in `--state-danger`, inline message, focus moves to the
  first invalid field, error haptic. **No shake** — motion is not used to
  communicate failure.

### Reduced motion

- All transforms removed. Opacity-only transitions.
- Haptics preserved (they are not motion in the WCAG sense).
- Honours `prefers-reduced-motion`.

## Component primitives (F2)

Every domain uses these. New primitives go into the design system before a
domain adds them.

### Inputs & controls
`Button` (primary/secondary/ghost/destructive, sm/md/lg, with/without icon,
loading, disabled), `IconButton`, `Input`, `Textarea`, `Select`, `Combobox`,
`Checkbox`, `Radio`, `Switch`, `Slider`, `SegmentedControl`

### Display
`Text`, `Heading`, `Badge` (with stamp variant), `Chip`, `Avatar` (photo +
geometric fallback), `Separator`, `RuledRule`, `Skeleton`, `InlineSpinner`,
`ProgressBar`, `Tag`, `Icon` (Phosphor, one weight)

### Overlays
`Modal`, `Sheet` (bottom mobile, side desktop), `Drawer`, `Popover`,
`ConfirmDialog`, `Toast`, `ContextMenu`, `CommandPalette`

### Navigation
`TopBar`, `Sidebar`, `TabBar` (mobile), `Breadcrumb`, `PageHeader`,
`SectionHeader`, `BackButton`

### States
`EmptyState` (illustrated, actionable), `ErrorState` (retryable),
`LoadingState` (skeleton), `OfflineBanner`, `PermissionDenied`

### Data display
`DataTable` (sorting, filter, pagination, row actions), `EntryGrid` (editable
cells, per-row save state, keyboard entry, pending badges — the attendance
register and fee grids), `KeyValueList`, `Money` (mono tabular,
right-aligned), `DateDisplay` (EAT), `StampBadge`

### Document
`DocumentHeader`, `DocumentBody`, `DocumentFooter`, `SignatureBlock`,
`PrintButton` (wraps the print route), `ExportButton` (wraps the export job)

## Signature motifs

### Ruled lines

Two different things, two tokens:

- **Structural** (`--line`, 1px): table row rules, dividers, card borders,
  section separators. Functional and quiet.
- **Motif** (`--rule-motif`): the register-page watermark on the login screen
  and in empty states only. Decorative, behind content, at 5–6% opacity, on
  no more than two surfaces in the app.

If the motif appears on every page it becomes the new gradient.

### Stamp badges

Terminal, stamped states render as uppercase `--text-stamp` labels (12px,
0.08em) inside a 1px `--ink` border, `--brass-ink` text. Optional 1° rotation
on document-level stamps only (`PAID`, `SUBMITTED`, `OVERDUE`, `PUBLISHED`);
never inside a table row, where a rotated 1px border antialiases to blur.

Transient workflow states (`active`, `draft`, `scheduled`) are text plus a
small mark, not stamps. Stamping every row turns the register into noise.

### Crest stamp

The school crest appears once in the app shell, once per document, and as a
monochrome watermark in print. Never decorative-only.

## Reference screens

These are the fidelity anchors. Every domain page should feel like it
belongs to the same set.

### 1. Splash -> Login

Splash: `--paper`, crest centred, a 2px `--petrol` rule underneath, app name
in Fraunces. Fades to login over `--duration-slow` on `--ease-enter`.

Login: single column on `--paper`, ruled-line watermark at 5%, Fraunces
heading "Springs Connect", Public Sans subtext, **Springs ID** and password
on `--paper-sunk` with `--line-input` borders and mono ID entry, one
full-width `--petrol` button, `--brass-ink` links for "Forgot your ID?" and
"Staff: sign in with a link". No email field as the primary path — students
and guardians do not have school email. Reads like a well-printed form.

### 2. Home (admin)

Desktop: fixed sidebar. Default is `--paper-sunk` with `--ink` text, a
`--petrol` top bar, and a 3px `--brass` active rule; a full-height petrol
sidebar is the alternative, not the default (too much dark mass against the
paper world). Top bar: crest + school name + session chip ("3 devices") +
offline pill. Page header: Fraunces h1 + `--brass` underline rule. Below:
four "ledger cards" — `--paper-raised`, mono label (`TERM COLLECTION`),
Fraunces large number, `--brass` trend line, `--brass-ink` link. No shadow,
no radius over 6px. Unavailable figures render `—`, never `0`.

### 3. Student list

Register grid: rows separated by 1px `--line` rules, no boxed cards.
Columns: admission number (mono), name (Public Sans), class (muted), status
(`StampBadge` for terminal states only), fee balance (mono tabular, right
aligned), attendance (mono). Sticky header in `--paper-sunk` with `--ink`
text and a `--line` bottom border; a petrol header band is reserved for the
top bar. Row hover: `--paper-raised`. Selection: `--brass-soft` background
with a 3px `--brass-ink` left rule. Filters: a `--line-input` outlined row
above the grid, not a floating pill bar. On mobile: two-line rows (name +
admission/class; balance and attendance right-aligned).

### 4. Empty state

Centred on `--paper`: a small SVG of a register page in `--line-strong`,
Fraunces h3 ("No registers opened today"), Public Sans body line, one
`--petrol` button. The ruled-line motif continues faintly behind at 6%. A
reusable set of five or six marks, not one illustration per page.

### 5. Detail page (invoice)

Two columns on desktop: main column (document view, invoice *number* in
JetBrains Mono because every identifier is mono, ledger entries as a ruled
list, `Money` amounts), side column (actions, status `StampBadge`, related
entities as small links). Top: breadcrumb + actions menu. Print and export
buttons open the document renderer, not the app page.

### 6. Form page (fee structure)

Sections separated by ruled lines. Each section: Fraunces h3 + Public Sans
helper line + fields. Save bar sticky at the bottom, `--paper-raised` with a
`--line` top border, `Cancel` (ghost) and `Save` (petrol). Validation inline
under fields, `--state-danger` text, no red backgrounds, error ring on the
field. Unobtrusive "required" markers.

## Print / export

Every printed document uses the same world, and every print stylesheet is
generated from the same tokens:

- Body on white (`#FFFFFF`), not a paper tint. A full-page tint is full ink
  coverage in a lighter colour; a warm header band and brass rules carry the
  identity instead.
- Text `--ink`; rules `--brass-print` at 1px (or `--line` for soft rules).
- Crest at top, 24mm wide, monochrome SVG.
- Document title in Fraunces, 20pt.
- Body in Public Sans, 10pt. Figures in JetBrains Mono, 10pt.
- Footer: page number, generation timestamp in EAT, confidentiality marker.
- `@page { size: A4; margin: 18mm 16mm; }`, with a 12mm crest safe area.
- Fonts embedded in the PDF.
- Signed/stamped states use the rotated `StampBadge` motif.

The canonical artifact is the server-rendered PDF (WeasyPrint). Browser print
is a preview: browsers drop background colours, ignore some `@page` rules,
and depend on the user's "background graphics" setting.

## Token pipeline

`frontend/src/foundation/design/tokens.ts` is the typed source for code.
`src/index.css` defines the same colour values as custom properties;
`tokens.test.ts` fails if they drift or if Tailwind references a variable
that does not exist. Tailwind's theme imports its scales from `tokens.ts`.
There is no second hand-maintained copy.

## Versioning

`DESIGN_TOKENS_VERSION` bumps on any token change. Removing or renaming a
token is a major bump and requires an audit of every component using it.

## Revision history

| Version | Date | Change |
|---|---|---|
| 1.0.0 | 2026-11-07 | Initial accepted token set |
| 1.1.0 | 2026-11-07 | Contrast patch: `--brass-ink`, `--ink-faint` 4.94:1, `--line-input`, distinct `--state-warn`, `--brass-print`; stamp 12px and no rotation in tables; Springs-ID login; print rules; token pipeline note |
