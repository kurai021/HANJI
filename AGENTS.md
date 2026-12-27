# AGENTS.md

Instructions for AI coding agents working in HANJI. These rules apply to the entire repository unless a more specific `AGENTS.md` overrides them.

## Project at a glance

HANJI is a local, keyboard-first, source-first Markdown editor. It is a desktop application built with Tauri 2, Svelte 5, TypeScript, CodeMirror 6, and Rust.

The Markdown source is the single source of truth. The editor is not a WYSIWYG word processor, IDE, or cloud-dependent knowledge-management system.

## Before making changes

1. Inspect the relevant implementation, its tests, and its callers before editing.
2. Read the applicable architecture decisions and quality contracts in `docs/decisions/` and `docs/quality/`. For UI, styling, typography, or interaction work, also consult the relevant reference in `docs/design/`. Treat ADRs and explicit contracts as constraints; design docs describe the current system and must be checked against source.
3. Check the current working tree and preserve unrelated user changes. Never reset, overwrite, or discard work you did not create.
4. Identify the smallest change that solves the requested problem. Do not broaden scope into opportunistic refactoring.
5. If requirements conflict with existing contracts, behavior is ambiguous, or a change risks data loss, explain the conflict and ask before proceeding.

## Architecture and product invariants

- Keep Markdown text as the canonical document content. Preview, HTML export, and other rendered output are derived from it; never write preview DOM or a parallel rich-text model back into a document.
- CodeMirror 6 is the editor engine. Preserve per-document editor state, selection, undo history, and scroll behavior when changing tabs or presentation modes.
- Keep native Tauri APIs behind the typed platform boundary in `src/lib/platform/`. UI components and domain logic must not bypass that boundary with direct Tauri calls.
- Keep responsibilities separated: document lifecycle in `src/lib/documents/`, editor behavior in `src/lib/editor/`, commands in `src/lib/commands/`, Markdown rendering in `src/lib/markdown/`, and other concerns in their existing domain modules.
- Reuse the central command registry for user actions. Do not add competing global keyboard listeners or duplicate command implementations.
- Treat file safety, recovery, external-change detection, and dirty-state behavior as correctness requirements. Never silently overwrite externally changed or missing files or discard unsaved content.
- Sanitize rendered HTML and validate untrusted input at the appropriate boundary. Do not weaken sanitization, filesystem scope checks, or native capability restrictions to make a feature easier.
- Preserve offline operation and the current Linux-first release scope. Do not introduce cloud services, telemetry, sync, or new platform commitments without explicit direction.
- Do not introduce WYSIWYG editing, a second editor engine, a vault/PKM model, or unrelated product features.

## Implementation standards

- Follow existing local patterns before introducing a new abstraction, dependency, state-management approach, or architectural layer.
- Write new application code in strict TypeScript. Avoid `any`, unsafe casts, non-null assertions, and suppression comments unless there is a documented, narrowly scoped reason.
- Prefer explicit types, small cohesive functions, clear ownership of state, and predictable error handling. Do not hide failures behind empty catch blocks or silent fallbacks.
- Keep Svelte components focused on UI and interaction. Put reusable domain behavior in the existing `src/lib/` modules.
- Keep Rust/native responsibilities in `src-tauri/`. Validate arguments crossing the frontend/native boundary and return actionable errors.
- Maintain least privilege in Tauri capabilities and filesystem scopes. Any permission expansion must be necessary, narrowly scoped, and covered by tests where practical.
- Do not add or update dependencies, change lockfiles, or alter build tooling unless the task requires it. Explain why a new dependency is preferable to the existing stack.
- Do not change public behavior, keyboard shortcuts, persistence formats, document semantics, or accessibility behavior incidentally. Update the relevant contract and tests when an intentional change is approved.
- Follow the repository's existing formatting and naming conventions. Prettier uses single quotes and trailing commas; do not introduce a competing style.
- Avoid unrelated cleanup, broad renames, generated-file edits, and formatting churn.

## Testing and verification

Add or update tests for changed behavior. Prefer focused unit or integration tests near the existing implementation and test files. Cover regressions and important failure paths, not only the happy path.

Run the relevant checks for the code you changed. The repository's available commands are:

```sh
npm ci
npm run typecheck
npm run lint
npm test
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo clippy --manifest-path src-tauri/Cargo.toml -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

For changes affecting packaging, native integration, or the production application, also run:

```sh
npm run tauri build
```

Do not claim a check passed unless you ran it and observed a successful result. If a check cannot be run, state exactly which one, why, and what remains unverified. Do not conceal pre-existing failures; distinguish them from failures introduced by your changes.

## Scope, safety, and Git

- Work only on the requested task and the currently intended branch. Do not switch branches or change release/version metadata unless asked.
- Never commit, push, open a pull request, publish a release, modify repository settings, or perform destructive Git operations unless explicitly requested.
- Never expose secrets, credentials, private user data, or local environment contents in logs, tests, or generated files.
- Do not weaken CI, lint rules, tests, security checks, or type safety merely to make a change pass.
- Do not modify CI workflows, dependency policies, licensing, or release configuration without explaining the impact.
- Keep changes reviewable. Do not combine unrelated fixes into one task.

## Documentation and completion report

- Update the relevant ADR, quality contract, or `docs/design/` reference when an approved change alters an architectural decision, externally observable behavior, or the documented visual/interaction system. Do not update design docs for incidental implementation details.
- Do not treat stale status notes or historical implementation plans as proof of current behavior. Verify against the current code and configuration.
- Before finishing, review the diff for unintended changes and summarize:
  1. What changed and why.
  2. Which tests and checks were run, with their actual outcomes.
  3. Any checks not run, known limitations, or remaining risks.

When uncertain, inspect and explain rather than guess or silently invent a convention.
