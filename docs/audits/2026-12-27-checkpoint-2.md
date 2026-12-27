# HANJI consistency audit — Checkpoint 2

- Date: 2026-12-27.
- Branch: `audit/2026-12-27-consistency`.
- Phase: Phase 2 — functional contracts, keymap, Command Palette, recovery, file tree, CLI/drag-and-drop, and interaction contracts.
- Status: implementation and verification complete for review. Phase 3 has not started.
- Base: Phase 1 and post-review R1–R3 fixes (`13d0346`, `c0e0aca`), plus the AppImage validation record (`98872cd`).

## Completed work

### D5 — Save All shortcut

- Reassigned `file.saveAll` from `Mod+Alt+S` to the unused `Mod+Alt+Shift+S`.
- Editor `Mod+Alt+S` remains the Markdown strikethrough command.
- Updated `docs/quality/keymap-contract.md` and added keymap/App tests that execute both shortcuts from editor focus.

### D6 — keymap override validation and reporting

- Post-review correction: platform-specific overrides now replace the generic binding only on their platform. The generic binding is retained with a platform exclusion, so it continues to work on other platforms; multiple platform overrides accumulate correctly.
- Post-review correction: persisted `platform` values are validated against `linux`, `macos`, and `windows`. Invalid strings are preserved by `parsePreferences()` so the resolver can report the new `invalid-platform` issue; non-string values are rejected as malformed preferences. The diagnostic is surfaced in the application error banner.
- Conflict detection is evaluated on the override's platform (or all platforms for a generic override), independent of the host OS.
- Command Palette shortcut labels use the same platform-availability check, avoiding display of an excluded generic shortcut.
- Added Linux, macOS, and Windows tests for precedence, accumulation, conflicts, and shortcut display.
- Added `resolveKeymapOverrides()`, which returns the effective bindings plus structured issues instead of silently dropping configuration.
- Unknown commands, malformed keys, invalid contexts, and conflicts are reported without blocking startup.
- Conflict policy: a conflicting override is rejected and the existing binding remains active; an override may not steal another command's shortcut in the same context.
- `App.svelte` surfaces issues in the existing visible error banner and clears that warning when the configuration becomes valid.
- Kept `applyKeymapOverrides()` as a compatibility wrapper.

### D7/H12 — availability and Command Palette execution

- `CommandRegistry.execute()` accepts an optional context and rejects commands that are not available there.
- `attachKeymap()` passes the resolved context into execution.
- Command Palette receives the context captured when it opened, filters out commands unavailable in that context, and executes through the registry with the same context.
- `getCommandContext()` now recognizes file-tree and tab-strip focus.
- Marked the self-referential `palette.show` entry as not shown inside the palette; its shortcut still works.
- Added tests for context filtering and real execution of a visible palette command.

### H13 — file-tree keyboard actions

- Kept file-tree actions local rather than forcing them through the command registry.
- Added working `Mod+N` (new file) and `Mod+Shift+N` (new folder) handlers when the tree has focus, preventing the global new-document shortcut from leaking into the tree.
- Existing F2/Delete actions remain covered by component tests.

### D8/D9 — recovery cursor and immediate post-save snapshot

- Recovery snapshots now persist all CodeMirror selection ranges and the main selection index in an optional `selection` field; older snapshots without it remain valid.
- Restore clamps selection positions to the restored content and tolerates malformed/missing selection data.
- Successful Save, Save As, Save All, conflict-resolution saves, and close-save flows call `recovery.flush()` immediately, preventing a stale debounce snapshot after a completed save.

### H7 — atomic settings/recovery writes

- Confirmed `tauri-plugin-store` uses `std::fs::write`, which is not atomic.
- Replaced `store.save()` calls with a serialized `save_store_atomic` native command:
  - writes a temporary file in the app data directory;
  - flushes/syncs it;
  - renames it over `settings.json`;
  - removes the temporary file on failure;
  - restricts the command to `settings.json`.
- `TauriPlatform.writeJson()` serializes writes through one chain and sends the complete store contents to the atomic writer.
- Removed the now-unused `store:allow-save` permission; added the required `store:allow-entries` permission.
- Added Rust tests for complete replacement and preservation of the previous file when the temporary write fails.

### H14 — clean documents in recovery

- Retained the current session-recovery behavior: clean saved tabs may be restored, but they adopt the on-disk version and remain clean rather than reappearing dirty.
- Dirty recovered documents still require an explicit conflict decision through the Phase 1 policy.
- This satisfies the acceptance requirement that saved clean documents do not reappear as dirty without narrowing existing session restoration.

