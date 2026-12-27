# HANJI consistency and robustness audit — execution plan

- Status: final consolidated plan; Phases 0–3 and Phase 5 final verification are complete for owner review. Phase 4 remains optional and unstarted.
- Plan date: 2026-12-27.
- Repository baseline inspected during planning: `master` at `3b75ad3` (`docs: clarify agent use of design references`).
- Execution branch: create a new branch from the current `master` at execution time; suggested name `audit/2026-12-27-consistency`. Do not work on `master`.
- Scope: documentation-versus-implementation consistency, data integrity, security, recoverability, technical debt, and a phased correction strategy.
- Execution authorization: granted for the audit branch and for Phases 0 through 3 as recorded in the checkpoint documents.

This file records the approved audit plan so that execution does not depend on prior conversation context. It describes planned work, not implemented behavior.

## 1. Principles and authority

1. Current source and configuration are the source of truth for describing existing behavior.
2. ADRs, quality contracts, and design documents are compared against the implementation and against confirmed product decisions.
3. A documentation discrepancy does not automatically justify changing code.
4. An implementation that contradicts an ADR does not automatically mean the implementation is wrong; first determine whether the ADR still represents the active decision.
5. Do not introduce features, abstractions, or refactors that do not address a demonstrated problem.
6. Do not modify `master`. All execution happens on a new branch from the current `master`.
7. Do not change confirmed product decisions to satisfy audit recommendations.
8. Preserve unrelated user work and never use destructive Git operations to undo audit work.

## 2. Confirmed product decisions to preserve

### 2.1. Writing modes

Normal, Zen, Focus, and Typewriter are mutually exclusive modes:

- Normal: no special mode active.
- Zen: reduces surrounding interface chrome.
- Focus: dims non-active lines.
- Typewriter: keeps the caret vertically centered through automatic scrolling.

Preserve the current `WritingMode` model, exclusive behavior, and existing exclusivity tests. Do not implement orthogonal modes, mode composition, or combined Zen + Focus + Typewriter behavior. Correct only documentation that incorrectly describes modes as combinable.

### 2.2. Design tokens

The design-token system already exists. Do not rebuild its architecture, redesign the palette, or introduce a new theming system. Compare `docs/design/design-tokens.md` with the effective cascade in `src/app.css` and document the current system. Investigate duplicated or overlapping CSS declarations only to determine whether they cause concrete problems. CSS consolidation is optional technical debt, not a mandatory refactor.

### 2.3. HelpDialog

`HelpDialog` has one responsibility: present information about GitHub Flavored Markdown (GFM) support in HANJI. Do not turn it into a help center, shortcut reference, command guide, tutorial, or new documentation surface. Correct only inaccurate or outdated GFM information within its current scope.

### 2.4. Command Palette and resolved DOC6

`Command Palette` is independent of `HelpDialog`. It is the visible mechanism for discovering commands and their shortcuts. DOC6 is satisfied by `Command Palette`:

- no second shortcut table or shortcut-reference dialog is needed;
- do not modify `HelpDialog`;
- do not add new discovery functionality.

The only remaining Command Palette audit points are:

1. Coverage: verify that the palette lists all programmed commands that are applicable in the current context, without omissions or incoherent entries.
2. Real execution: verify that selecting each palette entry actually runs the command and performs the expected action, rather than merely closing the palette, doing nothing, or failing silently.

No broader palette redesign, shortcut-discovery feature, or documentation expansion is in scope. Record coverage or execution findings only.

### 2.5. Keymap

The keymap is an independent contract covering command-to-shortcut associations, command IDs, precedence, availability context, overrides, and conflicts. Audit it against the actual registry and dispatch behavior. Do not use `HelpDialog` as a substitute for keymap documentation.

### 2.6. Compatibility and residual names

