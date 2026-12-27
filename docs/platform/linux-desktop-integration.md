# Linux desktop integration

HANJI registers `.md` and `.markdown` as Markdown document types when installed
from a Tauri Linux package. The application identifier remains
`io.github.kurai021.mdwriter` for compatibility with existing installations.

## Command line

Open one or more Markdown documents in HANJI:

```sh
hanji README.md
hanji notes/today.md notes/ideas.markdown
```

Relative paths are resolved from the current working directory. If HANJI is
already running, the paths are forwarded to the existing window and opened in
tabs.

CLI input is intentionally limited to `.md` and `.markdown`. Other extensions,
including `.txt`, are ignored. Duplicate paths activate an existing tab instead
of opening a second copy.

## File manager

After installing the Debian package or integrating the AppImage, use the
desktop environment's **Open With** action for Markdown files. HANJI is
registered as an editor for `.md` and `.markdown`; it does not claim generic
`.txt` files.

## Application dialogs and Quick Open

The in-application Open dialog accepts `.md`, `.markdown`, and `.txt`. Quick
Open can also reopen `.txt` files from tabs, recents, or the current folder.
This application-level compatibility is independent of desktop file
associations, which remain Markdown-only.

## Drag and drop

Drop one or more `.md` or `.markdown` files onto the HANJI window. Other file
types are ignored by the application, and files already open are activated
instead of duplicated. Native drag-and-drop is part of the final packaged-app
validation; the source filters the same Markdown extensions as the CLI.

## Notes

The CLI and desktop file associations are provided by the native Tauri Linux
bundle. The `hanji` command is available when the package's application
launcher is installed and its binary directory is on `PATH`. AppImage users may
need to add an executable wrapper to a directory on `PATH` if they want the CLI
command.
