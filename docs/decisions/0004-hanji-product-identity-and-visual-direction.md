# ADR 0004: HANJI product identity and visual direction

- Status: Accepted
- Date: 2026-12-26

## Context

The application has been renamed from MDWriter to HANJI. The current repository README identifies the product as **HANJI** and uses the tagline **“Made for people who ♥ to write.”**

HANJI is a local, keyboard-first Markdown editor. Its product identity must remain consistent with the source-first product direction recorded in [ADR 0001](0001-product-and-stack.md): Markdown remains visible and authoritative, while preview and export are derived representations. The product is intended for writing rather than presenting itself as an IDE, a WYSIWYG word processor, or a cloud-dependent knowledge-management system.

The current application has moved beyond the older visual description recorded in historical project notes. The actual light theme now uses warm paper-like surfaces and a washi-inspired texture; the dark theme uses matte graphite surfaces. The implementation, rather than older status descriptions, is the reference for this visual direction.

## Decision

- Use **HANJI** as the current product name.
- Use **“Made for people who ♥ to write.”** as the current product tagline.
- Keep the product identity centered on writing, Markdown source, local documents, and a keyboard-first workflow.
- Use the six stable brand color primitives defined in `src/app.css`: Graphite, Paper, Terracotta, Stone, Teal, and Sage.
- Preserve two distinct theme foundations:
  - **Light — Washi paper:** warm, paper-like surfaces with a subtle fiber field and restrained edge decoration.
  - **Dark — Graphite:** matte graphite surfaces, subdued borders, and theme-adjusted accent foregrounds.
- Keep typography configurable: Inter is the UI family; editor and reading families are independently selectable from the options implemented in the preferences module.
- Treat the visual system as an editorial writing environment. Do not infer or add decorative effects, product metaphors, or brand-story claims that are not supported by approved direction and current assets.

## Consequences

- The README, product-facing documentation, and design documentation use HANJI rather than MDWriter when referring to the current product. MDWriter remains appropriate when discussing the legacy application or historical migration.
- The current source files define exact color values, semantic mappings, theme surfaces, typography options, and interaction details. The design documentation links to those owners rather than becoming a second, independently editable implementation.
- The light theme is not accurately described as the former “Graphite / Milk Glass” system. That phrase may appear only in historical records.
- The repository does not currently establish a documented etymology for the name HANJI. Documentation must not invent one.
- This ADR records the current product identity and visual direction; it does not authorize source-code, asset, or behavior changes by itself.

## References

- [Repository README](../../README.md)
- [Design system overview](../design/README.md)
- [Brand guidelines](../design/brand-guidelines.md)
- [Design tokens](../design/design-tokens.md)
- [Current application styles](../../src/app.css)
- [Typography font registrations](../../public/fonts/typography.css)
- [Typography preference options](../../src/lib/preferences/Typography.ts)
- [Preference model and defaults](../../src/lib/preferences/Preferences.ts)
