#!/usr/bin/env bash
# GambiarraInfinite V4 - instalador nativo para Linux (Arch/CachyOS e compatíveis).
#
# Equivalente Linux do instalador Inno Setup original (GambiarraInfinite-V4-Setup.exe).
#
# Uso:
#   ./install-gambiarra-linux.sh /pasta/extraida/GambiarraCode [binario-opencode-cli-linux]
#
#   $1 = pasta copiada do prefixo do Wine (precisa conter desktop-pkg/out)
#   $2 = (opcional) CLI Linux do OpenCode v2. Se omitido, baixa a versão fixada
#        do npm (@opencode/cli-linux-x64-baseline).
#
# Variáveis:
#   GAMBIARRA_CLI_VERSION=2.4.1   versão do CLI a baixar
#   GAMBIARRA_PREFIX=$HOME/.local/share/gambiarra-infinite
#   GAMBIARRA_NO_PATH=1           não mexer no PATH do shell
set -euo pipefail

SRC="${1:?Informe a pasta GambiarraCode (a que contém desktop-pkg/)}"
CLI_ARG="${2:-}"

PREFIX="${GAMBIARRA_PREFIX:-$HOME/.local/share/gambiarra-infinite}"
APPDIR="$PREFIX/app"
BIN="$HOME/.local/bin"
APPS="$HOME/.local/share/applications"
ICONS="$HOME/.local/share/icons/hicolor"
CLI_VER="${GAMBIARRA_CLI_VERSION:-2.4.1}"

msg() { printf '\033[1;36m==>\033[0m %s\n' "$*"; }
err() { printf '\033[1;31mERRO:\033[0m %s\n' "$*" >&2; exit 1; }

[ -d "$SRC/desktop-pkg/out" ] || err "$SRC/desktop-pkg/out não encontrado"
command -v electron >/dev/null || err "instale o electron:  sudo pacman -S electron"
command -v npm      >/dev/null || err "instale o npm:       sudo pacman -S npm"
command -v curl     >/dev/null || err "instale o curl:      sudo pacman -S curl"
command -v tar      >/dev/null || err "instale o tar"

msg "Copiando o app para $APPDIR"
rm -rf "$APPDIR"
mkdir -p "$APPDIR/resources"

