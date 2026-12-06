#!/bin/bash
# GambiarraInfinite V4 — launcher template.
# @ELECTRON@ and @APPDIR@ are substituted at install time.
APPDIR="${GAMBIARRA_APPDIR:-@APPDIR@}"
XDG_CONFIG_HOME="${XDG_CONFIG_HOME:-$HOME/.config}"

flags=()
if [[ -f "$XDG_CONFIG_HOME/gambiarra-infinite-flags.conf" ]]; then
  mapfile -t flags < <(grep -vE '^[[:space:]]*(#|$)' "$XDG_CONFIG_HOME/gambiarra-infinite-flags.conf")
fi

export ELECTRON_OZONE_PLATFORM_HINT="${ELECTRON_OZONE_PLATFORM_HINT:-auto}"
exec @ELECTRON@ "${flags[@]}" "$APPDIR" "$@"