Preserve `io.github.kurai021.mdwriter`, existing internal event names, persistent storage identifiers, and internal names containing `mdwriter`, unless a demonstrated need and an explicit migration plan justify a change. Classify residual `MDWriter` / `mdwriter` names by function before changing any of them. Cosmetic residues such as log prefixes, visible error text, capability descriptions, and platform-documentation references may be corrected separately without renaming persistent identifiers.

### 2.7. Rejected recommendations

Do not reintroduce these discarded recommendations:

- making writing modes orthogonal or combinable;
- rebuilding or redesigning the token system or palette;
- expanding `HelpDialog` into a help or shortcut center;
- adding a second shortcut reference table;
- restricting `.txt` opening by default;
- indiscriminately renaming internal or persistent `mdwriter` identifiers;
- forcing every file-tree action through the command registry;
- treating CSS consolidation as mandatory;
- treating Command Palette discoverability as a separate shortcut-reference problem beyond the two scoped checks above;
- classifying every non-HTTP(S) link, canonicalized path, stale snapshot, or duplicate platform instance as a confirmed P0 defect without validation.

## 3. Findings observed in code and pending validation

The following are observations from static inspection and existing tests, not yet reproduced defects unless explicitly stated. Each item records the observed condition, demonstrated impact, confirmed severity, pending validation, and recommendation. No item is closed until the required validation is complete.

