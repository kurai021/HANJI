# Brand guidelines

This document records the identity visible in the current HANJI repository. It deliberately avoids unsupported brand-story claims.

## Product identity

- **Name:** HANJI
- **Tagline:** “Made for people who ♥ to write.”
- **Product:** a local, keyboard-first Markdown editor with visible source and a live reading preview.
- **Product boundary:** Markdown is the source of truth. HANJI is not presented as a WYSIWYG word processor, IDE, cloud writing service, or PKM workspace.

The repository does not currently document the linguistic origin or intended etymology of the name. Do not add an explanation for the name unless the project owner supplies and approves it.

## Visual direction in the current application

### Light theme — Washi paper

The light theme is the default visual foundation in the current implementation:

- Warm, muted canvas and paper-like workspace surfaces.
- A subtle washi-like fiber texture behind the application.
- Very faint coffee-ring-like edge decoration, kept away from the text column.
- Light translucent chrome and restrained depth.
- Dark, mostly monochrome editor syntax by default.

These descriptions refer to treatments implemented in [`src/app.css`](../../src/app.css); they are not instructions to add more texture or decoration.

### Dark theme — Graphite

The dark theme uses:

- A deep graphite canvas and workspace.
- Matte surfaces with no light-theme paper texture.
- Subtle borders and restrained elevation.
- Theme-adjusted Terracotta, Teal, and Sage foreground colors.

The exact values and semantic roles are listed in [design tokens](design-tokens.md).

## Brand color names

The six stable brand primitives are:

| Name | Hex |
| --- | --- |
| Graphite | `#202326` |
| Paper | `#F3F0E9` |
| Terracotta | `#B65C3C` |
| Stone | `#9A9B96` |
| Teal | `#087E8B` |
| Sage | `#6BA368` |

These are identity primitives, not a promise that every value is used as a foreground in every theme. Readability-adjusted foregrounds and subtle tints are separate semantic tokens.

## Typography

The application currently registers Inter for UI typography. Editor and reading typefaces are separately configurable; the actual choices and defaults are listed in [design tokens](design-tokens.md).

Do not describe a selectable font as the universal default. The default editor and reading choices are Commit Mono and Literata respectively, as declared in the preference defaults.

## Logo and artwork

The repository README currently references `public/brand/isotipo_nombre.svg` as the product mark. Treat the checked-in artwork as the asset source of truth. Do not redraw, recolor, crop, animate, or invent alternate logo lockups based only on this text document.

This document does not establish a full asset inventory or usage rules for every logo, icon, or character asset. Add those rules only after inspecting the actual asset files and recording approved variants.

## Writing and product language

Use language that reinforces the implemented product:

- Local documents and user-owned Markdown.
- Source-first editing and live preview.
- Writing modes and keyboard-first workflows.
- Curated, bundled typography and offline use where supported.

Avoid claims that imply unimplemented cloud sync, collaboration, publishing, AI writing, automatic backups beyond the documented recovery model, or complete compatibility with other editors.

## Historical note

Older project status documentation described a “Graphite / Milk Glass” material system. That description is retained only as history and does not describe the current light-theme treatment.
