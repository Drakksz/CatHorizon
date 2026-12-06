#!/usr/bin/env bash
# Builds the Linux desktop payload tarball that the AUR package installs.
#
# Usage: ./build-desktop-payload.sh /path/to/desktop-pkg [output.tar.zst]
#
# Source is a Windows-extracted GambiarraCode/LarpCode `desktop-pkg` directory
# (or the copy produced by install-gambiarra-linux.sh). The Windows
# opencode-cli.exe is dropped; the Linux OpenCode v2 CLI is added by the package.
set -euo pipefail

SRC="${1:?uso: $0 /caminho/para/desktop-pkg [saida.tar.zst]}"
OUT="${2:-gambiarra-infinite-desktop-1.0.2.tar.zst}"
HERE="$(cd "$(dirname "$0")" && pwd)"

[ -d "$SRC/out" ] || { echo "ERRO: $SRC/out nao encontrado" >&2; exit 1; }
[ -f "$HERE/packaging/linux/main.mjs" ] || { echo "ERRO: packaging/linux/main.mjs ausente" >&2; exit 1; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
PKG="$TMP/desktop-pkg"
mkdir -p "$PKG/resources"

cp -r "$SRC/out" "$PKG/"
cp -r "$SRC/node_modules" "$PKG/"
cp "$SRC/package.json" "$PKG/"
if [ -f "$SRC/package-lock.json" ]; then cp "$SRC/package-lock.json" "$PKG/"; fi
cp -r "$SRC/resources/icons" "$PKG/resources/"
cp "$SRC"/resources/*.xml "$PKG/resources/" 2>/dev/null || true

# App entry shim (overrides process.resourcesPath before the bundle loads).
cp "$HERE/packaging/linux/main.mjs" "$PKG/main.mjs"

# Never ship the Windows CLI or the Linux CLI copy/version: the package adds those.
rm -f "$PKG/resources/opencode-cli.exe" "$PKG/resources/opencode-cli" "$PKG/resources/opencode-cli.version"

tar --zstd -cf "$OUT" -C "$TMP" desktop-pkg

echo "==> $OUT"
ls -lh "$OUT"
sha256sum "$OUT"