cp -r  "$SRC/desktop-pkg/out" "$APPDIR/"
cp    "$SRC/desktop-pkg/package.json" "$APPDIR/"
cp -r  "$SRC/desktop-pkg/node_modules"  "$APPDIR/" 2>/dev/null || true
[ -f "$SRC/desktop-pkg/package-lock.json" ] && cp "$SRC/desktop-pkg/package-lock.json" "$APPDIR/"
cp -r  "$SRC/desktop-pkg/resources/icons" "$APPDIR/"
cp     "$SRC"/desktop-pkg/resources/*.xml "$APPDIR/" 2>/dev/null || true

# Entry shim: repoint process.resourcesPath before loading the untouched bundle.
HERE="$(cd "$(dirname "$0")" && pwd)"
if [ -f "$HERE/packaging/linux/main.mjs" ]; then
  cp "$HERE/packaging/linux/main.mjs" "$APPDIR/main.mjs"
else
  cat > "$APPDIR/main.mjs" <<'EOF'
import { app } from "electron"
import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs"
import { dirname, join } from "node:path"

Object.defineProperty(process, "resourcesPath", { value: import.meta.dirname, configurable: true })

const linkCli = (userData) => {
  try {
    const version = readFileSync(join(import.meta.dirname, "opencode-cli.version"), "utf8").trim()
    if (!version) return
    const link = join(userData, "cli", version.replace(/[^a-zA-Z0-9._-]/g, "-"), "opencode-cli")
    if (existsSync(link)) return
    mkdirSync(dirname(link), { recursive: true })
    symlinkSync(join(import.meta.dirname, "opencode-cli"), link)
  } catch {}
}
const setPath = app.setPath.bind(app)
app.setPath = (name, value) => { setPath(name, value); if (name === "userData") linkCli(value) }
app.whenReady().then(() => linkCli(app.getPath("userData")))
await import("./out/main/index.js")
EOF
fi
# point package.json main at the shim
python3 - "$APPDIR/package.json" <<'PY'
import json,sys
p=sys.argv[1]; j=json.load(open(p)); j["main"]="./main.mjs"; json.dump(j,open(p,"w"),indent=2)
PY

if [ ! -d "$APPDIR/node_modules/electron-log" ]; then
  msg "Instalando dependências Node (npm)"
  ( cd "$APPDIR" && npm install --omit=dev --no-audit --no-fund )
fi

msg "Instalando o OpenCode v2 CLI (Linux)"
if [ -n "$CLI_ARG" ]; then
  [ -x "$CLI_ARG" ] || err "CLI informado não é executável: $CLI_ARG"
  cp "$(readlink -f "$CLI_ARG")" "$APPDIR/opencode-cli"
  CLI_VER="$("$APPDIR/opencode-cli" --version 2>/dev/null | awk '{print $NF}' | sed 's/^v//')"
  CLI_VER="${CLI_VER:-local}"
else
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  URL="https://registry.npmjs.org/@opencode/cli-linux-x64-baseline/-/cli-linux-x64-baseline-$CLI_VER.tgz"
  msg "  baixando $URL"
  curl -fsSL "$URL" -o "$TMP/cli.tgz"
  tar -xzf "$TMP/cli.tgz" -C "$TMP"
  cp "$TMP/package/bin/opencode" "$APPDIR/opencode-cli"
fi
chmod 755 "$APPDIR/opencode-cli"
printf '%s' "$CLI_VER" > "$APPDIR/opencode-cli.version"

msg "Criando launcher"
mkdir -p "$BIN" "$APPS"
cat > "$BIN/gambiarra-infinite" <<EOF
#!/bin/bash
APPDIR="\${GAMBIARRA_APPDIR:-$APPDIR}"
XDG_CONFIG_HOME="\${XDG_CONFIG_HOME:-\$HOME/.config}"
flags=()
if [[ -f "\$XDG_CONFIG_HOME/gambiarra-infinite-flags.conf" ]]; then
  mapfile -t flags < <(grep -vE '^[[:space:]]*(#|\$)' "\$XDG_CONFIG_HOME/gambiarra-infinite-flags.conf")
fi
exec electron "\${flags[@]}" "\$APPDIR" "\$@"
EOF
chmod +x "$BIN/gambiarra-infinite"

msg "Instalando ícone e entrada de menu"
for spec in 32:32x32 64:64x64 128:128x128 256:128x128@2x 512:icon; do
  size="${spec%%:*}"; file="${spec##*:}"
  if [ -f "$SRC/desktop-pkg/resources/icons/$file.png" ]; then
    install -Dm644 "$SRC/desktop-pkg/resources/icons/$file.png" "$ICONS/${size}x${size}/apps/gambiarra-infinite.png"
  fi
done
cat > "$APPS/gambiarra-infinite.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=GambiarraInfinite V4
GenericName=AI Coding App
Comment=Write and run code with the AI model and provider you choose
Exec=$BIN/gambiarra-infinite %U
Icon=gambiarra-infinite
Terminal=false
Categories=Development;IDE;TextEditor;
Keywords=ai;code;editor;opencode;
StartupNotify=true
StartupWMClass=GambiarraInfinite V4
EOF
command -v update-desktop-database >/dev/null && update-desktop-database "$APPS" 2>/dev/null || true
command -v gtk-update-icon-cache >/dev/null && gtk-update-icon-cache -qtf "$ICONS/.." 2>/dev/null || true

# Desinstalador
cat > "$PREFIX/uninstall.sh" <<EOF
#!/usr/bin/env bash
set -euo pipefail
rm -rf "$PREFIX"
rm -f "$BIN/gambiarra-infinite" "$APPS/gambiarra-infinite.desktop"
rm -f "$ICONS"/{32x32,64x64,128x128,256x256,512x512}/apps/gambiarra-infinite.png
echo "GambiarraInfinite V4 removido."
EOF
chmod +x "$PREFIX/uninstall.sh"

if [ "${GAMBIARRA_NO_PATH:-0}" != "1" ] && [[ ":$PATH:" != *":$BIN:"* ]]; then
  RC="$HOME/.bashrc"; [ -n "${ZSH_VERSION:-}" ] && RC="$HOME/.zshrc"
  if ! grep -q 'gambiarra-infinite' "$RC" 2>/dev/null && [ -w "$RC" ]; then
    printf '\n# gambiarra-infinite\nexport PATH="%s:$PATH"\n' "$BIN" >> "$RC"
    msg "Adicionei $BIN ao PATH em $RC (reabra o terminal)"
  fi
fi

echo
msg "Pronto!"
echo "  Rode:   gambiarra-infinite"
echo "  Menu:   'GambiarraInfinite V4'"
echo "  Desinstalar:  $PREFIX/uninstall.sh"
echo
echo "Se o Electron reclamar de sandbox:  gambiarra-infinite --no-sandbox"
