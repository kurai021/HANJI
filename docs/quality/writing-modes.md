# Writing-mode contract

## State model

HANJI has four mutually exclusive writing modes:

- Normal: no special mode is active.
- Zen: hides nonessential application chrome.
- Focus: dims lines other than the active line.
- Typewriter: keeps the caret within a central vertical band through automatic
  scrolling.

The persisted preference shape remains the three boolean flags
`zenMode`, `focusMode`, and `typewriterMode`. Normalization makes exactly one
flag effective, or none for Normal; selecting the active special mode returns
to Normal. These modes are not composable.

Layout is independent of writing mode:

- Layout: `split` or `editor`.
- Split ratio: bounded numeric value.
- Font families and editor size.

Default for a new installation: split layout, Normal mode, and the default
fonts. User choices are persisted.

## Invariants

Changing the writing mode must preserve:

- Markdown content.
- Cursor and selection.
- Per-document undo history.
- Document dirty state.
- Tab identity and order.
- Scroll position, except for the intentional Typewriter adjustment.

No mode is implemented by copying content into another editor, recreating
the document, or changing the Markdown source. Mode options are applied
through CodeMirror compartments and application presentation state.

## Normal

Normal shows the regular application chrome with no focus dimming or
automatic typewriter scrolling.

## Zen

- Hides the sidebar, tabs, status bar, and nonessential controls.
- Does not implicitly change the split/editor-only layout.
- Keeps a discoverable keyboard route back to Normal (`Escape`).
- Does not hide system accessibility features or make the window impossible
  to close.

## Focus

- Dims inactive lines while keeping the active line and caret visually clear.
- Uses decorations rather than rewriting document content.
- Maintains readable contrast in light and dark themes.
- Does not animate on every keystroke.
- Does not dim the preview.

## Typewriter

- Maintains the caret line within a central vertical band.
- Supports wrapped lines and font changes.
- Acts on typing and caret movement.
- Stops adjusting while the user manually scrolls to read; it resumes on the
  next caret movement or typing action.
- Does not create feedback loops with CodeMirror measurement.

## Split and preview synchronization

- Both panes show the active document; the editor is the only editable
  representation.
- The divider can be moved with pointer and keyboard.
- Ratio is clamped so both panes retain a usable minimum width.
- Hiding the preview returns to editor-only without destroying the rendered
  document state.
- Scroll synchronization is best-effort and proportional to the scrollable
  range. It can be disabled with the **Toggle Preview Scroll Sync** command.

## Required combinations

Only one writing mode may be active at a time. Each mode can be paired with
either layout:

| Layout | Writing mode | Expected result |
| --- | --- | --- |
| Split | Normal | Editor and preview; no special writing behavior |
| Split | Zen | Chrome hidden, split remains, no focus/typewriter effect |
| Split | Focus | Only editor text outside the active line is dimmed |
| Split | Typewriter | Editor scrolls around the caret; preview remains usable |
| Editor-only | Normal | Source editor only |
| Editor-only | Zen | Chrome hidden and no split-layout change |
| Editor-only | Focus | Active-line emphasis only |
| Editor-only | Typewriter | Caret band only |

Zen + Focus, Zen + Typewriter, Focus + Typewriter, and all three together are
not valid states; selecting one replaces the previous writing mode.

## Acceptance scenarios

1. Toggle each writing mode while a selection and undo history exist; verify
   the content, selection, and undo history survive.
2. Activate one special mode and then another; verify only the second remains
   active and selecting it again returns to Normal.
3. Change tabs in every mode; verify the selected document's cursor and scroll
   are restored.
4. Resize the split by keyboard and pointer; verify bounds and persistence.
5. Use a long wrapped line in Typewriter mode; verify no oscillation.
6. Scroll manually upward in Typewriter mode; verify the view is not pulled
   back until the caret moves or text is entered.
7. Enter and leave Zen with the keyboard only.
8. Toggle preview scroll synchronization off and verify manual scrolling is
   independent; re-enable it and verify proportional synchronization.
9. Repeat the checks with light and dark themes at minimum and maximum
   supported font sizes.
