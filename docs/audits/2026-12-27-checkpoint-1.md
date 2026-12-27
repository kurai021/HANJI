# HANJI consistency audit — Checkpoint 1

- Date: 2026-12-27.
- Branch: `audit/2026-12-27-consistency`.
- Phase: Phase 1 — document integrity, security, and file operations.
- Status: implementation and verification complete for review. Phase 2 has not started.
- Base for this phase: `35d9e74` (`docs: add consistency audit execution plan`), with Phase 0 baseline recorded in `docs/audits/2026-12-27-baseline.md`.

## Completed work

### D2 — save race

- `DocumentFileService.writeDocument()` captures the written content snapshot and calls `DocumentManager.markSaved()` with that snapshot (`content` option added). Edits made during an in-flight write remain dirty and are not marked saved.
- Save and Close keeps the tab open and shows an error when the document changes while saving; it no longer closes over edits that occurred during the write.
- Added deferred-write tests in `DocumentFileService.test.ts` and `App.test.ts`.

### D1/D10 — external conflicts and recovery

- Added `ExternalChangeConflictError` (`changed` / `missing`) and `DocumentFileService.reload()`.
- Save performs an external check before writing:
  - a clean document changed on disk is reloaded from disk instead of overwritten;
  - a dirty document changed on disk requires explicit `overwrite` resolution;
  - a missing or unreadable file requires explicit `recreate` resolution;
  - Save As is not blocked by the external check;
  - Save All propagates the first conflict without overwriting.
- `ExternalChangeService` auto-reloads clean documents, flags dirty changed documents, marks missing files, and ignores watch results for documents closed while a read is in flight.
- `RecoveryService`:
  - clean recovered documents adopt the on-disk version;
  - dirty recovered documents preserve local content and mark `changed` or `missing` for an explicit conflict decision;
  - `discardDocuments()` rewrites the snapshot excluding discarded document IDs;
  - recovery writes are serialized so a delayed flush cannot restore a discarded snapshot.
- Added `ExternalConflictDialog.svelte` and status-bar `Changed on disk` / `Missing on disk` indicators.
- `App.svelte` routes conflicts for Save, Save All, close-tab, and close-window. Conflict actions support Cancel, Reload from disk (for changed files), Overwrite (or Recreate for missing files), and Save As. Reload failure, Save As cancellation/failure, and `missing` kind behavior are covered by tests.

### Window close with modified documents

- Added `CloseWindowDialog.svelte` with `Save all`, `Discard and close`, and `Cancel`.
- Extended the `WindowController` platform boundary with `exit()` and boolean/void results from `onCloseRequested()`. `TauriWindowController` only invokes `exit_app` when the handler does not return `false`, and resets its close guard on rejection.
- `App.svelte` now:
  - shows the close-window dialog only while unsaved documents remain;
  - keeps the window open when Save All is cancelled, when Save As is cancelled/fails, after partial Save All failure, or when recovery/preferences flush fails;
  - retains unsaved documents and communicates errors in the dialog;
  - discards dirty recovery entries on Discard and close, and restores recovery tracking if flush or exit fails;
  - surfaces recovery flush errors in the close-window dialog when closing with unsaved changes.
- `CloseDocumentDialog` and `CloseWindowDialog`/`ExternalConflictDialog` now ignore cancellation while an action is busy and disable actions during async work. `CloseWindowDialog` no longer misreports a dirty count of 1 when all documents are saved.

### D3/H1 — native commands and permissions

- Rust path authorization hardened in `src-tauri/src/lib.rs`:
  - `allow_opened_document` requires an existing absolute canonical file already allowed by the fs scope before granting its parent directory;
  - save targets are normalized/canonicalized before scope checks (`normalize_writable_document_path`);
  - `move_to_trash` normalizes/validates the parent/name and rejects out-of-scope paths;
  - `allow_document_asset` validates the document path against the scope before checking that the asset resolves inside the document directory;
  - CLI `markdown_paths` returns canonical paths, and setup/single-instance grant those paths with `allow_file`;
  - a navigation guard plugin restricts WebView navigation to app origins (and the configured dev origin in development).
