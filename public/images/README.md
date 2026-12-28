# Website product views

## Released application captures

`app/` contains real views captured from HANJI 26.12.2 for Linux on aarch64. The capture session used an isolated temporary home and example documents, not personal files.

- `writing-space-light.webp` / `writing-space-dark.webp` — Washi and Graphite, source + preview with the journal "A season for writing".
- `quick-open.webp`, `quick-open-query.webp`, `quick-open-result.webp` — the Quick Open flow: open, type "chapter", open the selected document.
- `writing-details.webp` — the journal's outline and preview, including a table, equation, Mermaid diagram, and task list.
- `local-files.webp` — the example documents folder in the file tree.
- `typography-light.webp` — the editor and reading font preferences.
- `appearance-dark.webp` — Appearance preferences in Graphite.

The original SVG interface views remain at the root of this directory. They are not generated placeholders and should not be overwritten merely to match the site. New product views must faithfully represent the released application.

## Presentation rules

`src/components/AppCrop.astro` crops a supplied product image through an overflow container. It never redraws, edits, or adds interface elements to the application itself. All asset URLs are generated with `src/utils/path.ts` so they respect Astro's `/HANJI` deployment base.

When replacing a capture, preserve its dimensions (currently 1230 × 1030 pixels) or update the corresponding crop coordinates in the consuming component. Keep images compressed, give each view meaningful alternative text, and check desktop, mobile, and dark-theme presentation.