| ID | Observed condition | Demonstrated impact | Confirmed severity | Pending validation | Recommendation |
|---|---|---|---|---|---|
| D1 | `ExternalChangeService` computes `externalStatus`, but the save path does not consult it and the UI does not surface it (`src/lib/files/ExternalChangeService.ts`, `src/lib/documents/DocumentFileService.ts`, `src/App.svelte`). | A save after an external modification can overwrite that version; reproduce with two writers before closing. | High impact on data integrity; automated reproduction pending. | Open a document, modify it externally, then exercise Save, Save All, and SaveAndClose; repeat after deleting the file. | Implement the approved conflict policy: safe reload for clean documents, explicit confirmation for dirty documents, explicit decision for missing/inaccessible files. |
| D2 | `writeDocument()` writes a content snapshot, but the subsequent save flow marks the document saved using the editor's current content rather than necessarily the written snapshot. | A document can be marked clean while disk is stale; `saveAndClose()` could close and lose changes made during an in-flight write. | High if reproduced; condition is visible in the code. | Test with a `MemoryPlatform` whose write promise is deferred; type during the write; verify dirty state and `saveAndClose()`. | Capture the written snapshot, call `markSaved` against that snapshot, and refuse to close if the editor changed after the captured write. |
| D3 | `allow_opened_document` receives a renderer-supplied path, canonicalizes it, and grants its parent directory without checking provenance (`src-tauri/src/lib.rs`). | Not demonstrated. Requires a compromised renderer and an invocable command in that context. | Unconfirmed; potential high. | Inspect capabilities, CSP, command exposure, trusted input paths, and whether an actual privilege-expansion path exists. | If confirmed, authorize only paths originating from trusted dialog, CLI, drag-and-drop, or recents flows, or reduce the granted scope. Add Rust security tests. |
| D4 | `MarkdownPreview` intercepts `http(s)` and `mailto`; other links fall through to default WebView behavior. DOMPurify permits rich HTML. | Not demonstrated. Depends on Tauri/WebKitGTK navigation policy, allowed schemes, and CSP. | Unconfirmed; potential medium/high. | Test relative links, `file:`, custom schemes, `data:`, and `javascript:`; review HTML with `style`; inspect navigation policy and effective CSP. | If impact is confirmed, intercept disallowed destinations and harden configuration without breaking valid internal links, local images, KaTeX, or Mermaid. |
| D5 | `file.saveAll` and `markdown.strikethrough` share `Mod+Alt+S`; `resolveKeybinding()` prefers the editor context. | Save All does not respond when the editor has focus. | Medium, confirmed functional defect. | Add a resolution test and an execution test from the editor. | Reassign Save All to a verified unused shortcut and update the keymap contract and tests. |
| D6 | `applyKeymapOverrides()` silently ignores invalid overrides and does not detect conflicts; persistence parsing is basic. | Contract requirement to report conflicts is not met; invalid overrides can remain silent. | Medium/low, confirmed contract gap. | Test invalid, duplicate, and conflicting persisted overrides; verify whether a UI exists or only persistence. | Validate and report per contract without blocking startup; define conflict policy. |
| D7 | `registry.isAvailableIn()` is not applied at the reviewed dispatch points; keymap and Command Palette filter by other criteria. | Not demonstrated; a command might be shown or executed outside its context. | Unconfirmed. | Audit each registered command, context, and palette filter with availability and execution tests. | Apply contextual availability if a concrete mismatch is confirmed. Do not add a general abstraction without need. |
| D8 | `RecoveryDocument` does not persist cursor or selection; it stores content, metadata, scroll, and external state. | Contract mismatch if ADR 0002 still requires cursor persistence; UX impact to be confirmed. | Low/medium, pending contract validity. | Re-check ADR 0002 and product expectation; test restoration of position. | If still required, add versioned compatible fields. If not, update the contract. |
| D9 | Recovery snapshots are updated with a debounce; there is no guaranteed immediate flush after save. | A snapshot could be stale if the app closes abruptly immediately after saving. Not reproduced. | Potential medium. | Simulate save, abrupt close, and restart while controlling the debounce timer. | If reproduced, force flush or invalidation after save. Keep any format change backward compatible. |
| D10 | `RecoveryService.restoreDocument()` marks `externalStatus: 'changed'`, but no visible UI lets the user choose between recovered and on-disk versions. | Risk of overwriting an external version when saving after recovery; linked to D1. | High as an integrity requirement; reproduction pending. | Restore against a changed or deleted file and exercise Save and SaveAndClose. | Unify recovery conflict handling with the approved conflict policy and require an explicit choice. |
| D11 | `DocumentEditor` constructs its own `createPlatform()` and its own `DocumentFileService` instead of using the shared instance. | Not demonstrated by itself; could affect recents, error handling, or lifecycle. | Low/unconfirmed. | Trace open, error, recents, and event flows across both instances. | Share the platform or service only if a concrete inconsistency is demonstrated. |
| D12 | `onOpenFiles` listeners and initial-file consumption are tied to `DocumentEditor` mounting. | Possible lost events when no editor is mounted or during a race with recovery. | Potential medium. | Test startup with no documents, CLI/drag-and-drop, and concurrent recovery. | If confirmed, own reception at application level with queuing and visible errors. |
| D13 | In `PersonalDictionaryService`, a rejected write leaves `writeQueue` rejected for subsequent operations. | Later operations fail until restart; directly demonstrable with a unit test. | Medium, confirmed. | Test a failed write followed by another dictionary operation. | Recover the queue after each error and isolate failures per operation. |
| D14 | Default editor font size is 14 px, but `parsePreferences()` and editor CSS fall back to 16 px. | Missing or corrupt preferences can yield 16 px instead of the canonical value. | Low, confirmed. | Test parsing with missing, invalid, and boundary values; inspect editor CSS fallback. | Align all fallbacks to 14 px without changing typography or adding a preference. |
| D15 | `package.json` reports `26.12.0`; `Cargo.toml` and `tauri.conf.json` report `26.12.1`; `AboutDialog` hardcodes `26.12.1` as a fallback. | Displayed and packaged versions can diverge. | Low/medium, confirmed metadata issue. | Verify the current release tag and artifacts; inspect all version consumers. | Confirm whether `26.12.1` is the active release, align metadata, and establish a single source of truth. |

### 3.1. Additional hypotheses requiring validation

