# HANJI project status

- Branch represented: `master`
- Documentation snapshot: 2026-12-26
- Scope of this snapshot: repository and source inspection; no application code or tests were changed or executed as part of this documentation update.

## Product

HANJI is a local, keyboard-first, source-first Markdown editor. Markdown remains the canonical document content; preview and export are derived from it. The product name and current tagline are documented in [ADR 0004](decisions/0004-hanji-product-identity-and-visual-direction.md).

## Current implementation outline

The current repository describes and composes these capabilities:

- Tauri 2 desktop application with Svelte 5, TypeScript, CodeMirror 6, and Rust.
- Source-first Markdown editing with a live reading preview.
- Multiple document tabs, local file tree, recent files, and Quick Open.
- Command registry, command palette, contextual keymaps, and help surface.
- Split and editor-only layouts; Zen, Focus, and Typewriter presentation preferences.
- Configurable editor and reading typography.
- System, light, and dark themes, plus selectable theme transitions.
- Markdown preview support for GFM-related content, tables, task lists, emoji, syntax highlighting, math, and Mermaid.
- Document safety features described in the acceptance and architecture documentation, including dirty-state handling, external-change awareness, and recovery.
- Self-contained HTML export and system Print / Save as PDF.
- Optional spellchecking and personal dictionary support.
- Linux-first packaging intent for x86_64 and ARM64 / aarch64.

This is an implementation overview, not a fresh end-to-end verification. For exact behavior, consult the source, tests, and dated QA records.

## Current visual system

The current application no longer matches the older “Graphite / Milk Glass” description found in previous status notes.

- Light theme: warm Washi-paper surfaces, a subtle fiber field, restrained edge decoration, and translucent light chrome.
- Dark theme: matte graphite surfaces.
- Brand primitives: Graphite, Paper, Terracotta, Stone, Teal, and Sage.
- UI typography: Inter.
- Editor typography options: Commit Mono, Recursive Mono, IBM Plex Mono, and DM Mono.
- Reading typography options: Literata, Source Serif 4, and Alegreya.

The detailed, source-linked reference is in [the design system](design/README.md).

## Architecture and quality references

- [Architecture decisions](decisions/README.md)
- [Quality contracts and QA evidence](quality/README.md)
- [Implementation roadmap](roadmap.md)
- [Agent instructions](../AGENTS.md)

## Verification status

This documentation update did not run `npm run typecheck`, `npm run lint`, `npm test`, Rust tests, Clippy, or a Tauri package build. It must not be interpreted as a new verification result.

Historical test sessions and their exact outcomes remain in [QA history](quality/qa/README.md). Use those records only for the commit and environment they identify. Re-run the relevant checks before making a current release-readiness claim.

## Maintenance note

Keep this file as a concise, current snapshot. Do not use it as the source of truth for implementation details. Update it after inspecting `master`; never modify source behavior merely to make this summary accurate.
