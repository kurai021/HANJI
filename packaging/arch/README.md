# Arch Linux package

HANJI is distributed on Arch Linux as `hanji-bin`, using the official Debian
binary payload from the matching GitHub release. The package extracts that
payload into the standard filesystem locations managed by pacman; it does not
install or run an AppImage and does not compile HANJI from source.

## Build locally

From the repository root:

```sh
cd packaging/arch
makepkg -si
```

The PKGBUILD supports `x86_64` and `aarch64`. It verifies the downloaded
release artifact using its SHA-256 checksum and declares the runtime libraries
used by the Tauri application.

## Validation

The `Arch package` GitHub Actions workflow builds the package in an official
Arch Linux container for each supported architecture, runs namcap, installs
the resulting package with pacman, checks its dynamic libraries and desktop
entry, launches the application in a virtual X server, and finally removes it.

## Updating

When publishing a new HANJI release:

1. Update `pkgver` in `PKGBUILD`.
2. Replace both architecture-specific SHA-256 values with the digests of the
   corresponding release assets.
3. Increment `pkgrel` only for packaging changes to the same upstream version.
4. Regenerate `.SRCINFO` with `makepkg --printsrcinfo > .SRCINFO`.
5. Run the Arch package workflow before publishing the updated recipe to AUR.