| ID | Hypothesis | Required validation | Priority if confirmed |
|---|---|---|---|
| H1 | `move_to_trash` may be vulnerable to traversal or insufficient canonicalization. | Rust tests with `..`, symlinks, out-of-scope paths, and legitimate allowed paths. | High/medium security. |
| H2 | Raw HTML with styles may cause overlap or UI redress in the preview. | Malicious fixtures, DOM tests, and review of DOMPurify configuration. | Medium security. |
| H3 | Production CSP may retain development origins. | Inspect `src-tauri/tauri.conf.json` and the packaged application's effective CSP. | Medium hardening. |
| H4 | Current close behavior may lose changes if recovery fails or is stale. | Test closing with changes, snapshot failure, kill, and restart. | High integrity; covered by the approved close requirement. |
| H5 | Drag-and-drop may be delivered twice. | Review the native window event and Tauri `onDragDropEvent`; manual or automated test. | Low/medium. |
| H6 | File-tree traversal may follow symlinks or encounter cycles. | `FileTreeService` tests with symlinks, cycles, and depth limits. | Medium security. |
| H7 | `plugin-store` may not guarantee atomic recovery writes. | Inspect the plugin/version implementation and simulate a mid-write failure. | Medium integrity. |
| H8 | Concurrent Mermaid rendering between preview and export may mix state or mutate stale DOM. | Concurrency, cancellation, and global-state tests. | Medium. |
| H9 | Single-`requestAnimationFrame` scroll restoration may fail in long documents. | Test with a large document and real layout. | Medium UX. |
| H10 | Spellcheck without debounce and global snapshot updates per keystroke may degrade performance. | Benchmark with large documents and many words. | Medium performance. |
| H11 | Concurrent `RecentsService` writes may lose updates. | Test deferred and overlapping writes. | Low. |
| H12 | Command Palette may show or execute commands outside their available context. | Context-specific filtering and execution tests; inspect `isAvailableIn()`. | Medium functional. |
| H13 | File-tree actions outside the command registry are a relevant architectural deviation. | Compare ADR 0003 with navigation and inline editing; identify only actions actually affected. | Low/medium. |
| H14 | Recovery captures clean documents or lacks recovered-versus-disk choice. | Review contract and tests; inspect snapshot content and restoration behavior. | Low/medium. |
| H15 | SplitView lacks scroll synchronization despite the contract. | Compare contract/roadmap with implementation and decide whether still required. | Medium functional. |
| H16 | Recovery and initial CLI/drag-and-drop opening may race or duplicate paths. | Startup test with initial files and recovery together. | Medium. |

## 4. Documentation gaps and proposed corrections

| ID | Affected document | Discrepancy | Proposed correction |
|---|---|---|---|
| DOC1 | `docs/decisions/` and its index | Two ADRs are numbered `0004`; the index omits `0004-linux-release-baseline.md`. | Renumber the Linux release baseline ADR to the next sequential number (`0005`) and update the index and references. |
| DOC2 | `docs/platform/linux-desktop-integration.md` | Refers to MDWriter and `mdwriter`; current product/binary is HANJI/`hanji`. Says `.txt` is not claimed, but the application accepts it in open dialogs and Quick Open. | Update names. Document application support, desktop associations, CLI, and drag-and-drop separately. Verify each mechanism before claiming behavior. |
| DOC3 | `docs/design/design-tokens.md` | Light/dark values do not match the final cascade in `src/app.css`; duplicate blocks make the effective value unclear. | Document the effective values. Investigate duplicates only if they cause a concrete problem. |
| DOC4 | ADR 0003 and `docs/quality/writing-modes.md` | Describe modes as combinable; implementation and tests define them as mutually exclusive. | Correct both to reflect Normal/Zen/Focus/Typewriter as exclusive modes. |
| DOC5 | `docs/quality/keymap-contract.md` | Obsolete IDs (`tab.next`, `zen.toggle`, `find.show`, `replace.show`) and missing existing commands/shortcuts. | Synchronize with the actual registry and bindings, together with D5 and D6. |
| DOC6 | `docs/quality/acceptance-criteria.md` | Visibly required shortcut reference. | Resolved: Command Palette satisfies the criterion. Do not add a second shortcut table, change HelpDialog, or add new functionality. Audit only palette coverage and real command execution. |
| DOC7 | `src/lib/components/HelpDialog.svelte` | Some GFM statements may be outdated; verify, for example, the Mermaid description against the renderer. | Verify only GFM statements within its current scope and fix only inaccuracies. Do not expand HelpDialog. |
| DOC8 | Command Palette documentation | Removed from the pending list by owner clarification. | Do not expand documentation or product scope for Command Palette; limit audit work to coverage and real execution. Update documentation only if needed to reflect verified results. |
| DOC9 | `docs/status.md`, `docs/roadmap.md`, `README.md` | Some claims may change after behavior fixes. | Update at the end, only against verified final behavior. |

