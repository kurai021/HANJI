# HANJI documentation

This directory contains the maintained documentation for the current application.

## Start here

- [Current project status](status.md) — snapshot of the implementation on `master`; verify source files for exact behavior.
- [Architecture decisions](decisions/README.md) — accepted decisions and their rationale.
- [Design system](design/README.md) — current identity, visual foundations, tokens, components, and interaction conventions.
- [Quality contracts](quality/README.md) — behavior and acceptance requirements.
- [Implementation roadmap](roadmap.md) — planned work, not a description of current implementation.
- [Consistency audit execution plan](audits/2026-12-27-consistency-audit-plan.md) — approved audit scope and phased execution plan.
- [Phase 0 baseline](audits/2026-12-27-baseline.md), [Checkpoint 1](audits/2026-12-27-checkpoint-1.md), [Checkpoint 2](audits/2026-12-27-checkpoint-2.md), and [Checkpoint 3](audits/2026-12-27-checkpoint-3.md), plus [Final verification](audits/2026-12-27-final-verification.md) — executed audit evidence and review gates.

## Documentation authority

Use the following order when resolving questions:

1. **Current source and configuration** define what the application actually does.
2. **Accepted ADRs** explain intentional product and architecture decisions.
3. **Design documentation** describes the current visual system extracted from the source.
4. **Quality contracts** define required behavior and acceptance conditions.
5. **Status and roadmap** are summaries. They must not override source, ADRs, or contracts.

A document may describe an intended contract that the implementation does not yet satisfy. When that happens, report the discrepancy; do not silently change the implementation or rewrite the contract as if it were already true.

## Maintenance rules

- Keep documentation aligned with the latest intended branch, normally `master`.
- Inspect the implementation before changing claims about current behavior, visual appearance, tokens, preferences, shortcuts, or components.
- Link to the source file that owns a value or behavior instead of copying implementation details without a traceable reference.
- Mark historical, deferred, proposed, and implemented items distinctly.
- Do not invent product rationale, brand etymology, component states, defaults, or guarantees that are not supported by an accepted decision or current source.
- Documentation-only tasks must not modify application source, assets, configuration, tests, or runtime behavior.
