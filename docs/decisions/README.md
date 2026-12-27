# Architecture and product decisions

Accepted Architecture Decision Records (ADRs) preserve the rationale and constraints behind durable decisions. They are not a substitute for reading the current implementation.

## Accepted decisions

| ADR | Decision |
| --- | --- |
| [0001 — Product direction and application stack](0001-product-and-stack.md) | Local, source-first Markdown editor and application technology choices. |
| [0002 — Document tabs, editor state, and recovery](0002-document-and-editor-state.md) | Document identity, editor-state ownership, persistence, and recovery constraints. |
| [0003 — Commands, writing modes, and keymaps](0003-commands-writing-modes-and-keymaps.md) | Command registry, keymap model, and presentation-mode architecture. |
| [0004 — HANJI product identity and visual direction](0004-hanji-product-identity-and-visual-direction.md) | Product naming, positioning, tagline, and the visual direction represented by the current application. |
| [0005 — Linux architectures, packaging, and verification](0005-linux-release-baseline.md) | Linux-first architecture, package formats, build baseline, and verification matrix. |

## How to add an ADR

1. Inspect the current source and relevant documentation.
2. Use the next sequential number and a descriptive kebab-case filename.
3. Record context, the decision, consequences, and status.
4. Distinguish a decision from an implementation detail or an unapproved proposal.
5. If a decision is superseded, retain the original ADR and mark it superseded with a link to the replacement.

The current implementation remains authoritative for what is shipped. ADRs explain why; they do not make unimplemented behavior real.
