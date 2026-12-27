# Quality documentation

Quality documents define behavioral contracts and release gates. They are requirements, not proof that every requirement currently passes.

## Contracts and evaluations

- [Acceptance criteria](acceptance-criteria.md) — first Linux release gates across product boundaries, documents, recovery, editor, preview, files, export, and packaging.
- [Keymap contract](keymap-contract.md) — keyboard ownership, default bindings, contextual behavior, and deferred Vim acceptance cases.
- [Writing-mode contract](writing-modes.md) — state invariants, mode behavior, combinations, and acceptance scenarios.
- [PDF and print evaluation](pdf-evaluation.md) — evaluation corpus and quality bar for system print and any future direct PDF route.
- [QA history](qa/README.md) — dated test evidence and recorded outcomes.

## How to read these documents

- A contract describes what must be true; inspect current implementation and tests before claiming it is satisfied.
- QA records are historical evidence for the exact commit/environment stated in each record. They are not a guarantee about the current branch.
- When behavior changes intentionally, update the relevant contract and tests. Do not weaken a contract just to match an accidental implementation regression.