### 4.1. Residual MDWriter names

Preserve:

- `io.github.kurai021.mdwriter`;
- existing internal events such as `mdwriter://open-files` and `mdwriter:typewriter-recenter`;
- persistent internal names and Rust modules without external impact, unless a demonstrated need and approved migration justify a change.

May be corrected separately if authorized: cosmetic log prefixes such as `[MDWriter spellcheck]`, visible error messages, capability descriptions, and stale platform-documentation references.

## 5. Approved functional requirements

### 5.1. External-change conflicts

Requirements apply consistently to Save, Save All, SaveAndClose, and recovery flows:

- Clean document: if the file changes externally, it may be safely reloaded automatically while preserving editor consistency and avoiding overwriting external changes.
- Locally modified document: show a visible warning and require explicit confirmation before overwriting. The user must be able to cancel and keep local content. Never overwrite silently.
- Deleted or inaccessible file: do not silently recreate or overwrite. Require an explicit decision before recreating or saving elsewhere.
- Recovery: if recovered content conflicts with disk, require an explicit choice; do not automatically save over the external version.

### 5.2. Window close with modified documents

Show an explicit dialog with:

- Save all;
- Discard and close;
- Cancel.

Requirements:

- If the user discards, clear or invalidate the corresponding recovery snapshots so discarded changes do not reappear.
- If Save As is cancelled, fails, or a save partially fails, keep the window open.
- Documents not saved successfully retain their state and clearly communicate the problem.
- Do not close the application while documents remain unsaved because of a save failure.
- Recovery remains an additional safety net, not a substitute for explicit close confirmation.

### 5.3. `.txt` compatibility

Keep existing support for opening and editing `.txt` in dialogs and Quick Open. Do not indiscriminately restrict to `.md`/`.markdown`.

Document and verify separately:

- application support in open dialogs and Quick Open;
- desktop associations, which remain `.md`/`.markdown`;
- actual CLI and drag-and-drop behavior; do not assume they accept the same set as dialogs.

### 5.4. Canonical font size

The canonical editor size is 14 px. Align `DEFAULT_PREFERENCES`, `parsePreferences()` fallback, editor CSS fallback, and any other relevant default. Do not introduce a new visual preference or change typography.

### 5.5. Versioning

HANJI uses `YY.MM` with optional `.patch`.

Plan:

1. Verify whether `26.12.1` is the active release through tags and published artifacts.
2. If it is, align `package.json`, `Cargo.toml`, `tauri.conf.json`, and any dependent metadata (including the lockfile if applicable) to `26.12.1`.
3. Use a single canonical version declaration (proposed: `package.json`) and a verification/sync script that checks Cargo and Tauri before packaging/release. Do not manually update divergent copies without control.
4. `AboutDialog` shows the runtime application version; remove the hardcoded `26.12.1` fallback or replace it with a neutral state.
5. Verify in the release pipeline that packaged version, release tag, and displayed version match. Development builds use the canonical version unless the owner approves an explicit pre-release policy.

Do not change the Tauri identifier as part of this work.

## 6. Execution phases

### Phase 0 — Baseline and initial state

Scope:

