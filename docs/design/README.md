# HANJI design system

This section documents the visual and interaction system present in the current application. It is a reference for maintainers and coding agents, not a proposal to redesign the interface.

## Documents

- [Brand guidelines](brand-guidelines.md) — product name, positioning, tagline, visual direction, and asset boundaries.
- [Design tokens](design-tokens.md) — color primitives, semantic roles, themes, typography, radii, surfaces, shadows, and motion tokens.
- [Component system](component-system.md) — application-level component inventory and the source files that own each component.
- [Interaction patterns](interaction-patterns.md) — preferences, transient surfaces, keyboard-first interaction, and links to behavioral contracts.

## Source of truth

The current implementation is authoritative:

- [Global application styles](../../src/app.css) — CSS custom properties, light/dark theme values, surface treatments, component styling, and motion rules.
- [Typography registrations](../../public/fonts/typography.css) and [Commit Mono registration](../../public/fonts/commit-mono.css) — bundled font-face declarations.
- [Typography options](../../src/lib/preferences/Typography.ts) — selectable editor and reading font options.
- [Preferences model and defaults](../../src/lib/preferences/Preferences.ts) — persisted preference types and initial values.
- [Application composition](../../src/App.svelte) — top-level component composition and preference sections.
- [Component implementations](../../src/lib/components/) — local interaction and presentation details.

## Reading this documentation

- **Implemented** means the current source contains the behavior or visual treatment.
- **Contract** means a quality document states a requirement; verify implementation separately.
- **Historical** means a previous state or decision retained for context.
- **Not specified** means the repository does not provide enough evidence to make a reliable claim.

Exact CSS values should be changed in the source first and then reflected here. Do not change source to match stale documentation.

## Maintenance checklist

When the design changes intentionally:

1. Inspect the relevant implementation and its tests.
2. Update the owning source reference and the corresponding design document in the same change.
3. Update ADRs only when the underlying durable decision changes, not for every CSS adjustment.
4. Update quality contracts when observable interaction or accessibility requirements change.
5. Record unresolved questions as unresolved; do not fill gaps with assumptions.
