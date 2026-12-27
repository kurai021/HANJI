# HANJI consistency audit — Phase 5 final verification

- Date: 2026-12-27.
- Branch: `audit/2026-12-27-consistency`.
- Scope: final verification of the accepted Phases 1–3 state. Optional Phase 4 improvements were not opened.
- Starting point: the isolated audit branch based on `master` at `3b75ad3`; this report is committed as the final audit record.
- `master` was not modified, merged, or rebased.

## Final artifacts

| Artifact | SHA-256 |
| --- | --- |
| `HANJI_26.12.2_aarch64.AppImage` | `07c5846e5dc9071afd600cbfcda1e6b23cacb2ad7db3a37ce64a61267c15e9a7` |
| `HANJI_26.12.2_arm64.deb` | `d82c6d02ebc5157048abf2a0d4f1ddc809da389ff2b838607b90dbbc2c2aa731` |

The build was produced after the Phase 3 version/metadata changes. Rebuilding
changes artifact hashes, so these values are specific to this final
verification build.

## Full baseline checks

| Check | Observed result |
|---|---|
| `npm ci` | Passed: 339 packages installed, 0 vulnerabilities. |
| `npm run check:version` | Passed: all version sources equal `26.12.2`. |
| `npm run typecheck` | Passed with pre-existing warnings: 0 errors, 50 Svelte warnings in 7 files. |
| `npm run lint` | Passed: ESLint and Prettier. |
| `npm test` | Passed: 42 test files, 264 tests. |
| `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check` | Passed. |
| `cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings` | Passed. |
| `cargo test --manifest-path src-tauri/Cargo.toml` | Passed: 10 Rust tests. |
| `npm run tauri build` | Passed: AppImage and `.deb` produced with the version check active. |
| `git diff --check` | Passed. |

The remaining warnings are the same pre-existing Svelte warnings recorded in
the baseline and the non-blocking Vite chunk-size warning. No check was
reported as passing without being executed.

## AppImage validation

The final AppImage was launched directly with isolated HOME/XDG directories.
DOM assertions and user actions were driven through WebKit's remote inspector,
external file writes were performed by the shell, and native dialogs were
driven through Hyprland keyboard shortcuts.

| Flow | Result |
|---|---|
| Startup, CLI, and runtime version | Passed: `.md` argument opened; `.txt` argument was ignored; About showed runtime version `26.12.2`. |
| Save All and atomic settings | Passed: editor Save All used `Mod+Alt+Shift+S`; `settings.json` remained valid with `recents` and `recovery`; recovery content matched saved content. |
| Single-instance CLI | Passed: a second invocation opened `b.md` in the existing window, focused it, and added both paths to recents without a duplicate tab. |
| Clean external reload | Passed: external writes to a clean document updated the editor and ended at the latest version after 20 rapid writes plus a final write. |
| R2 B → C conflict | Passed: confirming overwrite of B was rejected after C appeared; C remained intact; a fresh confirmation wrote the local version. |
| R1 clean flush failure | Passed: read-only storage blocked close with a visible permission error; restoring permissions and retrying close persisted recovery. |
| Recovery after forced termination | Passed: `SIGKILL` and restart restored the dirty draft and unsaved state. |
| Discard and close | Passed: the window exited and the discarded dirty document was removed from the recovery snapshot. |
| Mermaid and KaTeX | Passed: preview contained rendered KaTeX and a Mermaid SVG with no Mermaid error node. |
| Scroll synchronization | Passed: editor scrolling moved the preview proportionally; toggling **Toggle Preview Scroll Sync** made manual scrolling independent. |
| Print path | Passed: the Print / Save as PDF command opened the native print dialog; Escape dismissed it without printing. |

## Debian package validation

`dpkg-deb` is not installed on this Arch host, so the package was inspected and
extracted with `ar`/`tar` rather than installed system-wide. The extracted
`usr/bin/hanji` was launched with isolated HOME/XDG directories and its bundled
resources:

- startup and `.md` CLI open passed;
- editing and Save All wrote the file;
- `settings.json` contained valid `recents` and `recovery` data written by the
  atomic settings path.

The `.deb` desktop file declares `Exec=hanji %F`, `MimeType=text/markdown`, and
the HANJI application name/icon.

## Remaining known limitations

These are documented constraints, not hidden failures:

- **Native drag-and-drop:** source filtering and the single native event path
  are covered by tests/review. An attempt to synthesize an OS-level drag from
  a GTK source did not complete in this environment, so packaged drag-and-drop
  remains unverified. No product defect was observed in that attempt.
- **External browser and notifications:** opening an external browser or
  notification would cause host side effects and was not exercised. Link
  validation/interception is covered by unit tests; no current UI path calls
  `Platform.notify()`.
- **Concurrent watcher reads:** the deterministic reverse-order read test
  covers generation handling. Real OS watcher events were exercised with rapid
  writes, but exact read overlap cannot be forced through the package.
- **Last-read/write TOCTOU:** re-reading immediately before writing and the
  identity/version token reduce the window but cannot eliminate it without an
  atomic compare-and-write primitive.
- **Atomic write crash:** Rust tests cover complete replacement and a failed
  temporary-file write preserving the previous file. An actual power loss or
  kill exactly during rename was not forced.
- **Release operations:** no tag was pushed and no GitHub release was
  published. Exact CI image digests and Rust toolchain versions remain a
  release-hardening follow-up.

## Documentation consistency

- ADRs are numbered 0001–0005 without duplicates.
- Writing-mode documentation is mutually exclusive; HelpDialog remains
  GFM-only and separate from Command Palette.
- Platform documentation distinguishes `.txt` support by surface.
- Version metadata and the release check agree on `26.12.2`.
- The audit plan, status, README, and checkpoint documents now reflect the
  executed phases and this final verification record.
- Persistent `mdwriter` identifiers and internal event names remain intact.

## Final review adjustment

A final diff review found that tree-level shortcuts were attached only to the
scroll container, so focus on tree action buttons could fall through to global
shortcuts. Shortcut delegation now lives on the outer file-tree container,
ignores text inputs, and has a regression test for the New file button. The
final suite is 264 tests; the artifacts above were rebuilt after this fix.
The adjustment is covered by component tests; the previously exercised
package flows are unchanged.

## Conclusion

Final automated checks and the packaged AppImage/.deb validation described
above are complete for owner review. The audit has no unrecorded failing
checks and no open implementation blocker from Phases 1–3. The remaining
limitations are explicit above. Phase 4 remains optional and unstarted; closure
and any integration decision remain with the owner.