- Create a new branch from current `master`, suggested `audit/2026-12-27-consistency`.
- Record branch, base commit, and `git status`.
- Run and record actual results for:
  - `npm ci`
  - `npm run typecheck`
  - `npm run lint`
  - `npm test`
  - `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check`
  - `cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings`
  - `cargo test --manifest-path src-tauri/Cargo.toml`
  - `npm run tauri build`
- Separate pre-existing failures from failures introduced during the audit.

Acceptance: reproducible baseline recorded; no functional source changes yet.

### Phase 1 — Document integrity, security, and file operations

Dependencies: Phase 0 complete.

Recommended order:

1. **D2 — save race**
   - Modules: `src/lib/documents/DocumentFileService.ts`, `src/lib/documents/DocumentManager.ts`, `src/App.svelte`, document tests.
   - Capture written snapshot, mark saved only against that snapshot, protect `saveAndClose()`.
   - Tests with deferred writes and concurrent editor modification.

2. **D1/D10 — external conflicts and recovery**
   - Modules: `src/lib/files/ExternalChangeService.ts`, `src/lib/documents/DocumentFileService.ts`, `src/lib/recovery/RecoveryService.ts`, `src/App.svelte`, and existing or necessary dialog components.
   - Implement approved policy for Save, Save All, SaveAndClose.
   - Surface changed/missing/inaccessible file state and explicit choices.
   - Tests for external modification, deletion, recovery conflict, and cancellation.

3. **Window close flow**
   - Modules: `src/App.svelte`, Tauri window controller, `src/lib/recovery/RecoveryService.ts`.
   - Save all / Discard and close / Cancel dialog.
   - Invalidate snapshots on discard; keep window open on cancel or partial failure.
   - Tests for complete flow and write errors.

4. **D3/H1 — native commands and permissions**
   - Modules: `src-tauri/src/lib.rs`, `src/lib/platform/TauriPlatform.ts`, capabilities under `src-tauri/capabilities/`.
   - Validate actual exposure and scope first.
   - Extend Rust tests for canonicalization, scope, traversal, symlinks, and legitimate paths.
   - Fix only confirmed risks.

5. **D4/H2/H3 — navigation, HTML, and CSP**
   - Modules: `src/lib/markdown/MarkdownPreview.svelte`, `MarkdownRenderer.ts`, `MermaidRenderer.ts`, Tauri configuration.
   - Test schemes and destinations; review DOMPurify and HTML with styles.
   - Harden navigation and CSP if impact is confirmed, without breaking valid internal links, local images, KaTeX, or Mermaid.

Checkpoint 1: review results, tests, and scope before continuing.

Acceptance: tests reproduce and close integrity risks; no silent overwrite; close flow meets approved requirements; security changes are backed by tests and real-package validation.

### Phase 2 — Functional contracts, keymap, Command Palette, and recovery

Dependencies: Phase 1 stable; conflict and close decisions implemented.

Scope:

1. **Keymap and commands**
   - Resolve D5 by assigning Save All to a verified unused shortcut and updating contract/tests.
   - D6: validate overrides, detect conflicts, and report coherently.
   - D7/H12: audit `isAvailableIn()`, filters, and Command Palette execution.
   - Review actual registry IDs and document existing commands/shortcuts.
   - Command Palette limited strictly to coverage of programmed commands in context and whether listed entries perform real actions.
   - H13: review file-tree actions outside the registry; fix only demonstrated gaps without forcing a global abstraction.

2. **Recovery**
   - D8: validate whether cursor/selection persistence remains a contract requirement.
   - D9/H7/H14: reproduce snapshot staleness, atomicity concerns, and clean-document policy.
   - Tests for restoration, conflict, abrupt close, and format compatibility.

3. **File tree**
   - H6: test symlinks, cycles, limits, and paths outside the authorized folder.
   - Fix only demonstrated risks.

4. **CLI and drag-and-drop**
   - D11/D12/H5/H16: review platform instances, listener lifecycle, duplicates, visible errors, and recovery startup races.
   - Move responsibilities only if inconsistency is demonstrated; ensure errors are visible if current handling is insufficient.