- Added Rust tests for canonicalization, traversal, symlink escape, out-of-scope rejection, legitimate allowed paths, and navigation schemes.
- Capability narrowing in `src-tauri/capabilities/default.json`: replaced broad `opener:default`, `dialog:default`, `notification:default`, and `store:default` with the explicit commands used by `TauriPlatform`. Verified against plugin source that:
  - dialog `open`/`save` grant the selected path through `fs_scope.allow_file`;
  - the fs plugin grants dropped paths to the scope;
  - persisted scope restores dynamic scope patterns on restart;
  - `core:window` methods removed by the default capability are not called by current UI code (`exit_app` is a custom Rust command and `onCloseRequested` uses event listening).

### D4/H2/H3 — navigation, HTML, and CSP

- `MarkdownPreview` intercepts all non-`#` links and prevents default navigation. Only validated `http(s)` and `mailto` targets reach `platform.openExternal`, which validates them again.
- `MarkdownRenderer` strips `style`, `link`, `meta`, and `base` tags and filters inline styles through a narrow KaTeX-oriented allowlist; `position` is only allowed as `relative`. Tests cover malicious overlays, stylesheet/svg/math style stripping, and KaTeX layout preservation.
- Mermaid rendering uses Mermaid `securityLevel: 'strict'` and sanitizes SVG output with DOMPurify (existing behavior confirmed against H2 scope).
- Production `csp` no longer contains development WebSocket origins; they are kept only in `devCsp`. Added config tests and verified the release binary embeds the production CSP value.

### Post-review corrections (R1–R3)

- **R1 — flush failure blocks close.** `App.svelte` no longer allows a clean session to exit when either `recovery.flush()` or `preferencesService.flush()` rejects. Both errors are surfaced through the visible application error banner; dirty sessions also retain the close-window dialog error path. `RecoveryService` and `PreferencesService` keep a failed snapshot/update pending so a subsequent close attempt actually retries persistence rather than treating an empty pending state as success. A discard or newer update supersedes an in-flight failed flush.
- **R2 — overwrite authorization is version-bound.** `ExternalChangeConflictError` carries the exact `ExternalFileVersion` observed when the conflict was raised. The version contains decoded content, BOM/line-ending state, and an optional platform identity token. `App.svelte` passes that version back as `expectedVersion`; `DocumentFileService` re-reads immediately before writing and rejects stale authorization with a new conflict. A concurrent change B → C, a missing file that reappears, or a same-content rewrite with a new identity token cannot be overwritten using the earlier confirmation. Clean documents still take the safe auto-reload path.
- **R2 platform identity/TOCTOU limitation.** Tauri reads attach a best-effort `dev:ino:size:mtime:birthtime` token using the fs `stat` command (new `fs:allow-stat` capability); `MemoryPlatform` uses a monotonically increasing per-file revision. If `stat` is unavailable, the comparison falls back to decoded content plus text encoding. The platform still has no atomic compare-and-write primitive: the final pre-write read narrows but cannot eliminate the TOCTOU window before `writeTextFile`. A write from another process inside that window can still be overwritten; this cannot be prevented through the current platform boundary.
- **R3 — stale watcher reads cannot apply.** `ExternalChangeService` assigns a monotonically increasing generation per document for every watcher refresh. Results are applied only if they still belong to the latest generation and the document remains open. Stop invalidates outstanding generations. Tests force two reads to complete in reverse order and verify the newest version wins while the closed-document guard remains covered.
- Regression coverage was added for R1 (recovery and preferences failures with all documents clean), R2 (B → C, file reappearance, same-content identity change, UI re-prompt), R3 (reverse-order reads), and pending-flush retry behavior in `RecoveryService` and `PreferencesService`.

## Verification results

All results below were observed after the final Phase 1 source and test changes.

