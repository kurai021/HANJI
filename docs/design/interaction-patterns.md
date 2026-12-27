# Interaction patterns

This page describes the interaction model evidenced by the current application composition and preference model. Detailed behavioral requirements remain in the quality contracts.

## Keyboard-first command model

HANJI centralizes user actions in a command registry. The same command implementations are intended to be reachable through keybindings and the command palette; contextual keyboard ownership is documented in [ADR 0003](../decisions/0003-commands-writing-modes-and-keymaps.md) and the [keymap contract](../quality/keymap-contract.md).

Do not add competing global keyboard handlers or implement the same action independently in a component.

## Main workspace

The current preference model includes:

- Layout: `split` or `editor`.
- Zen mode, Focus mode, and Typewriter mode as boolean preferences.
- A persisted split ratio.
- Independent editor and reading fonts.
- Configurable editor font size.

The exact mode invariants and supported combinations are documented in the [writing-mode contract](../quality/writing-modes.md). The ADR describes the intended orthogonal presentation model; check current implementation before assuming a specific combination is supported.

## Theme and appearance

Theme preference values are `system`, `light`, and `dark`. The selector labels the light theme “Washi paper” and the dark theme “Graphite”.

Theme transition values are `simple`, `soft`, `crossfade`, `circular`, `circular-top-right`, and `layered`. The initial value is `simple`. Reduced-motion rules are present in the stylesheet and must be preserved.

## Preferences organization

The preferences surface is composed in `src/App.svelte` and currently has these tabs:

- Appearance.
- Typography.
- Editor.

The preference model also contains spellcheck settings, language, keymap overrides, and writing-statistic visibility preferences. Do not assume that every persisted preference is exposed in the same tab or that a setting is enabled by default; consult `Preferences.ts` and the current UI composition.

## Transient surfaces

Top-level transient surfaces include the command palette, Quick Open, Help, About, and the close-document confirmation. Their focus, dismissal, and keyboard behavior must be checked in their own implementations. Do not assume that all surfaces share the same modal primitive.

## Accessibility and motion

- Preserve keyboard access and contextual key ownership.
- Keep focus-visible affordances and meaningful accessible labels/states.
- Respect `prefers-reduced-motion`; user-selected transitions must not override it.
- Do not claim an accessibility behavior is complete unless it is implemented and covered by a relevant test or contract.

## Related contracts

- [Keymap contract](../quality/keymap-contract.md)
- [Writing-mode contract](../quality/writing-modes.md)
- [Acceptance criteria](../quality/acceptance-criteria.md)