### H6 — file-tree traversal

- Recursive collection now tracks visited directories, caps depth at 64, stops at the file limit, ignores symlink entries, and rejects paths outside the opened root.
- Added tests with symlinks, cycles, out-of-root entries, and limits.

### D11/D12/H5/H16 — platform instances and file-open lifecycle

- Removed `DocumentEditor`'s private `createPlatform()` and `DocumentFileService`; all file opening now uses the application's shared platform/service, recents, and error handling.
- Moved `onOpenFiles` and initial-file consumption to `App.svelte`, so they are not tied to the editor component's lifecycle.
- Added an application-level open queue: paths are deduplicated while queued, processed sequentially, errors are shown in the shell, and initial/event paths wait until recovery restoration completes.
- Start external watchers after recovery restoration to avoid startup races.
- Removed the redundant Tauri `onDragDropEvent` listener; native `mdwriter://open-files` is now the single delivery path, while `plugin-fs` continues to grant dropped paths natively.

### H15 — SplitView scroll synchronization

- Added best-effort proportional editor/preview scroll synchronization in `SplitView`.
- Added persistent `scrollSyncEnabled` (default `true`) and the `view.toggleScrollSync` command (“Toggle Preview Scroll Sync”) so synchronization can be disabled.
- Added component tests for synchronization and the disabled state, plus preference and palette execution tests.

### D14 — canonical font fallbacks

- Aligned `parsePreferences()` fallback from 16 px to 14 px.
- Aligned the editor CSS fallback from `16px` to `14px`.
- Added tests for missing and invalid font-size values.

## Automated verification

| Check                                                              | Result                            | Notes                                        |
| ------------------------------------------------------------------ | --------------------------------- | -------------------------------------------- |
| `npm run typecheck`                                                | Passed with pre-existing warnings | 0 errors; 50 Svelte warnings across 7 files. |
| `npm run lint`                                                     | Passed                            | ESLint and Prettier checks passed.           |
| `npm test`                                                         | Passed                            | 41 test files, 261 tests passed.             |
| `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check`        | Passed                            | No formatting differences.                   |
| `cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings` | Passed                            | No warnings.                                 |
| `cargo test --manifest-path src-tauri/Cargo.toml`                  | Passed                            | 10 Rust tests passed.                        |
| `npm run tauri build`                                              | Passed                            | AppImage and `.deb` built successfully.      |

## AppImage smoke validation

The rebuilt AppImage was exercised with isolated HOME/XDG directories and the same WebKit-inspector harness used for Checkpoint 1:

- `file.saveAll` from editor focus used `Mod+Alt+Shift+S` and wrote the file.
- The new atomic settings writer preserved `preferences`, `recents`, and `recovery` in one valid `settings.json`; restart restored the saved theme and session.
- Launching a second instance with another Markdown file opened it in the existing window, focused it, and added both paths to recents without a duplicate tab.
- Post-review keymap check: with a Linux-only `file.saveAll` override, the old generic Save All shortcut no longer saved on Linux while the override shortcut saved successfully.

AppImage SHA-256: `3b0224ad072bf6c4c1b52d9f45ec5ee3eb3d47aa6ec32928a8ce33c7534d7b39`.

## Limitations retained for final validation

- The AppImage limitations recorded in Checkpoint 1 remain open for Phase 5 final validation: `.deb` installation, drag-and-drop, printing, external-browser opening, notifications, visual Mermaid/KaTeX rendering, deterministic overlapping watcher reads, and the irreducible last-read/write TOCTOU window.
- Actual drag-and-drop was not exercised in the package. The duplicate-delivery fix is covered by the Tauri platform test and native-source review; single-instance CLI delivery was exercised in the AppImage.
- Crash-during-write behavior was tested at the Rust helper level and the AppImage persisted settings correctly, but an actual power-loss/kill exactly during the atomic rename was not forced.
- Scroll synchronization has unit coverage, but visual behavior with large rendered documents and preview scrolling still needs package-level review.
- Phase 3 documentation/metadata work has not started.

## Review gate

Phase 2 implementation and automated/package smoke verification are complete for review. Checkpoint 2 remains pending owner acceptance; it is not self-approved. Do not start Phase 3 until the Phase 2 results and scope are accepted.

## Subsequent verification

Phase 3 corrections and Phase 5 final verification were completed after this checkpoint. See `docs/audits/2026-12-27-checkpoint-3.md` and `docs/audits/2026-12-27-final-verification.md` for the current state.