| Check                                                              | Result                            | Notes                                                                                |
| ------------------------------------------------------------------ | --------------------------------- | ------------------------------------------------------------------------------------ |
| `npm run typecheck`                                                | Passed with pre-existing warnings | 0 errors; 50 Svelte warnings across 7 files, unchanged from baseline.                |
| `npm run lint`                                                     | Passed                            | ESLint and Prettier checks passed.                                                   |
| `npm test`                                                         | Passed                            | 38 test files, 225 tests passed (baseline: 37 files, 181 tests; +1 file, +44 tests). |
| `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check`        | Passed                            | No formatting differences.                                                           |
| `cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings` | Passed                            | No warnings.                                                                         |
| `cargo test --manifest-path src-tauri/Cargo.toml`                  | Passed                            | 8 Rust tests passed (baseline: 4).                                                   |
| `npm run tauri build`                                              | Passed                            | Release binary and both bundles built successfully.                                  |
| `git diff --check`                                                 | Passed                            | No whitespace errors.                                                                |

New test coverage includes:

- deferred-write save race and close-tab retention;
- clean auto-reload, dirty changed-file conflict, missing-file recreation, Save As conflict path, Save All conflict propagation, recovery conflict on startup;
- conflict during close-tab and close-window (cancel, overwrite, Save As cancel/failure, reload failure);
- close-window Save all success, cancel, discard snapshot cleanup, partial Save All failure, recovery flush error, discard/exit failure recovery tracking;
- clean-session close blocking on recovery/preferences flush failure and retry of failed pending flushes;
- stale overwrite authorization (B → C), recreated-file version changes, same-content identity changes, and UI re-prompt;
- reverse-order concurrent watcher reads and closed-document protection;
- recovery snapshot discard serialization and discard failure behavior;
- Rust traversal/symlink/scope/asset/navigation tests;
- capability/CSP assertions;
- link-scheme interception and HTML/style sanitization.

Build bundles produced:

- `src-tauri/target/release/bundle/appimage/HANJI_26.12.1_aarch64.AppImage` (111.75 MiB)
- `src-tauri/target/release/bundle/deb/HANJI_26.12.1_arm64.deb` (9.58 MiB)

## Limitations and checks not yet performed

- Interactive real-package validation of native open/save dialogs, CLI arguments, drag-and-drop, external conflicts, recovery after kill, close flow, printing, and `.txt` behavior by surface was not performed during Phase 1. Automated UI tests use `MemoryPlatform`, and the build confirms the capability/CSP configuration compiles and packages, but it cannot exercise native dialogs or OS file watcher events. These remain for Phase 5 manual validation and are required before release acceptance.
- `ExternalChangeService` behavior is covered with memory-platform watcher events; real OS watcher behavior has not been exercised manually.
- R2's TOCTOU window is mitigated, not eliminated: the current platform has no atomic compare-and-write primitive. Real-package testing of the B → C race and of `stat`-based identity changes across replacement/rename remains required. When `stat` is unavailable or returns no usable identity, only decoded content and encoding are compared.
- H2 handling covers raw HTML and Mermaid's sanitized SVG path; a visual check of preview/Mermaid/KaTeX rendering in the packaged app remains for Phase 5.
- Phase 2 items remain untouched, including H5 duplicate drag-and-drop delivery, D5/D6/D7 keymap and Command Palette work, D8/D9/H7/H14 recovery items, H6 file tree, D11/D12/H16 CLI/drag-and-drop lifecycle and startup races, H15 SplitView scroll synchronization, and D14 font fallback alignment.
- `.txt` support by surface is still inconsistent between dialogs/Quick Open and Rust CLI `markdown_paths` filtering; this is recorded for Phase 2 verification/documentation work.
- Version metadata mismatch (`package.json` `26.12.0` vs Cargo/Tauri `26.12.1`) remains as recorded in Phase 0 and is scheduled for Phase 3 (D15).
- Phase 1 was committed on the audit branch as `13d0346`. The R1–R3 review fixes remain uncommitted pending review; no commit was created for them and `master` was not modified.

## Review gate

Checkpoint 1 is ready for owner review. Do not start Phase 2 until the Phase 1 results and scope are accepted.
