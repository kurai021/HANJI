# HANJI project status

- Branch represented: `audit/2026-12-27-consistency`
- Documentation snapshot: 2026-12-27
- Scope of this snapshot: Phases 0–3 of the consistency audit are implemented and Phase 5 final verification is complete for owner review. Phase 4 optional work was not started.

## Product

HANJI is a local, keyboard-first, source-first Markdown editor. Markdown remains the canonical document content; preview and export are derived from it. The product name and current tagline are documented in [ADR 0004](decisions/0004-hanji-product-identity-and-visual-direction.md).

## Current implementation outline

The current repository describes and composes these capabilities:

- Tauri 2 desktop application with Svelte 5, TypeScript, CodeMirror 6, and Rust.
- Source-first Markdown editing with a live reading preview.
- Multiple document tabs, local file tree, recent files, and Quick Open.
- Context-aware command registry, Command Palette, and validated custom keymaps.
- Independent split/editor-only layouts and mutually exclusive Normal, Zen, Focus, and Typewriter writing modes.
- Optional best-effort editor/preview scroll synchronization.
- Configurable editor and reading typography with a canonical 14 px editor fallback.
- System, light, and dark themes, plus selectable theme transitions.
- Markdown preview support for GFM-related content, tables, task lists, emoji, syntax highlighting, math, and Mermaid.
- Document safety: dirty-state handling, external-change conflict decisions, atomic settings/recovery snapshots, cursor/selection restoration, and safe close flows.
- Self-contained HTML export and system Print / Save as PDF.
- Optional spellchecking and personal dictionary support.
- Linux-first packaging intent for x86_64 and ARM64 / aarch64.

This is an implementation overview, not a release-readiness claim. For exact behavior, consult the source, tests, and dated audit/QA records.

## Versioning

- Canonical version: `26.12.1`, declared in `package.json`.
- `npm run check:version` verifies `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and the `hanji` entry in `src-tauri/Cargo.lock`.
- The release workflow rejects a tag that does not equal the canonical package version.
- `AboutDialog` reads the runtime version and uses a neutral fallback if it is unavailable.

## Current visual system

The current application no longer matches the older “Graphite / Milk Glass” description found in older status notes.

- Light: warm editorial paper surfaces and graphite text; the final light cascade disables the earlier experimental body grain/coffee decorations.
- Dark: matte graphite surfaces.
- Brand primitives: Graphite, Paper, Terracotta, Stone, Teal, and Sage.
- UI typography: Inter.
- Editor typography options: Commit Mono, Recursive Mono, IBM Plex Mono, and DM Mono.
- Reading typography options: Literata, Source Serif 4, and Alegreya.

The detailed, source-linked reference is the [Design system](design/README.md); effective theme values are recorded in [Design tokens](design/design-tokens.md).

## Architecture and quality references

- [Architecture decisions](decisions/README.md)
- [Quality contracts and QA evidence](quality/README.md)
- [Implementation roadmap](roadmap.md)
- [Consistency audit plan and checkpoints](audits/2026-12-27-consistency-audit-plan.md)
- [Final verification](audits/2026-12-27-final-verification.md)
- [Agent instructions](../AGENTS.md)

## Verification status

Checks run during Phase 5 final verification on the current branch:

- `npm ci`: passed with 0 vulnerabilities.
- `npm run check:version`: passed; all version metadata equals `26.12.1`.
- `npm run typecheck`: passed with 0 errors and 50 pre-existing Svelte warnings across 7 files.
- `npm run lint`: passed.
- `npm test`: 42 test files, 264 tests passed.
- `cargo fmt --check`, `cargo clippy -- -D warnings`, and `cargo test`: passed; 10 Rust tests passed.
- `npm run tauri build`: passed, producing AppImage and `.deb` artifacts for the host architecture.
- Packaged AppImage and extracted `.deb` smoke checks passed as recorded in [Final verification](audits/2026-12-27-final-verification.md).

The final report documents the remaining native drag-and-drop, external-side-effect, watcher-overlap, TOCTOU, and release-operation limitations. This snapshot does not claim release acceptance or an integration decision.

## Maintenance note

Keep this file as a concise, current snapshot. Do not use this file as the source of truth for implementation details. Update it after inspecting the current branch; never modify source behavior merely to make this summary accurate.
