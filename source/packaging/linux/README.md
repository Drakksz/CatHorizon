# GambiarraInfinite V4 — Linux port

This is a **Linux port** of the Windows/GambiarraInfinite V4 desktop app (an
[OpenCode](https://github.com/anomalyco/opencode) desktop rebrand). It runs the
untouched desktop bundle on the distro's Electron, with a small shim that makes
the app find its own resources, plus the Linux OpenCode **v2** CLI.

It is distributed as an AUR package: **`gambiarra-infinite-bin`**.

## Why it needed fixing

Running the extracted Windows app against the system Electron on Arch failed with:

```
Error: Desktop IPC handler failed
  cause: Error: spawn /usr/lib/electron44/resources/opencode-cli ENOENT
```

Two independent root causes:

1. **Resource path.** The app finds its CLI/icons with `process.resourcesPath`.
   A packaged Windows build has its resources next to the executable, but the
   Arch `electron` wrapper exports `ELECTRON_FORCE_IS_PACKAGED=true`, so
   `app.isPackaged === true` and `process.resourcesPath` is the *shared* Electron
   directory (`/usr/lib/electron44/resources`) — which contains no
   `opencode-cli`. Fix: `packaging/linux/main.mjs` overrides
   `process.resourcesPath` to the app directory before the bundle loads and
   pre-seeds the CLI staging symlink (same trick as `opencode-desktop-bin`).

2. **Wrong CLI.** Even once the CLI is found, the app runs
   `opencode serve --service …`, a **v2** CLI feature. The old terminal
   `opencode` (v1, e.g. `1.18.35`) prints its help and exits 1. Fix: bundle the
   Linux OpenCode v2 CLI (`@opencode/cli-linux-x64-baseline`).

## Install (AUR)

```sh
paru -S gambiarra-infinite-bin
# or
git clone https://aur.archlinux.org/gambiarra-infinite-bin.git
cd gambiarra-infinite-bin && makepkg -si
```

Then run `gambiarra-infinite` or pick **GambiarraInfinite V4** from the menu.

## Layout on disk

```
/usr/lib/gambiarra-infinite/     # app dir = process.resourcesPath
├── main.mjs                     # entry shim (sets process.resourcesPath)
├── out/                         # untouched Electron bundles
├── node_modules/                # runtime deps (electron-log, electron-updater, lighthouse…)
├── icons/                       # app icons
├── opencode-cli                 # OpenCode v2 CLI (Linux baseline build)
└── opencode-cli.version
/usr/bin/gambiarra-infinite      # launcher
/usr/share/applications/gambiarra-infinite.desktop
```

## Building the payload

`build-desktop-payload.sh` turns a Windows-extracted `desktop-pkg` into the
`gambiarra-infinite-desktop-<ver>.tar.zst` release asset the PKGBUILD consumes:

```sh
./build-desktop-payload.sh /path/to/desktop-pkg gambiarra-infinite-desktop-1.0.2.tar.zst
```

## Standalone installer (no AUR)

For a per-user install straight from a Wine-extracted folder:

```sh
./install-gambiarra-linux.sh ~/.wine/drive_c/.../Programs/GambiarraCode
```

Installs under `~/.local/share/gambiarra-infinite`, adds a launcher and menu
entry, and writes `uninstall.sh`.

## License

MIT (inherited from OpenCode / LarpCode). See `LICENSE`.