5. **Interaction contracts**
   - H15: compare SplitView scroll synchronization with the active contract.
   - D14: align all font-size fallbacks to 14 px.
   - Do not reopen DOC6 or add shortcut-reference functionality.

Checkpoint 2: review results before documentation and optional improvements.

Acceptance: keymap, registry, and Command Palette are coherent; recovery satisfies approved policy; edge-case tests pass; no out-of-scope features were added.

### Phase 3 — Documentation and metadata corrections

Dependencies: behavior from Phases 1 and 2 verified.

Scope:

- DOC1: renumber ADR and update references.
- DOC4: correct ADR 0003 and `docs/quality/writing-modes.md`.
- DOC2: update platform documentation and clarify `.txt` support by surface.
- DOC3: synchronize `docs/design/design-tokens.md` with the effective cascade.
- DOC5: synchronize keymap contract with actual IDs and shortcuts.
- DOC7: fix only inaccurate GFM information in HelpDialog.
- DOC6: no changes needed; keep it marked satisfied.
- DOC8: no separate documentation expansion for Command Palette.
- D15: align versions and document the single source of truth.
- DOC9: update status, roadmap, and README.
- Classify and fix cosmetic MDWriter residues without touching persistent identifiers.

Acceptance: documentation reflects verified behavior; no known contradictions or duplicate ADR numbers; HelpDialog scope unchanged; versions match.

### Phase 4 — Optional improvements and non-blocking technical debt

Only approved proposals after checkpoints, with explicit problem, evidence, impact, risk, effort, benefit, and priority.

| Proposal | Problem/evidence | Impact | Risk | Effort | Benefit | Priority |
|---|---|---|---|---|---|---|
| Recover `PersonalDictionaryService` queue | D13; rejected promise poisons queue | Feature unusable until restart | Low | S | High | P2 high |
| Serialize `RecentsService` writes | H11 | Possible lost recents | Low | S | Medium | P2 medium |
| Review async Mermaid rendering | H8 | Incorrect render or stale DOM mutation | Medium | M | Medium | P2 medium |
| Scroll restoration | H9 | Wrong position in long documents | Medium | M | Medium | P2 medium |
| Spellcheck performance | H10 | Latency in large documents | Medium | M | Medium | P2 medium |
| Strengthen capability tests | Weak permission/CSP coverage | Security regressions | Low | S | High | P2 high |
| E2E tests | Acceptance criteria lack E2E coverage | Regressions in real flows | Medium/high | L | High | P2 high |
| Release quality gates | `release.yml` does not run the full quality suite before publishing | Publishing a defective build | Low | S/M | High | P2 high |
| Consolidate CSS | Duplicated blocks; concrete impact unconfirmed | Maintainability | High visual-regression risk | L | Medium | Only if concrete debt is demonstrated |

### Phase 5 — Final verification

- Repeat the full baseline checks.
- Test the packaged application, not only `MemoryPlatform`.
- Manually verify all affected flows.
- Record actual results, limitations, and pre-existing failures.
- Confirm documentation matches final verified behavior.

Acceptance: every approved correction has a test or documented manual validation; applicable checks pass or limitations are explicitly recorded; no undocumented known regressions remain.

## 7. Risks and rollback

- **Isolation**: all work on a new branch from `master`; never on `master`.
- **Reversible changes**: group by correction; if commits are authorized, keep them atomic and reversible without destructive Git operations.
- **File operations**: do not delete or overwrite user data during testing; use temporary directories. Validate permission changes with native dialogs and the real package.
- **Recovery and persistence**: do not change snapshot formats without evaluating compatibility and migration. Parsers must tolerate missing or unknown data without discarding valid recoveries.
- **Security**: do not weaken permissions to make testing easier. If hardening breaks a legitimate flow, fix authorization scope rather than expanding privilege.
- **Documentation**: update after behavior is verified; do not document unchecked intentions.
- **Functional rollback**: each phase can be reverted independently; integrity fixes must not depend on optional refactors.

