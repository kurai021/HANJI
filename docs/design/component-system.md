# Component system

This is an application-level inventory based on the current top-level composition in [`src/App.svelte`](../../src/App.svelte) and the source modules it imports. It is not a claim that every component shares one visual primitive or a fully formalized design-system API.

## Application composition

| Area | Component or module | Responsibility evidenced by source |
| --- | --- | --- |
| Editor | `DocumentEditor` | Main CodeMirror-backed document editing surface. |
| Navigation | `TabBar` | Open-document tabs. |
| Navigation | `FileTree` | Local folder/file navigation. |
| Navigation | `RecentsPanel` | Recent files/folders view. |
| Navigation | `DocumentOutline` | Outline derived from Markdown headings. |
| Navigation | `QuickOpen` | Quick-open surface for document selection. |
| Layout | `SplitView` | Split editor/preview presentation. |
| Preview | `MarkdownPreview` | Rendered Markdown reading surface. |
| Commands | `CommandPalette` | Search and invoke registered commands. |
| Dialogs | `CloseDocumentDialog` | Explicit close decision flow for a document. |
| Dialogs | `HelpDialog` | Keyboard/help reference. |
| Dialogs | `AboutDialog` | Product/about information. |
| Preferences | `ThemeSelector` | System, light, and dark theme selection. |
| Preferences | `ThemeTransitionSelector` | Theme-transition selection. |
| Preferences | `FontSelector` | Typography selection. |
| Preferences | `SpellcheckLanguageSelector` | Spellcheck language selection. |

The preferences dialog and its sections are composed in `src/App.svelte`; do not assume there is a standalone `PreferencesDialog` component without checking the current source.

## Supporting domains

The application entry point also composes domain services for documents, platform access, file tree operations, recents, Quick Open, recovery, external file changes, personal dictionary, HTML export, editor commands, and writing statistics. These services are not UI components and should not be catalogued as such.

Primary module boundaries are described in [`AGENTS.md`](../../AGENTS.md). Architecture decisions and quality contracts explain the invariants that UI components must preserve.

## Styling conventions observed

- Global theme foundations and shared application styling live in `src/app.css`.
- Components may own scoped styles and local layout values.
- Shared CSS variables are available for semantic surfaces, text, borders, states, radii, and shadows.
- Theme-specific selectors are present in both global and component styles.
- Reduced-motion handling exists globally and in some component transitions.

This inventory does not imply that all components have standardized variants, a shared component API, or exhaustive state documentation.

## State and accessibility documentation

When documenting or changing a component, inspect its implementation and tests for the actual:

- Open/closed and selected states.
- Disabled, loading, empty, error, and confirmation states, where applicable.
- Keyboard ownership and focus restoration.
- ARIA roles, labels, and state attributes.
- Light/dark styling and reduced-motion behavior.

Do not infer states from a component name. For keyboard precedence and writing-mode behavior, use the existing [keymap contract](../quality/keymap-contract.md) and [writing-mode contract](../quality/writing-modes.md).
