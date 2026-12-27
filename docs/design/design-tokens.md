# Design tokens

This document summarizes the tokens currently declared by the application. The implementation owner is [`src/app.css`](../../src/app.css); this page is a navigational and explanatory reference, not a parallel token source.

## Brand primitives

The six stable identity values are declared in `:root` and the light-theme root:

| Token | Value | Name |
| --- | --- | --- |
| `--hanji-brand-graphite` | `#202326` | Graphite |
| `--hanji-brand-paper` | `#F3F0E9` | Paper |
| `--hanji-brand-terracotta` | `#B65C3C` | Terracotta |
| `--hanji-brand-stone` | `#9A9B96` | Stone |
| `--hanji-brand-teal` | `#087E8B` | Teal |
| `--hanji-brand-sage` | `#6BA368` | Sage |

These values remain stable across themes. Theme-specific readable foregrounds and subtle tints are separate tokens.

## Semantic color roles

The HANJI namespace exposes semantic aliases:

| Token | Resolves to |
| --- | --- |
| `--hanji-color-canvas` | `--canvas` |
| `--hanji-color-surface` | `--surface-workspace` |
| `--hanji-color-surface-raised` | `--surface-floating` |
| `--hanji-color-text` | `--text-primary` |
| `--hanji-color-text-secondary` | `--text-secondary` |
| `--hanji-color-text-muted` | `--text-muted` |
| `--hanji-color-border` | `--border-subtle` |
| `--hanji-color-border-strong` | `--border-strong` |
| `--hanji-color-action` | Terracotta foreground |
| `--hanji-color-information` | Teal foreground |
| `--hanji-color-success` | Sage foreground |
| `--hanji-color-neutral` | Stone detail |

Accent token families include `--hanji-terracotta-foreground/subtle`, `--hanji-teal-foreground/subtle`, `--hanji-sage-foreground/subtle`, `--hanji-stone-line`, and `--hanji-stone-detail`. The source comments explicitly describe foregrounds as readability-tuned and subtle values as low-emphasis fills; these are defaults, not mandatory assignments.

## Theme foundations

The theme preference is `system`, `light`, or `dark`. The initial preference is `system`.

### Light

The light theme is the Washi-paper treatment. Important foundations declared in `src/app.css` include:

- Canvas: `#E7E5E0`.
- Primary text: `#242522`.
- Secondary text: `#5B5D58`.
- Muted text: `#686B65`.
- Workspace and preview surfaces use warm, translucent off-white values.
- Chrome and floating surfaces use translucent paper-like values with light-theme highlights and shadows.
- The washi-like fiber field and faint edge decoration are implemented on the body pseudo-elements.

The light theme overrides the initial workspace and preview opacity later in the stylesheet. Consult the final cascade in `src/app.css` rather than treating an earlier declaration as the computed value.

### Dark

The dark theme is explicitly graphite-based:

| Token | Value |
| --- | --- |
| `--canvas` | `#17191B` |
| `--surface-workspace` | `#202326` |
| `--surface-preview` | `#25282B` |
| `--surface-chrome` | `#1D2022` |
| `--surface-floating` | `#292D30` |
| `--text-primary` | `#E8E6E0` |
| `--text-secondary` | `#B5B5AF` |
| `--text-muted` | `#92948F` |

Dark mode disables the light paper texture and uses matte surfaces. Its accent foregrounds are adjusted for contrast; see the theme block in `src/app.css`.

## Typography

### UI

- Family: Inter.
- Registered locally as a variable font in `public/fonts/typography.css`.
- CSS default: `--font-ui: 'Inter', sans-serif`.

### Editor

Selectable values in `src/lib/preferences/Typography.ts`:

- Commit Mono — default.
- Recursive Mono.
- IBM Plex Mono.
- DM Mono.

The initial editor size is 14px. Recursive Mono applies the declared variation settings `'MONO' 1, 'CASL' 0, 'CRSV' 0`.

### Reading preview

Selectable values:

- Literata — default.
- Source Serif 4.
- Alegreya.

The CSS fallback is Georgia, serif. The preference model keeps editor and reading fonts independent.

### Registration versus selection

A font-face declaration means a font is bundled/registered; it does not mean it is currently selected. Current selectable options are owned by `Typography.ts`, while the actual initial selections are owned by `Preferences.ts`.

## Shape, depth, and surface tokens

The root style currently declares:

| Token | Value |
| --- | --- |
| `--radius-control` | `6px` |
| `--radius-code` | `8px` |
| `--radius-floating` | `14px` |
| `--blur-chrome` | `22px` |
| `--blur-floating` | `28px` |

The stylesheet also defines theme-specific surface, border, hover, active, selection, active-line, focus-ring, scrim, glass-highlight, glass-edge, and shadow values. Important elevation tokens are `--shadow-chrome`, `--shadow-floating`, and `--shadow-palette`.

HANJI-prefixed aliases expose selected foundations:

- `--hanji-font-ui`, `--hanji-font-editor`, `--hanji-font-reading`
- `--hanji-radius-control`, `--hanji-radius-code`, `--hanji-radius-floating`
- `--hanji-shadow-chrome`, `--hanji-shadow-floating`, `--hanji-shadow-palette`

Not every local component value is a global design token. Component-specific dimensions, colors, and radii remain local until deliberately promoted.

## Motion

The preference model supports these theme transitions:

| Value | UI label | Meaning |
| --- | --- | --- |
| `simple` | Simple | No animation |
| `soft` | Soft | Gentle color transition |
| `crossfade` | Crossfade | Dissolve between views |
| `circular` | Circular | Reveal from the theme selector |
| `circular-top-right` | Circular · Corner | Reveal from upper-right |
| `layered` | Layered | Surfaces transition in sequence |

The default is `simple`. The stylesheet also disables transitions and animations under `prefers-reduced-motion: reduce`; reduced motion takes precedence over the selected transition.

## Editing rule

Change values in `src/app.css` or the owning preference/font module first. Then update this document in the same change. Never change runtime values merely to make this reference match.