## 8. Relative estimates

| Phase | Size | Complexity/risk | Dependencies |
|---|---|---|---|
| Phase 0 — Baseline | S | Low | None |
| Phase 1 — Integrity and security | L | High: data, close flow, permissions, preview | Baseline |
| Phase 2 — Functional contracts | L | Medium-high: keymap, palette, recovery, files, CLI/drop | Phase 1 |
| Phase 3 — Documentation and metadata | M | Low | Phases 1 and 2 verified |
| Phase 4 — Optional improvements | Variable, S–L | Variable | Checkpoints 1 and 2 |
| Phase 5 — Final verification | M | Medium | All approved phases |

Largest Phase 1 uncertainties: external conflict flow and close-with-recovery behavior. Largest Phase 2 uncertainties: contextual command availability and CLI/drag-and-drop listener lifecycle.

## 9. Verification checklist

### Unit and integration

- [ ] Save race with deferred write and concurrent modification.
- [ ] External change, deletion, and inaccessible file in Save, Save All, SaveAndClose.
- [ ] Close flow with Save all, Discard and close, Cancel; snapshot cleanup on discard.
- [ ] Cancelled, failed, or partially failed Save As keeps the window open.
- [ ] Recovery after abrupt close, recovered-versus-disk conflict, and format compatibility.
- [ ] Invalid preferences yield 14 px, not 16 px.
- [ ] Keymap: `Mod+Alt+S` conflict, invalid and conflicting overrides, contextual availability.
- [ ] Command Palette: coverage of programmed commands in context and real execution of every listed entry.
- [ ] File tree with symlinks, cycles, and limits.
- [ ] CLI/drag-and-drop without active editor, without duplicates, with visible errors.
- [ ] Preview links and HTML, including disallowed schemes and malicious fixtures.

### Rust and security

- [ ] Canonicalization, traversal, symlinks, and scope limits in native commands.
- [ ] Capability permissions reviewed and tested.
- [ ] Production CSP contains no unnecessary development origins.
- [ ] `cargo fmt --check`, `cargo clippy -- -D warnings`, `cargo test`.

### Application and packaging

- [ ] `npm run typecheck`, `npm run lint`, `npm test`.
- [ ] `npm run tauri build`.
- [ ] Manual test of installed package: native dialog, external conflict, recovery after kill, close flow, printing, CLI, drag-and-drop, and `.txt` behavior by surface.
- [ ] Visual check for light/dark regressions if CSS is touched.

### Documentation and release

- [ ] ADRs renumbered without duplicates.
- [ ] Writing modes documented as mutually exclusive.
- [ ] Tokens documented according to effective cascade.
- [ ] Platform documentation updated to HANJI.
- [ ] Keymap contract synchronized.
- [ ] HelpDialog limited to GFM with verified information.
- [ ] Versions aligned across `package.json`, Cargo/Tauri, AboutDialog, and release.
- [ ] `docs/status.md`, `docs/roadmap.md`, and `README.md` reflect verified final behavior.

## 10. Execution state

- DOC6 is closed and satisfied by Command Palette.
- Execution branch: `audit/2026-12-27-consistency`; `master` has not been modified.
- Phase 0 baseline: recorded in `docs/audits/2026-12-27-baseline.md`.
- Phase 1: implemented and reviewed in `docs/audits/2026-12-27-checkpoint-1.md`; post-review R1–R3 fixes are committed.
- Phase 2: implemented and accepted in `docs/audits/2026-12-27-checkpoint-2.md`, including the post-review keymap corrections.
- Phase 3: documentation and metadata corrections complete for review in `docs/audits/2026-12-27-checkpoint-3.md`.
- Phase 4: optional improvements remain unstarted by choice.
- Phase 5: final verification complete for owner review in `docs/audits/2026-12-27-final-verification.md`.
