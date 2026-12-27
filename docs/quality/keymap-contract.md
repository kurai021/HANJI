# Initial keymap contract

Notation: `Mod` is Ctrl on Linux/Windows and Command on macOS. Key names are
resolved by CodeMirror for editor bindings and by the application dispatcher
elsewhere. The Command Palette is the visible shortcut reference; the
GFM-only HelpDialog is not a shortcut surface.

## Precedence and availability

1. An open modal dialog owns keyboard input except for explicitly documented
   global commands.
2. Palette, Quick Open, and search surfaces own their input while focused.
3. Reserved window commands remain available from the editor, file tree, and
   tab strip through the window-binding fallback.
4. The focused editor, file tree, tab strip, or search panel handles its
   contextual keymap.
5. In the future Vim profile, the Vim engine owns editor-mode keys before the
   conventional editor keymap. Explicitly reserved application commands are
   handled by the command registry.

No command may be executed twice because both a DOM listener and a
CodeMirror keymap processed the same event. `CommandRegistry.execute()`
rejects a command when the supplied context is not one of its declared
`contexts`; commands without `contexts` are available in every context.

## Window and document commands

| Command | Default binding | Availability |
| --- | --- | --- |
| `palette.show` | `Mod+Shift+P` | Window; hidden as an entry inside the palette |
| `quickOpen.show` | `Mod+P` | Window |
| `help.show` | `F1` | Window |
| `preferences.toggle` | `Mod+,` | Window |
| `file.new` | `Mod+N` | Window |
| `file.open` | `Mod+O` | Window |
| `folder.open` | `Mod+Shift+O` | Window |
| `file.save` | `Mod+S` | Window |
| `file.saveAs` | `Mod+Shift+S` | Window |
| `file.saveAll` | `Mod+Alt+Shift+S` | Window; avoids editor strikethrough |
| `tab.close` | `Mod+W` | Window; confirms if dirty |
| `tabs.next` | `Ctrl+Tab`, `Ctrl+PageDown` | Window |
| `tabs.previous` | `Ctrl+Shift+Tab`, `Ctrl+PageUp` | Window |
| `sidebar.toggle` | `Mod+Shift+B` | Window fallback |
| `view.togglePreview` | `Mod+Shift+V` | Window |
| `theme.toggle` | `Mod+Shift+L` | Window |
| `syntax.toggleColors` | `Mod+Alt+Shift+C` | Window |
| `split.moveDividerLeft` | `Mod+Alt+Left` | Window |
| `split.moveDividerRight` | `Mod+Alt+Right` | Window |
| `view.toggleZen` | `Mod+Alt+Z` | Window |
| `focusMode.toggle` | `Mod+Alt+F` | Window |
| `typewriter.toggle` | `Mod+Alt+T` | Window |
| `font.increase` | `Mod+=` | Window |
| `font.decrease` | `Mod+-` | Window |
| `search.find` | `Mod+F` | Editor |
| `search.replace` | `Mod+H` | Editor |
| `spellcheck.addToDictionary` | `Mod+Shift+A` | Editor |

`Mod+B` means bold when the editor owns the key. Outside an editor-specific
formatting context, `Mod+Shift+B` remains the unambiguous sidebar command.

Additional commands are available from the Command Palette without a default
binding: `about.show`, `outline.show`, `export.html`, `file.print`, and
`view.toggleScrollSync`. `zen.exit` is a hidden command that receives
`Escape` only while Zen mode is active and no overlay is open.

## Transient surface bindings

| Context | Binding | Command |
| --- | --- | --- |
| Command Palette | `Escape` | `palette.close` |
| Quick Open | `Escape` | `quickOpen.close` |
| Search panel | `Mod+Z` | `document.undo` |
| Search panel | `Mod+Shift+Z`, `Mod+Y` | `document.redo` |

The search input itself retains native text-editing undo/redo behavior. These
document-history bindings apply to the search panel's non-input controls.

## Markdown editor commands

The legacy shortcuts remain aliases unless they conflict with a more
specific platform convention:

| Command | Binding |
|---|---|
| `markdown.bold` | `Mod+B` |
| `markdown.italic` | `Mod+I` |
| `markdown.link` | `Mod+L` |
| `markdown.strikethrough` | `Mod+Alt+S` |
| `markdown.inlineCode` | `Mod+Alt+K` |
| `markdown.codeBlock` | `Mod+Alt+C` |
| `markdown.orderedList` | `Mod+Alt+O` |
| `markdown.unorderedList` | `Mod+Alt+U` |
| `markdown.image` | `Mod+Alt+I` |
| `markdown.blockquote` | `Mod+Alt+B` |
| `markdown.heading1` … `markdown.heading6` | `Mod+Alt+1` … `Mod+Alt+6` |

Formatting commands are toggles. They must not produce nested markers when
invoked twice. Enter continues supported Markdown lists; Tab/Shift+Tab
indents and outdents list items where applicable.

## File tree context

These keys are handled by the tree component when it has focus; they are not
forced through the global registry:

| Key | Action |
|---|---|
| Arrow keys | Navigate/expand/collapse |
| `Enter` / `Space` | Open selected file or toggle directory |
| `F2` | Rename |
| `Delete` | Move to trash after confirmation |
| `Mod+N` | New file in selected directory |
| `Mod+Shift+N` | New directory in selected directory |

## Dialog and transient surfaces

- `Escape` closes the topmost transient surface and returns focus to the
  previous editor or control.
- `Tab` and `Shift+Tab` move through focusable controls.
- Dialogs trap focus while open.
- Destructive confirmations require an explicit choice; dismissal is not
  treated as confirmation.

## Custom overrides

A custom binding contains only:

- Command identifier.
- Key sequence supported by the implementation.
- Optional context.
- Optional platform.
- Optional command arguments.

Invalid command names, malformed keys, invalid contexts, invalid platforms
(outside Linux, macOS, and Windows), and conflicting bindings are reported
without preventing the application from starting. Malformed, unknown, or
invalid-platform overrides are ignored. A conflicting override is also
rejected rather than stealing the existing command's shortcut; the existing
binding remains active.

A platform-specific override replaces the generic binding only on that
platform. The generic binding remains active on other platforms, and multiple
platform-specific overrides accumulate. Conflict checks run against the
override's platform, not the host platform, so a macOS override is validated
for macOS even while running on Linux. The Command Palette displays the
shortcut that applies to the current platform.

A graphical keybinding editor is deferred.

## Vim acceptance cases (deferred profile)

Before official Vim support is announced, verify at least:

- Normal/insert/visual transitions and visible selection.
- `hjkl`, word motions, line boundaries, document start/end.
- Insert before/after/open-line operations.
- Delete/change/yank/paste operators with motions.
- Undo/redo and repeat behavior supported by the selected engine.
- Search within the editor.
- `:w` and `:q` mapped to HANJI commands.
- No conflict with tab/window commands in normal and insert modes.
- Clipboard and IME behavior.
- Switching tabs preserves each document's editor state.
