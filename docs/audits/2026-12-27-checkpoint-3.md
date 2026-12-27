# HANJI consistency audit — Checkpoint 3

- Date: 2026-12-27.
- Branch: `audit/2026-12-27-consistency`.
- Phase: Phase 3 — documentation and metadata corrections.
- Status: implementation and verification complete for review. Phase 4 and Phase 5 have not started.
- Base: accepted Phase 2 state (`3747fae`, `2aec7fb`, `5f2b57c`) plus post-review keymap fixes (`5c1c169`, `e0f6ef4`).

## Completed work

### DOC1 — ADR numbering

- Renamed `0004-linux-release-baseline.md` to `0005-linux-release-baseline.md` and updated its title.
- Added ADR 0005 to `docs/decisions/README.md`. There is now one ADR per number.

### DOC2 — Linux integration and `.txt` surfaces

- Updated current-product references from MDWriter to HANJI and the CLI command to `hanji`.
- Preserved `io.github.kurai021.mdwriter` and documented why.
- Documented `.txt` separately for each surface:
  - native Open dialog and Quick Open accept/edit `.txt`;
  - desktop associations remain `.md`/`.markdown`;
  - CLI and source-level drag-and-drop filtering accept `.md`/`.markdown`, not `.txt`.
- Kept native drag-and-drop in final packaged-app validation.

### DOC3 — design tokens

- Synchronized `docs/design/design-tokens.md` with the effective cascade in `src/app.css`, including the final light and dark refinements rather than earlier superseded theme blocks.
- Recorded effective light surfaces/text, dark accents, and the disabled body grain/coffee decorations.

### DOC4 — writing-mode exclusivity

- Corrected ADR 0003 and `docs/quality/writing-modes.md`: Normal, Zen, Focus, and Typewriter are mutually exclusive. Split/editor-only layout remains independent.
- Updated related acceptance wording and roadmap text that previously implied combined writing modes.
- Preserved per-document state/selection/undo/scroll invariants, Typewriter behavior, and best-effort scroll synchronization with its disable command.

### DOC5 — keymap contract

- Synchronized command IDs and bindings with the current registry: `tabs.next`, `tabs.previous`, `view.togglePreview`, `view.toggleZen`, `search.find`, `search.replace`, `preferences.toggle`, and `view.toggleScrollSync`, among others.
- Removed stale `fileTree.focus`/`tab.next` naming and documented the actual Save All binding, transient-surface bindings, unbound palette commands, and file-tree-local shortcuts.
- Documented conflict policy, platform-specific precedence, invalid-platform reporting, and the Command Palette as the visible shortcut reference.

### DOC6/DOC8 — Command Palette and HelpDialog boundary

- No new shortcut surface or Command Palette documentation expansion was added.
- HelpDialog remains GFM-only. Its only content change was to stop grouping implemented Mermaid support with incomplete automatic table-of-contents support.

### D15 — version metadata and runtime display

- Confirmed through local tags and GitHub Releases that `26.12.1` is the active release (`gh release list` marks it Latest; tag exists).
- Aligned `package.json` and `package-lock.json` from `26.12.0` to `26.12.1`; Cargo/Tauri/Cargo.lock already matched.
- Added `scripts/check-version.mjs` as `npm run check:version`, covering npm, Cargo, Tauri, and lockfile metadata. `prebuild` runs it before packaging.
- Added a release workflow check that rejects a tag different from `package.json` before building packages.
- `AboutDialog` now uses a neutral `unknown` fallback instead of a hardcoded release.
- Updated README and roadmap version/build guidance.

### DOC9 — current documentation and cosmetic residues

- Updated README, `docs/status.md`, `docs/roadmap.md`, `docs/README.md`, and the audit plan's stale execution-state assertions.
- Added links to the baseline and checkpoints.
- Corrected current-product cosmetic residues: capability description, spellcheck log prefixes, application root error, and current documentation references.
- Preserved persistent identifiers and internal names (`io.github.kurai021.mdwriter`, `mdwriter://open-files`, `mdwriter:typewriter-recenter`, `mdwriter-mermaid-*`, `mdwriterHighlight`, Rust library/module names) and historical QA/ADR references.

## Verification

| Check | Result | Notes |
|---|---|---|
| `npm run check:version` | Passed | All version sources equal `26.12.1`. |
| Release tag/version check logic | Passed locally | `26.12.1` accepted; `26.12` rejected against canonical `26.12.1`. No tag was pushed. |
| `npm run typecheck` | Passed with pre-existing warnings | 0 errors; 50 Svelte warnings across 7 files. |
| `npm run lint` | Passed | ESLint and Prettier checks passed. |
| `npm test` | Passed | 42 test files, 264 tests passed after the final file-tree shortcut regression test was added. |
| `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` | Passed | No formatting differences. |
| `cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings` | Passed | No warnings. |
| `cargo test --manifest-path src-tauri/Cargo.toml` | Passed | 10 Rust tests passed. |
| `npm run tauri build` | Passed | AppImage and `.deb` built with the version check active. |
| `git diff --check` | Passed | No whitespace errors. |

Final verification AppImage SHA-256: `b3dd2e5810b062b7b4bddba043d75836d83bf8181ed669d4b78c86d2889f46c2`. Final `.deb` SHA-256: `e98a35f79054ee7149a781627e547a160500895d9ba98628038a96e4dd4a9abc`.

## Limitations retained for final validation

- Phase 5 final packaging validation remains pending: `.deb` installation, actual drag-and-drop, printing, external-browser opening, notifications, visual Mermaid/KaTeX review, deterministic overlapping watcher reads, and the irreducible last-read/write TOCTOU window.
- The release workflow change was validated locally and by the successful build, but no tag was pushed and no GitHub release was published.
- ADR 0005 now records the current CI images and `stable` Rust toolchain. Pinning exact CI image digests and a Rust toolchain version remains a release-hardening follow-up, not part of this documentation correction.
- The AppImage was rebuilt after the version/metadata changes; full visual/manual acceptance remains a Phase 5 activity.

## Review gate

Phase 3 documentation and metadata corrections are complete for review. Checkpoint 3 is not self-approved. Phase 4 optional work remains unstarted.

## Subsequent final verification

Phase 5 final verification has since been completed and recorded in `docs/audits/2026-12-27-final-verification.md`. That report contains the final artifact hashes, complete check results, packaged validation, and remaining limitations.
