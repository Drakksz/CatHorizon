#!/usr/bin/env python3
"""Own an installed 0.7.0 QA launch and prove preservation from before startup.

Runtime requires --execute and coordinator authorization. --self-test uses only
temporary synthetic profiles and mock pages/Jobs. It never launches the product.
"""
from __future__ import annotations

import argparse
from contextlib import ExitStack, closing
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sqlite3
import stat
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest import mock
import urllib.parse

import run_050_installed_ui as runner
import check_050_installed_ui as qa
import check_studio_020 as infra
from check_070_session_runtime import read_compiled_manifest

VERSION = "0.7.0"
MAX_FILE_BYTES = 32 * 1024 * 1024
MAX_INVENTORY_BYTES = 256 * 1024 * 1024
MAX_FILES = 4096
EXTRA_FILES = {
    "data/opencode/ui-state.json", "data/opencode/custom-wallpaper.bin",
    "data/opencode/custom-wallpaper.meta.json", "data/opencode/cathorizon-provider-proxy.json",
    "data/opencode/jb/.model-bindings.json",
    "data/opencode/web-models/accounts.json", "data/opencode/web-models/browser-settings.json",
}
APPEARANCE_KEYS = frozenset({
    "gambiarra.lite_mode", "gambiarra:effort-tier", "gambiarracode:custom-theme",
    "opencode.global.dat:language", "opencode-theme-id", "opencode-color-scheme",
    "opencode-theme-css-dark", "opencode-theme-css-light", "locale", "theme",
})
MAX_APPEARANCE_BYTES = 1024 * 1024
THEME_IDS = frozenset({
    "oc-2", "amoled", "aura", "ayu", "carbonfox", "catppuccin", "catppuccin-frappe", "catppuccin-macchiato",
    "cobalt2", "cursor", "dracula", "everforest", "flexoki", "github", "gruvbox", "kanagawa", "lucent-orng",
    "material", "matrix", "mercury", "monokai", "nightowl", "nord", "one-dark", "onedarkpro", "orng",
    "osaka-jade", "palenight", "rosepine", "shadesofpurple", "solarized", "synthwave84", "tokyonight",
    "vercel", "vesper", "zenburn", "larpcode-clear", "larpcode-ink",
})
BROWSER_APPEARANCE = """keys => {
  const state = {}; let size = 0;
  for (const key of keys) {
    const value = localStorage.getItem(key);
    if (value !== null && (value.length > 262144 || (size += value.length * 2) > 1048576)) return null;
    state[key] = value;
  }
  return {origin: location.origin, generation: performance.timeOrigin, state};
}"""
CONFIG_SUFFIXES = {".json", ".jsonc", ".md", ".txt", ".toml", ".yaml", ".yml", ".ini", ".cfg", ".conf"}
WEB_CACHE_DIRECTORIES = {"cache", "code cache", "gpucache", "shadercache", "grshadercache", "dawncache",
                         "service worker", "indexeddb", "local storage", "session storage", "crashpad"}


def checked_path(path, *, directory=False):
    path = Path(path).absolute()
    for item in (*reversed(path.parents), path):
        try:
            entry = item.lstat()
        except FileNotFoundError:
            continue
        qa.require(not stat.S_ISLNK(entry.st_mode) and not getattr(entry, "st_file_attributes", 0) & 0x400,
                   "Linked profile path refused")
        if item != path or directory:
            qa.require(stat.S_ISDIR(entry.st_mode), "Profile ancestor is not a directory")
    return path


def file_snapshot(path, limit=MAX_FILE_BYTES):
    """Only digest/length are returned; secret file contents never enter receipts."""
    path = checked_path(path)
    try:
        before = path.lstat()
    except FileNotFoundError:
        return None
    qa.require(stat.S_ISREG(before.st_mode) and before.st_nlink == 1 and before.st_size <= limit,
               "Profile file is linked, nonregular or exceeds the read bound")
    with path.open("rb") as stream:
        opened = os.fstat(stream.fileno())
        qa.require((before.st_dev, before.st_ino, before.st_size) == (opened.st_dev, opened.st_ino, opened.st_size),
                   "Profile file changed while opening")
        digest, size = hashlib.sha256(), 0
        while block := stream.read(1024 * 1024):
            size += len(block)
            qa.require(size <= limit, "Profile file exceeded the read bound")
            digest.update(block)
        after = os.fstat(stream.fileno())
    current = path.lstat()
    # CPython on Windows can report creation time as path.stat().st_ctime and
    # change time as fstat().st_ctime. Compare each clock within its own API.
    signature = lambda row: (row.st_dev, row.st_ino, row.st_size, row.st_mtime_ns)
    qa.require(signature(before) == signature(after) == signature(current) and size == before.st_size,
               "Profile file changed while fingerprinting")
    qa.require(before.st_ctime_ns == current.st_ctime_ns and opened.st_ctime_ns == after.st_ctime_ns,
               "Profile file metadata changed while fingerprinting")
    return {"bytes": size, "sha256": digest.hexdigest()}


def configuration_names(profile):
    def walk_error(_):
        raise AssertionError("Profile tree unreadable")
    names = set(qa.CONFIG_FILES) | EXTRA_FILES
    for relative in ("data/opencode/jb", "config/opencode", "data/opencode/studio", "data/opencode/web-models"):
        base = checked_path(profile / relative, directory=True)
        if not base.exists():
            continue
        for directory, subdirs, files in os.walk(base, followlinks=False, onerror=walk_error):
            checked_path(directory, directory=True)
            for name in list(subdirs):
                checked_path(Path(directory) / name, directory=True)
                if relative.endswith("web-models") and name.casefold() in WEB_CACHE_DIRECTORIES:
                    subdirs.remove(name)
            for name in files:
                file = Path(directory) / name
                if relative.endswith("studio") or file.suffix.lower() in CONFIG_SUFFIXES:
                    names.add(file.relative_to(profile).as_posix())
                qa.require(len(names) <= MAX_FILES, "Profile inventory exceeds its bound")
    return sorted(names)


def profile_fingerprint(profile):
    """Protect new preference/account storage and logical message parts, including WAL."""
    profile = checked_path(profile, directory=True)
    qa.require(profile.is_dir(), "Profile must already exist")
    names = configuration_names(profile)
    configuration, total = {}, 0
    for name in names:
        entry = file_snapshot(profile / name)
        total += entry["bytes"] if entry else 0
        qa.require(total <= MAX_INVENTORY_BYTES, "Profile inventory exceeds its aggregate read bound")
        configuration[name] = entry
    databases = {}
    root = checked_path(profile / "data/opencode", directory=True)
    paths = sorted(root.glob("*.db"))
    qa.require(len(paths) <= 16, "Database inventory exceeds its bound")
    for path in paths:
        qa.regular(path)
        qa.require(path.stat().st_nlink == 1, "Hard-linked database refused")
        for suffix in ("-wal", "-shm"):
            companion = checked_path(Path(str(path) + suffix))
            if companion.exists():
                qa.regular(companion)
                qa.require(companion.stat().st_nlink == 1, "Linked database companion refused")
        deadline = time.monotonic() + 15
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=2)) as database:
            database.set_progress_handler(lambda: int(time.monotonic() > deadline), 1000)
            database.execute("PRAGMA query_only=ON")
            database.execute("BEGIN")
            present = {row[0] for row in database.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            tables = {}
            for name in ("session_v2", "session_message", "session_part", "session", "permission", "kv"):
                if name not in present:
                    continue
                # session_part uses (message_id, ordinal), not an id column.
                columns = [row[1] for row in database.execute(f'PRAGMA table_info("{name}")')]
                quoted = lambda value: '"' + value.replace('"', '""') + '"'
                order = ",".join(map(quoted, columns))
                digest, count = hashlib.sha256(), 0
                predicate = " WHERE key LIKE 'cathorizon:permission-access:%'" if name == "kv" else ""
                for row in database.execute(f'SELECT * FROM "{name}"{predicate} ORDER BY {order}'):
                    count += 1
                    qa.require(count <= 1_000_000 and time.monotonic() <= deadline, "Logical session inventory exceeds its bound")
                    encoded = json.dumps(row, ensure_ascii=True, default=lambda value: value.hex(), separators=(",", ":")).encode("ascii")
                    digest.update(len(encoded).to_bytes(8, "big"))
                    digest.update(encoded)
                tables[name] = {"rows": count, "sha256": digest.hexdigest(), "columns": columns}
            databases[path.name] = tables
    return {"configuration": configuration, "logical_sessions": databases}


def fingerprint_digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


class PreservationProof:
    def __init__(self, profile, report, snapshot=profile_fingerprint):
        self.profile, self.report, self.snapshot = profile, report, snapshot
        self.before = snapshot(profile)
        report["preservation"] = {"baseline": "before_owned_host_creation", "before_sha256": fingerprint_digest(self.before),
                                  "checkpoints": [], "contents_retained": False}

    def check(self, phase):
        current = self.snapshot(self.profile)
        equal = current == self.before
        self.report["preservation"]["checkpoints"].append({"phase": phase, "equal": equal,
                                                        "sha256": fingerprint_digest(current)})
        if not equal:
            self.report["status"] = "failed"
        qa.require(equal, "Configuration, preferences, account storage or logical sessions changed; no restore attempted")


def json_without_duplicates(raw):
    def pairs(items):
        result = {}
        for key, value in items:
            qa.require(key not in result, "Duplicate JSON field")
            result[key] = value
        return result
    return json.loads(raw, object_pairs_hook=pairs)


def safe_theme_color(value):
    """Parse bounded color expressions, including hex colors inside color-mix."""
    pattern = r"#[0-9a-fA-F]+|--[a-z][a-z0-9-]*|[a-zA-Z][a-zA-Z0-9-]*|[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)%?|[(),/]"
    tokens, end = [], 0
    for match in re.finditer(pattern, value):
        if value[end:match.start()].strip():
            return False
        tokens.append(match.group().lower())
        end = match.end()
    if value[end:].strip() or not tokens or len(tokens) > 128:
        return False
    position = 0

    def take(expected=None):
        nonlocal position
        qa.require(position < len(tokens), "Incomplete theme color")
        token = tokens[position]
        qa.require(expected is None or token == expected, "Unexpected theme color token")
        position += 1
        return token

    def color(depth=0):
        qa.require(depth <= 8, "Theme color nesting exceeds bound")
        token = take()
        if token.startswith("#"):
            qa.require(re.fullmatch(r"#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})", token), "Invalid theme hex color")
            return
        if token in {"transparent", "currentcolor", "black", "white"}:
            return
        take("(")
        if token == "var":
            qa.require(re.fullmatch(r"--[a-z][a-z0-9-]{0,80}", take()), "Invalid theme variable")
            if position < len(tokens) and tokens[position] == ",":
                take(",")
                color(depth + 1)
        elif token == "color-mix":
            take("in")
            qa.require(take() in {"srgb", "srgb-linear", "oklab", "oklch", "lab", "lch"}, "Unknown theme color space")
            take(",")
            for index in range(2):
                color(depth + 1)
                if position < len(tokens) and tokens[position].endswith("%"):
                    qa.require(0 <= float(take()[:-1]) <= 100, "Invalid theme mix weight")
                if index == 0:
                    take(",")
        else:
            qa.require(token in {"rgb", "rgba", "hsl", "hsla", "hwb", "oklab", "oklch", "lab", "lch"},
                       "Unknown theme color function")
            channels = 0
            while position < len(tokens) and tokens[position] != ")":
                qa.require(re.fullmatch(r"[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)%?", take()), "Invalid theme color channel")
                channels += 1
                if position < len(tokens) and tokens[position] in {",", "/"}:
                    take()
            qa.require(channels in (3, 4), "Invalid theme color channel count")
        take(")")

    try:
        color()
        return position == len(tokens)
    except (AssertionError, ValueError):
        return False


def safe_appearance_value(key, value):
    """Validate only appearance formats; never admit arbitrary strings as migration data."""
    if value is None:
        return True
    if not isinstance(value, str) or len(value.encode("utf-8")) > MAX_APPEARANCE_BYTES:
        return False
    if re.search(r"api[_-]?key|auth[_-]?token|password|secret|cookie|private[_-]?key|bearer|https?://", value, re.I):
        return False
    if key == "gambiarra.lite_mode":
        return value in {"0", "1"}
    if key == "gambiarra:effort-tier":
        return value in {"fast", "low", "default", "high", "ultra_max"}
    if key == "opencode-color-scheme":
        return value in {"system", "dark", "light"}
    if key in {"locale", "opencode.global.dat:language"}:
        if key != "locale":
            try:
                document = json_without_duplicates(value)
                if not isinstance(document, dict) or set(document) != {"locale"}:
                    return False
                value = document["locale"]
            except (ValueError, AssertionError):
                return False
        return isinstance(value, str) and re.fullmatch(r"[a-z]{2}(?:-[A-Za-z]{2,4})?", value) is not None
    if key in {"theme", "opencode-theme-id"}:
        return value in THEME_IDS or key == "theme" and value in {"system", "dark", "light"}
    if key in {"opencode-theme-css-dark", "opencode-theme-css-light"}:
        # Public caches contain colors plus bounded v2 elevation shadows.
        parts = [part for part in value.split(";") if part.strip()]
        if not parts or len(parts) > 4096:
            return False
        for part in parts:
            declaration = re.fullmatch(r"\s*(--[a-z][a-z0-9-]{0,80})\s*:\s*(.+?)\s*", part, re.S)
            if not declaration:
                return False
            if not safe_theme_color(declaration[2]):
                pixels = r"-?(?:[0-9]{1,4}(?:\.[0-9]{1,4})?|\.[0-9]{1,4})px"
                color = r"var\(--v2-(?:alpha-(?:dark|light)-[0-9]{1,3}|grey-[0-9]{1,4})\)"
                shadow = rf"(?:inset\s+)?(?:{pixels}\s+){{4}}{color}"
                if (not declaration[1].startswith("--v2-elevation-") or len(declaration[2]) > 2048
                        or not re.fullmatch(rf"{shadow}(?:\s*,\s*{shadow}){{0,7}}", declaration[2])):
                    return False
        return True
    if key == "gambiarracode:custom-theme":
        try:
            theme = json_without_duplicates(value)
            if not isinstance(theme, dict) or not theme or not set(theme) <= {
                    "preset", "backgroundMode", "backgroundColor", "bgOpacity", "surfaceOpacity", "surfaceBlur",
                    "showMatrix", "matrixOpacity", "jbOverridesAccent", "customColors", "colors"}:
                return False
            for name, item in theme.items():
                if name in {"showMatrix", "jbOverridesAccent", "customColors"}:
                    valid = type(item) is bool
                elif name in {"bgOpacity", "surfaceOpacity", "surfaceBlur", "matrixOpacity"}:
                    valid = type(item) in (int, float) and math.isfinite(item) and 0 <= item <= (20 if name == "surfaceBlur" else 1)
                elif name == "colors":
                    valid = isinstance(item, dict) and set(item) <= {"bgBase", "bgSurface", "accent", "text", "border"} and all(
                        isinstance(color, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", color) for color in item.values())
                elif name == "backgroundColor":
                    valid = isinstance(item, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", item)
                elif name == "backgroundMode":
                    valid = item in ("default", "color", "image")
                else:
                    valid = isinstance(item, str) and re.fullmatch(r"[a-z][a-z0-9-]{0,63}", item)
                if not valid:
                    return False
            return True
        except (ValueError, AssertionError):
            return False
    return False


class NoopPreferenceSync:
    """Suppress equal stored values or an exact initial browser mirror, without forwarding writes."""
    def __init__(self, profile, expected, *, clock=time.monotonic):
        self.file = profile / "data/opencode/ui-state.json"
        self.expected = expected["configuration"]["data/opencode/ui-state.json"]
        self.state = {}
        self.valid = True
        self.page = self.frame = self.browser_before = None
        self.browser_valid = False
        self.browser_current = self.browser_sealed = None
        self.clock, self.mount_deadline = clock, None
        self.browser_diagnostic = {}
        self.browser_changes = []
        self.defaults_added = []
        if self.expected is not None:
            try:
                qa.require(file_snapshot(self.file) == self.expected, "UI baseline changed")
                raw = self.file.read_bytes()
                qa.require(hashlib.sha256(raw).hexdigest() == self.expected["sha256"], "UI baseline changed")
                value = json_without_duplicates(raw)
                qa.require(isinstance(value, dict) and all(isinstance(item, str) for item in value.values()), "Invalid stored UI dictionary")
                self.state = value
            except Exception:
                self.valid = False

    def capture_browser(self, page):
        """Read known localStorage keys once at attachment, before any interaction."""
        if self.expected is not None or self.page is not None:
            return
        self.page, self.frame = page, page.main_frame
        self.mount_deadline = self.clock() + 15
        try:
            before = self.frame.evaluate(BROWSER_APPEARANCE, sorted(APPEARANCE_KEYS))
            qa.require(isinstance(before, dict) and set(before) == {"origin", "generation", "state"}, "Invalid browser baseline")
            qa.loopback_url(before["origin"])
            qa.require(type(before["generation"]) in (int, float) and math.isfinite(before["generation"]), "Invalid browser generation")
            state = before["state"]
            qa.require(isinstance(state, dict) and set(state) == APPEARANCE_KEYS, "Invalid browser appearance keys")
            self.browser_diagnostic["unsupported_keys"] = [key for key in sorted(APPEARANCE_KEYS)
                if not safe_appearance_value(key, state[key])]
            qa.require(not self.browser_diagnostic["unsupported_keys"], "Unsupported browser appearance baseline")
            qa.require(len(json.dumps(before).encode()) <= MAX_APPEARANCE_BYTES, "Browser baseline exceeds its bound")
            self.browser_before, self.browser_valid = before, True
            self.browser_current = before
        except Exception:
            self.browser_valid = False

    def browser_unchanged(self, frame=None):
        if not self.browser_valid or self.browser_before is None:
            return False
        try:
            self.browser_diagnostic = {"frame_unchanged": (frame is None or frame is self.frame)
                and self.page.main_frame is self.frame and not self.frame.is_detached(),
                "sealed": self.browser_sealed is not None, "changes": [], "unsupported_keys": []}
            qa.require(self.browser_diagnostic["frame_unchanged"], "Browser frame changed")
            current = self.frame.evaluate(BROWSER_APPEARANCE, sorted(APPEARANCE_KEYS))
            qa.require(isinstance(current, dict) and set(current) == {"origin", "generation", "state"}
                       and isinstance(current["state"], dict) and set(current["state"]) == APPEARANCE_KEYS,
                       "Invalid browser appearance snapshot")
            self.browser_diagnostic.update(origin_unchanged=current["origin"] == self.browser_before["origin"],
                generation_unchanged=current["generation"] == self.browser_before["generation"])
            changes = [{"key": key, "change": "added" if self.browser_current["state"][key] is None else
                        "deleted" if current["state"][key] is None else "modified"}
                       for key in sorted(APPEARANCE_KEYS) if current["state"][key] != self.browser_current["state"][key]]
            self.browser_diagnostic["changes"] = changes
            self.browser_changes.extend({**row, "before_seal": self.browser_sealed is None} for row in changes)
            qa.require(len(self.browser_changes) <= 32, "Browser appearance diagnostics exceed their bound")
            qa.require(self.browser_diagnostic["origin_unchanged"] and self.browser_diagnostic["generation_unchanged"],
                       "Browser document changed")
            self.browser_diagnostic["unsupported_keys"] = [key for key in sorted(APPEARANCE_KEYS)
                if not safe_appearance_value(key, current["state"][key])]
            qa.require(len(json.dumps(current).encode()) <= MAX_APPEARANCE_BYTES
                       and not self.browser_diagnostic["unsupported_keys"],
                       "Unsupported browser appearance value")
            if self.browser_sealed is None:
                qa.require(self.clock() <= self.mount_deadline, "Browser initialization exceeded its bound")
                # Only null -> safe default is allowed during mount. Every observed
                # non-null value, including OFF and an added default, stays anchored.
                qa.require(all(row["change"] == "added" for row in changes), "Preexisting browser appearance changed")
            else:
                qa.require(current == self.browser_sealed, "Sealed browser appearance changed")
            self.browser_current = current
            self.defaults_added[:] = [key for key in sorted(APPEARANCE_KEYS)
                if self.browser_before["state"][key] is None and current["state"][key] is not None]
            return True
        except Exception:
            self.browser_valid = False
            return False

    def seal_browser(self):
        """Seal once after initialization and before the first UI interaction."""
        if self.browser_sealed is not None or not self.browser_unchanged():
            return False
        self.browser_sealed = self.browser_current
        self.browser_diagnostic["sealed"] = True
        return True

    def wait_for_initial_defaults(self):
        """Observe initialization until known appearance keys stay stable for 200 ms."""
        previous, stable_since = None, self.clock()
        while self.browser_valid and self.clock() <= self.mount_deadline:
            if not self.browser_unchanged():
                return False
            if self.browser_current != previous:
                previous, stable_since = self.browser_current, self.clock()
            elif self.clock() - stable_since >= 0.2:
                return True
            self.page.wait_for_timeout(min(50, max(1, math.ceil((self.mount_deadline - self.clock()) * 1000))))
        self.browser_valid = False
        return False

    def accepts_initial_mirror(self, raw, frame):
        if self.expected is not None or self.browser_before is None or not isinstance(raw, bytes) or len(raw) > MAX_APPEARANCE_BYTES:
            return False
        try:
            qa.require(file_snapshot(self.file) is None, "API state appeared after the absent baseline")
            payload = json_without_duplicates(raw)
            qa.require(self.browser_unchanged(frame), "Browser baseline changed before mirror")
            mirror = {key: value for key, value in self.browser_current["state"].items() if value is not None}
            qa.require(bool(mirror) and isinstance(payload, dict) and set(payload) == {"state"}
                       and payload["state"] == mirror, "Initial mirror differs from the exact browser baseline")
            return True
        except Exception:
            return False

    def accepts(self, raw):
        if not self.valid or not isinstance(raw, bytes) or len(raw) > 16 * 1024 * 1024:
            return False
        try:
            qa.require(file_snapshot(self.file) == self.expected, "UI file changed before guarded sync")
            payload = json_without_duplicates(raw)
            qa.require(isinstance(payload, dict) and set(payload) == {"state"} and isinstance(payload["state"], dict), "Invalid sync envelope")
            for key, value in payload["state"].items():
                qa.require(key in APPEARANCE_KEYS, "Nonappearance sync field")
                qa.require(value is None or isinstance(value, str) and len(value.encode("utf-16-le", errors="surrogatepass")) // 2 <= 262144,
                           "Invalid sync value")
                qa.require((value is None and key not in self.state) or isinstance(value, str) and self.state.get(key) == value,
                           "Preference mutation refused")
            return True
        except Exception:
            return False


def installed_guard(origin, report, sync):
    def guard(route):
        request = route.request
        uri = urllib.parse.urlsplit(request.url)
        if f"{uri.scheme}://{uri.netloc}" != origin:
            report["external_requests"].append(uri.hostname)
            return route.abort("blockedbyclient")
        if request.method == "POST" and uri.path == "/_larpcode/ui-state":
            suppression = None
            if (not uri.query and not uri.fragment
                    and request.headers.get("content-type", "").split(";", 1)[0].lower() == "application/json"):
                if sync.accepts(request.post_data_buffer):
                    suppression = "noop_preference_sync_suppressed"
                else:
                    try:
                        if sync.accepts_initial_mirror(request.post_data_buffer, request.frame):
                            suppression = "migration_suppressed"
                    except Exception:
                        pass  # A service worker or detached request has no eligible page frame.
            if suppression:
                report[suppression] = report.get(suppression, 0) + 1
                return route.fulfill(status=200, content_type="application/json", headers={"cache-control": "no-store"},
                                      body=json.dumps({"ok": True, "count": len(sync.state)}))
            report["blocked_mutations"].append({"method": request.method, "path": uri.path, "reason": "not_a_proven_noop"})
            return route.abort("blockedbyclient")
        if request.method not in {"GET", "HEAD", "OPTIONS"} and not (
                qa.is_read_only_rpc(request.method, uri.path) or qa.is_local_warmup(request.method, uri.path)
                or qa.is_local_worktree_refresh(request.method, uri.path)):
            report["blocked_mutations"].append({"method": request.method, "path": uri.path})
            return route.abort("blockedbyclient")
        qa.record_local_warmup(request.method, uri.path, report)
        qa.record_local_worktree_refresh(request.method, uri.path, report)
        return route.continue_()
    return guard


def install_early_context_guard(context, page, origin, report, sync):
    sync.capture_browser(page)
    guard = installed_guard(origin, report, sync)
    context.route("**/*", guard)
    context.route_web_socket("**/*", lambda ws: ws.close(code=1008, reason="guarded installed QA"))
    def attach(target):
        target.on("pageerror", lambda _: report["page_errors"].append("page_error"))
        target.on("console", lambda message: report["console_errors"].append("console_error") if message.type == "error" else None)
        def response_seen(response):
            if response.status >= 400:
                report["http_error_responses"].append({"method": response.request.method,
                    "path": urllib.parse.urlsplit(response.url).path, "status": response.status})
        target.on("response", response_seen)
    context.on("page", attach)
    for target in context.pages:
        attach(target)
    if page not in context.pages:
        attach(page)
    return guard


def close_owned_host(owner, timeout=5, *, clock=time.monotonic, pause=time.sleep):
    """Verify the entire private Job is empty before releasing its handle."""
    result = {"scope": "owned installed host Job only", "root_stopped": False, "tree_termination_confirmed": False,
              "forced_owned_job": False}
    close_errors = []
    deadline = clock() + timeout

    def wait_root(milliseconds):
        code = owner.api.kernel.WaitForSingleObject(owner.process, milliseconds)
        qa.require(code in (0, 0x102), "Owned process wait failed or returned an unexpected Windows status")
        return code

    try:
        if owner.exit_code() is None:
            for window in owner.api.windows(owner.pid):
                owner.api.user.PostMessageW(window["hwnd"], 0x10, 0, 0)
            wait_root(min(3000, max(0, math.ceil((deadline - clock()) * 1000))))
        if owner.pids():
            owner.api.check(owner.api.kernel.TerminateJobObject(owner.job, 1))
            result["forced_owned_job"] = True
        while owner.pids() and clock() < deadline:
            pause(min(0.05, max(0, deadline - clock())))
        # An empty Job can precede the root process handle becoming signaled.
        result["root_wait_result"] = wait_root(max(0, math.ceil((deadline - clock()) * 1000)))
        result["root_exit_code"] = owner.exit_code() if result["root_wait_result"] == 0 else None
        result["root_stopped"] = result["root_exit_code"] is not None
        result["tree_termination_confirmed"] = not owner.pids()
    finally:
        for name in ("thread", "process", "job"):
            handle = getattr(owner, name, None)
            if handle:
                try:
                    owner.api.check(owner.api.kernel.CloseHandle(handle))
                except Exception:
                    close_errors.append(name)
                finally:
                    setattr(owner, name, None)
    qa.require(not close_errors, "Owned GUI handles did not all close")
    return result


def wait_app_target(browser, owner, timeout=60):
    """Find the owned loopback page before waiting for rendered UI/onboarding."""
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        qa.require(owner.exit_code() is None, "Owned host exited before attachment")
        pages = [page for context in browser.contexts for page in context.pages if not page.is_closed()]
        candidates = []
        for page in pages:
            uri = urllib.parse.urlsplit(page.url)
            if uri.scheme == "http" and uri.hostname == "127.0.0.1" and uri.port:
                candidates.append(page)
        qa.require(len(candidates) <= 1, "Ambiguous application target")
        if candidates:
            return candidates[0]
        if pages:
            pages[0].wait_for_timeout(50)
        else:
            time.sleep(0.05)
    raise TimeoutError("Owned loopback WebView target did not appear")


def run(args):
    qa.require(args.execute and os.name == "nt", "Explicit Windows installed runtime execution is required")
    runner.validate_hashes(args)
    output = qa.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    report = {"schema_version": 1, "version": VERSION, "private": True, "status": "failed", "checks": [], "screenshots": [],
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "model_called": False,
              "settings_written_by_harness": False, "network_rotation_requested": False,
              "external_requests": [], "blocked_mutations": [], "page_errors": [], "console_errors": [],
               "http_error_responses": [], "noop_preference_sync_suppressed": 0,
               "migration_suppressed": 0,
              "limits": ["Native startup begins before CDP attachment. Full fingerprints before launch and at later checkpoints detect observed drift; no claim of blocking all startup requests.",
                          "Equal stored appearance syncs count as no-ops. With an absent API file, only an exact full mirror of validated current browser appearance may be suppressed as migration_suppressed; no backend write occurs. Product POST behavior is covered separately.",
                          "Before interaction, a bounded 15-second initialization window allows only safe additions to known keys absent at attachment. Every observed string remains exact, including OFF. A single seal before onboarding then freezes all known keys. Document/frame changes always fail; changes before attachment or between observations are not proven absent.",
                         "Screenshots and hash receipts remain private; no message bodies, cookie values or configuration contents are retained in JSON.",
                         "Web Models config/session-backup JSON and access-policy storage are hashed; Chromium cache databases and external clients' personal directories are not traversed.",
                         "Saved network bootstrap and local Whisper warmup may run during an authorized launch; QA requests no rotation or transcription."]}
    profile = Path(os.environ["LOCALAPPDATA"]) / "CatHorizon"
    installed = Path(os.environ["LOCALAPPDATA"]) / "Programs/CatHorizon"
    owner = proof = None
    stack = ExitStack()
    try:
        report["stage"] = "installed_image_and_manifest_identity"
        host, engine = qa.regular(installed / "CatHorizon.exe"), qa.regular(installed / "engine/opencode-cli.exe")
        manifest = qa.regular(args.compiled_inputs)
        expected = read_compiled_manifest(manifest, args.compiled_inputs_sha256, args.engine_sha256, engine.stat().st_size)
        for pid, row in qa.process_table().items():
            if row["name"].casefold() in {"cathorizon.exe", "opencode-cli.exe"}:
                qa.require(qa.process_image(pid) not in {host, engine}, "Installed CatHorizon is already open; no process was stopped")
        # Capture once before creating/resuming the host, including onboarding.
        report["stage"] = "prestartup_profile_fingerprint"
        proof = PreservationProof(profile, report)
        sync = NoopPreferenceSync(profile, proof.before)
        port = infra.reserve_loopback_port({4198, 4199, 8787})
        environment = runner.host_environment(os.environ, port)
        import smoke_installer_ui as gui
        api = gui.Windows()
        host_lock = stack.enter_context(gui.LockedImage(api, host))
        engine_lock = stack.enter_context(gui.LockedImage(api, engine))
        qa.require(host_lock.fingerprint() == args.host_sha256.lower(), "Installed host SHA-256 differs")
        qa.require(engine_lock.fingerprint() == args.engine_sha256.lower(), "Installed engine SHA-256 differs")
        owner = gui.OwnedGui(api, host, environment)
        report["stage"] = "owned_host_start_before_cdp"
        owner.resume()
        endpoint, _ = gui.await_cdp(api, owner, port, time.monotonic() + 60)
        from playwright.sync_api import sync_playwright
        with gui.driver_environment(environment), sync_playwright() as playwright:
            browser = playwright.chromium.connect_over_cdp(endpoint, timeout=15000)
            page = wait_app_target(browser, owner)
            page.set_default_timeout(15000)
            uri = urllib.parse.urlsplit(page.url)
            origin = urllib.parse.urlunsplit((uri.scheme, uri.netloc, "", "", ""))
            qa.loopback_url(origin)
            install_early_context_guard(page.context, page, origin, report, sync)
            report["browser_appearance_preservation"] = {"baseline": "at_attachment_before_interaction",
                "captured": sync.browser_before is not None, "api_state_baseline_absent": sync.expected is None,
                "contents_retained": False, "checkpoints": [], "changes": sync.browser_changes,
                "defaults_added": sync.defaults_added, "initialization_limit_seconds": 15,
                "sealed_before_first_interaction": False,
                "unsupported_keys": sync.browser_diagnostic.get("unsupported_keys", [])}
            qa.require(sync.expected is not None or sync.browser_before is not None, "Browser appearance baseline unavailable")

            def check_browser(phase, *, seal=False):
                if sync.browser_before is not None:
                    equal = sync.wait_for_initial_defaults() and sync.seal_browser() if seal else sync.browser_unchanged()
                    report["browser_appearance_preservation"]["checkpoints"].append({"phase": phase, "equal": equal,
                        **sync.browser_diagnostic})
                    report["browser_appearance_preservation"]["sealed_before_first_interaction"] = sync.browser_sealed is not None
                    report["browser_appearance_preservation"]["unsupported_keys"] = sync.browser_diagnostic.get("unsupported_keys", [])
                    qa.require(equal, "Browser appearance/frame changed after attachment; no restore attempted")

            check_browser("at_attachment_before_mount")
            report["stage"] = "attachment_and_onboarding_preservation"
            proof.check("after_attachment_before_onboarding")
            # Match the historical onboarding readiness without clicking. This also
            # waits for bootstrap/enhancements before freezing initialized defaults.
            page.wait_for_function("""() => {
              if (!document.getElementById('root')?.children.length) return false;
              try { if (localStorage.getItem('cathorizon.onboarding.v1.state')) return true; } catch {}
              const guide = document.getElementById('cathorizon-onboarding');
              return Boolean(guide && window.__CATHORIZON_ONBOARDING__ && guide.dataset.phase === 'welcome');
            }""", timeout=max(1, math.ceil((sync.mount_deadline - sync.clock()) * 1000))
                if sync.mount_deadline is not None else 15000)
            check_browser("after_mount_before_first_interaction", seal=True)
            runner.dismiss_onboarding(page)
            proof.check("after_onboarding")
            check_browser("after_onboarding")
            info = qa.json_get(page, "/api/info")
            engine_pid = info.get("pid")
            qa.require(type(engine_pid) is int and engine_pid in owner.pids(), "API engine PID is outside the owned Job")
            qa.require(qa.process_image(engine_pid) == engine, "Owned engine image differs")
            qa.require(str(info.get("version", "")).split("+")[0] == VERSION, "Installed API version differs")
            if urllib.parse.urlsplit(page.url).path not in ("/", "/new-session"):
                page.goto(origin + "/", wait_until="domcontentloaded")
                runner.dismiss_onboarding(page)
            execution = SimpleNamespace(installed=True, version=VERSION, engine_pid=engine_pid,
                profile_root=profile, require_pets=["cat", "dog"], allow_personal_profile_read_only=True)
            report["stage"] = "installed_read_only_assertions"
            qa.exercise(page, page.context, origin, expected, output, report, execution)
            loaded = page.evaluate("() => performance.getEntriesByType('resource').map(row=>row.name)")
            resources = {urllib.parse.unquote(urllib.parse.urlsplit(url).path).lstrip("/") for url in loaded
                         if urllib.parse.urlsplit(url).netloc == urllib.parse.urlsplit(origin).netloc
                         and urllib.parse.urlsplit(url).path.endswith((".js", ".css"))}
            qa.verify_http_assets(page.context, origin, expected, resources, report)
            proof.check("after_read_only_exercises")
            check_browser("after_read_only_exercises")
            qa.require(not any(report[name] for name in ("page_errors", "console_errors", "http_error_responses", "external_requests", "blocked_mutations")),
                       "Browser error, outbound request or attempted mutation observed")
            report["owned_engine_verified"] = True
            report["status"] = "passed_read_only_ui"
        qa.require(host_lock.fingerprint() == args.host_sha256.lower() and engine_lock.fingerprint() == args.engine_sha256.lower(),
                   "Installed image bytes changed")
        report["identity"] = {name: getattr(args, name).lower() for name in ("host_sha256", "engine_sha256", "compiled_inputs_sha256")}
    except Exception as error:
        report.update(status="failed", error_class=type(error).__name__, failed_stage=report.get("stage"))
    finally:
        if owner is not None:
            try:
                report["cleanup"] = close_owned_host(owner)
                qa.require(report["cleanup"]["root_stopped"] and report["cleanup"]["tree_termination_confirmed"], "Owned host tree did not stop")
            except Exception as error:
                report.update(status="failed", cleanup_error_class=type(error).__name__)
        if proof is not None:
            try:
                proof.check("after_owned_job_cleanup")
                report["profile_preserved_across_owned_launch"] = all(row["equal"] for row in report["preservation"]["checkpoints"])
            except Exception as error:
                report.update(status="failed", profile_preserved_across_owned_launch=False, preservation_error_class=type(error).__name__)
        try:
            stack.close()
        except Exception as error:
            report.update(status="failed", lock_cleanup_error_class=type(error).__name__)
        with (output / "runner-result.json").open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=True, indent=2)
            stream.write("\n")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]), "report": str(output / "runner-result.json"),
                      "error_class": report.get("error_class")}))
    return int(report["status"] != "passed_read_only_ui")


def self_test():
    def public_theme_caches():
        """Execute only pinned public color functions in a VM; parse theme data with AST."""
        import subprocess
        root = Path(__file__).resolve().parents[1]
        program = r'''
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), crypto = require("node:crypto");
const root = JSON.parse(fs.readFileSync(0, "utf8")).root;
const ts = require(path.join(root, "source/node_modules/typescript/lib/typescript.js"));
const base = path.join(root, "source/packages/v5-web/assets/_assets"), sources = {};
function read(name, expected) {
  const raw = fs.readFileSync(path.join(base, name));
  const sha = crypto.createHash("sha256").update(raw).digest("hex");
  if (expected && sha !== expected) throw Error("Public theme source hash differs");
  sources[name] = {sha256: sha, bytes: raw.length};
  return raw.toString("utf8");
}
function parse(name, text) { return ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS); }
const text = read("context-BRs7_cT0.js", "23fda9ef2bd3722796fbf4890a7ba7e5fb87cdedcb3b73d03db3d11e3c1d52e5");
const tree = parse("context.js", text);
const fn = (tree, name) => tree.statements.find(n => ts.isFunctionDeclaration(n) && n.name.text === name);
const pure = text.slice(fn(tree, "l").getStart(tree), fn(tree, "fe").end);
function execute(code, input) {
  if (/\b(?:document|window|fetch|localStorage|require|import|process)\b/.test(code)) throw Error("Non-pure theme slice refused");
  return vm.runInNewContext(code, {input}, {timeout: 15000});
}
const entries = [];
function mappings(n) {
  if (ts.isPropertyAssignment(n) && ts.isStringLiteral(n.name) && n.name.text.startsWith("./themes/")) {
    const calls = [];
    function visit(c) { if (ts.isCallExpression(c) && c.expression.kind === ts.SyntaxKind.ImportKeyword) calls.push(c); ts.forEachChild(c, visit); }
    visit(n.initializer);
    if (calls.length !== 1 || !ts.isStringLiteralLike(calls[0].arguments[0])) throw Error("Theme mapping differs");
    entries.push({id: n.name.text.slice(9, -5), file: path.basename(calls[0].arguments[0].text)});
  }
  ts.forEachChild(n, mappings);
}
mappings(tree);
if (entries.length !== 36) throw Error("Expected 36 public themes");
const themes = entries.map(row => {
  const source = read(row.file), tree = parse(row.file, source), variables = new Map();
  for (const n of tree.statements) if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations)
    if (ts.isIdentifier(d.name)) variables.set(d.name.text, d.initializer);
  function data(n, seen = new Set()) {
    if (ts.isStringLiteralLike(n)) return n.text;
    if (ts.isNumericLiteral(n)) return Number(n.text);
    if (n.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (n.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (ts.isIdentifier(n)) {
      if (seen.has(n.text) || !variables.has(n.text)) throw Error("Invalid theme data reference");
      return data(variables.get(n.text), new Set([...seen, n.text]));
    }
    if (ts.isObjectLiteralExpression(n)) {
      const out = {};
      for (const p of n.properties) {
        if (!ts.isPropertyAssignment(p) || !(ts.isIdentifier(p.name) || ts.isStringLiteralLike(p.name))) throw Error("Non-data theme property");
        out[p.name.text] = data(p.initializer, seen);
      }
      return out;
    }
    throw Error("Executable theme initializer refused");
  }
  const candidates = [...variables.values()].filter(n => n && ts.isObjectLiteralExpression(n)
    && ["id", "light", "dark"].every(key => n.properties.some(p => p.name?.text === key)));
  if (candidates.length !== 1) throw Error("Expected one public theme record");
  const theme = data(candidates[0]);
  if (theme.id !== row.id) throw Error("Theme id differs");
  return {id: row.id, theme, kind: "public"};
});
for (const [name, colors, convert, choice, sha] of [
  ["index-DwT3m3xH.js", "Rs", "Bs", "Fs", "43893f82ceb32ac41c410818ed57c4e7652ed5324db72f3029458377380e6291"],
  ["index-DQ8o4doe.js", "Fs", "Vs", "Ms", "cae844a953649e7c2778dafb79f1cfb47dc02b6c2d7c5f99c931127dee29881d"],
]) {
  const source = read(name, sha), tree = parse(name, source);
  const functions = [colors, convert].map(name => fn(tree, name).getText(tree)).join("\n");
  let choices;
  for (const n of tree.statements) if (ts.isVariableStatement(n)) for (const d of n.declarationList.declarations)
    if (d.name.text === choice) choices = d.initializer.getText(tree);
  const kits = execute(functions + "\n(" + choices + ").map(item => " + convert + "(item))");
  if (kits.length !== 1 || kits[0].id !== "larpcode-ink") throw Error("Ink kit mapping differs");
  themes.push({id: kits[0].id, entry: name, theme: kits[0], kind: "kit"});
}
const compound = structuredClone(themes.find(row => row.id === "oc-2"));
compound.kind = "compound_fixture";
for (const mode of ["light", "dark"]) compound.theme[mode].overrides["surface-base"] = "color-mix(in oklab, #fff 5%, #000)";
themes.push(compound);
const rows = execute(pure + '\ninput.flatMap(row => [false, true].map(dark => ({id: row.id, entry: row.entry, kind: row.kind, mode: dark ? "dark" : "light", css: oe(w(row.theme[dark ? "dark" : "light"], dark)) + "\\n  " + fe(W(row.theme[dark ? "dark" : "light"], dark))})))', themes);
process.stdout.write(JSON.stringify({sources, rows}));
'''
        result = subprocess.run(["node", "-e", program], input=json.dumps({"root": str(root)}),
            capture_output=True, text=True, encoding="utf-8", timeout=45, check=True)
        return json.loads(result.stdout)

    class Preservation(unittest.TestCase):
        def setUp(self):
            parent = Path(os.environ.get("CATHORIZON_HARNESS_TEST_ROOT", Path(os.environ.get("LOCALAPPDATA", tempfile.gettempdir())) / "Temp/opencode"))
            parent.mkdir(parents=True, exist_ok=True)
            temporary = tempfile.TemporaryDirectory(prefix="cathorizon-070-installed-synthetic-", dir=parent)
            self.addCleanup(temporary.cleanup)
            self.profile = Path(temporary.name)
            (self.profile / "data/opencode").mkdir(parents=True)

        def write(self, name, content):
            file = self.profile / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(content)
            return file

        def test_new_preferences_images_accounts_and_configs_all_change_fingerprint(self):
            for name in ("data/opencode/ui-state.json", "data/opencode/custom-wallpaper.bin",
                         "data/opencode/custom-wallpaper.meta.json", "data/opencode/web-models/accounts.json",
                         "data/opencode/web-models/browser-settings.json", "data/opencode/web-models/profiles/claude/gb-session-backup.json",
                         "data/opencode/studio/wallpaper.png", "data/opencode/jb/profile.txt"):
                with self.subTest(path=name):
                    before = profile_fingerprint(self.profile)
                    file = self.write(name, b"synthetic-private-before")
                    first = profile_fingerprint(self.profile)
                    self.assertNotEqual(before, first)
                    file.write_bytes(b"synthetic-private-after")
                    self.assertNotEqual(first, profile_fingerprint(self.profile))
                    self.assertNotIn("synthetic-private", json.dumps(first))

        def test_session_part_changes_are_seen_even_when_message_rows_are_identical(self):
            file = self.profile / "data/opencode/opencode.db"
            with closing(sqlite3.connect(file)) as database, database:
                database.executescript('CREATE TABLE session_message (id TEXT PRIMARY KEY, data TEXT);'
                    'CREATE TABLE session_part (message_id TEXT, ordinal INTEGER, data TEXT, PRIMARY KEY(message_id,ordinal));'
                    'INSERT INTO session_message VALUES ("one", "metadata");'
                    'INSERT INTO session_part VALUES ("one", 0, "synthetic-secret-body-before");')
            before = profile_fingerprint(self.profile)
            with closing(sqlite3.connect(file)) as database, database:
                database.execute('UPDATE session_part SET data="synthetic-secret-body-after"')
            after = profile_fingerprint(self.profile)
            self.assertEqual(before["logical_sessions"][file.name]["session_message"], after["logical_sessions"][file.name]["session_message"])
            self.assertNotEqual(before, after)
            self.assertNotIn("synthetic-secret", json.dumps(after))

        def test_wal_committed_message_parts_are_included_and_reader_releases_handles(self):
            file = self.profile / "data/opencode/wal-session.db"
            with closing(sqlite3.connect(file)) as writer:
                writer.execute("PRAGMA journal_mode=WAL")
                writer.execute("PRAGMA wal_autocheckpoint=0")
                writer.execute("CREATE TABLE session_part (message_id TEXT, ordinal INTEGER, data TEXT)")
                writer.execute("INSERT INTO session_part VALUES ('message', 0, 'synthetic-before')")
                writer.commit()
                before = profile_fingerprint(self.profile)
                writer.execute("UPDATE session_part SET data='synthetic-after'")
                writer.commit()
                self.assertTrue(Path(str(file) + "-wal").is_file())
                self.assertNotEqual(before, profile_fingerprint(self.profile))
            file.unlink()  # A leaked read-only connection would fail on Windows.

        def test_file_fingerprint_accepts_rewrite_before_snapshot_but_sees_new_bytes(self):
            file = self.write("data/opencode/ui-state.json", b"synthetic-before")
            first = file_snapshot(file)
            file.write_bytes(b"synthetic-after")
            self.assertNotEqual(first, file_snapshot(file))

        def test_access_policy_settings_are_protected_without_hashing_unrelated_kv_cache(self):
            file = self.profile / "data/opencode/settings.db"
            with closing(sqlite3.connect(file)) as database, database:
                database.execute("CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT)")
                database.execute("INSERT INTO kv VALUES ('cathorizon:permission-access:profile', 'ask')")
                database.execute("INSERT INTO kv VALUES ('unrelated-cache', 'first')")
            before = profile_fingerprint(self.profile)
            with closing(sqlite3.connect(file)) as database, database:
                database.execute("UPDATE kv SET value='second' WHERE key='unrelated-cache'")
            self.assertEqual(before, profile_fingerprint(self.profile))
            with closing(sqlite3.connect(file)) as database, database:
                database.execute("UPDATE kv SET value='full' WHERE key LIKE 'cathorizon:permission-access:%'")
            self.assertNotEqual(before, profile_fingerprint(self.profile))

        def test_startup_mutation_is_rejected_and_never_cleared_by_later_restore(self):
            file = self.write("data/opencode/ui-state.json", b'{"theme":"dark"}\n')
            report = {"status": "running"}
            proof = PreservationProof(self.profile, report)
            file.write_bytes(b'{"theme":"light"}\n')
            with self.assertRaises(AssertionError): proof.check("before_onboarding")
            file.write_bytes(b'{"theme":"dark"}\n')
            proof.check("after_cleanup")
            self.assertEqual(report["status"], "failed")
            self.assertFalse(all(row["equal"] for row in report["preservation"]["checkpoints"]))
            self.assertNotIn("theme", json.dumps(report))

        def test_noop_sync_never_forwards_a_write_or_changes_noncanonical_file_bytes(self):
            file = self.write("data/opencode/ui-state.json", b'{ "theme" : "dark", "future" : "keep" }\r\n')
            before = file.read_bytes()
            sync = NoopPreferenceSync(self.profile, profile_fingerprint(self.profile))
            report = {"external_requests": [], "blocked_mutations": [], "noop_preference_sync_suppressed": 0}
            guard = installed_guard("http://127.0.0.1:12345", report, sync)
            route = mock.Mock()
            route.request.url = "http://127.0.0.1:12345/_larpcode/ui-state"
            route.request.method = "POST"
            route.request.headers = {"content-type": "application/json"}
            route.request.post_data_buffer = b'{"state":{"theme":"dark","locale":null}}'
            guard(route)
            route.fulfill.assert_called_once()
            route.continue_.assert_not_called()
            route.abort.assert_not_called()
            self.assertEqual(file.read_bytes(), before)
            self.assertEqual(report["noop_preference_sync_suppressed"], 1)

        def test_mutating_deleting_coerced_duplicate_and_nonappearance_sync_are_blocked(self):
            self.write("data/opencode/ui-state.json", b'{"theme":"dark"}')
            sync = NoopPreferenceSync(self.profile, profile_fingerprint(self.profile))
            for raw in (b'{"state":{"theme":"light"}}', b'{"state":{"theme":null}}', b'{"state":{"theme":false}}',
                        b'{"state":{"theme":"dark","theme":"light"}}', b'{"state":{"password":"synthetic"}}',
                        b'{"state":[],"extra":true}', b'{"state":{"__proto__":"x"}}'):
                self.assertFalse(sync.accepts(raw))

        def test_absent_state_null_sync_is_suppressed_without_creating_file(self):
            sync = NoopPreferenceSync(self.profile, profile_fingerprint(self.profile))
            self.assertTrue(sync.accepts(b'{"state":{"theme":null}}'))
            self.assertFalse(sync.accepts(b'{"state":{"theme":"dark"}}'))
            self.assertFalse(sync.file.exists())

        def test_sync_stops_if_baseline_file_changed_outside_guard(self):
            file = self.write("data/opencode/ui-state.json", b'{"theme":"dark"}')
            sync = NoopPreferenceSync(self.profile, profile_fingerprint(self.profile))
            file.write_bytes(b'{"theme":"light"}')
            self.assertFalse(sync.accepts(b'{"state":{"theme":"dark"}}'))

        def browser(self):
            snapshot = {"origin": "http://127.0.0.1:12345", "generation": 1000,
                        "state": {key: None for key in APPEARANCE_KEYS}}
            snapshot["state"].update({"opencode-theme-id": "oc-2", "opencode-color-scheme": "dark",
                "gambiarra:effort-tier": "high", "opencode.global.dat:language": '{"locale":"pt-BR"}',
                "opencode-theme-css-dark": "--surface-base:#080808;--text-base:oklch(0.9 0.01 250);",
                "gambiarracode:custom-theme": '{"preset":"ink","showMatrix":false,"bgOpacity":0.45}'})
            frame = mock.Mock()
            frame.is_detached.return_value = False
            frame.evaluate.side_effect = lambda *_: json.loads(json.dumps(snapshot))
            page = mock.Mock(main_frame=frame)
            return page, frame, snapshot

        def test_real_public_theme_generators_and_both_ink_kits_pass_strict_mount_and_mirror(self):
            fixtures = public_theme_caches()
            rows = fixtures["rows"]
            self.assertEqual(len(rows), 78)  # 36 public themes, two entry kits, one controlled compound variant.
            root = Path(__file__).resolve().parents[1]
            manifest = json.loads((root / "analysis/release-0.7.0-engine-inputs.json").read_bytes())
            compiled = {row["path"]: row for row in manifest["web_inputs"]}
            for name, identity in fixtures["sources"].items():
                record = compiled["packages/v5-web/assets/_assets/" + name]
                self.assertEqual(identity, {"sha256": record["sha256"], "bytes": record["bytes"]})
            for row in rows:
                with self.subTest(theme=row["id"], mode=row["mode"], entry=row.get("entry"), kind=row["kind"]):
                    self.assertTrue(safe_appearance_value("opencode-theme-id", row["id"]))
                    self.assertTrue(safe_appearance_value("opencode-theme-css-" + row["mode"], row["css"]))
            ink = {row["mode"]: row["css"] for row in rows if row["kind"] == "kit"}
            self.assertEqual(hashlib.sha256(ink["light"].encode()).hexdigest(),
                             "749b27e7bcd099dcb95a00c870c2f34d2d1c5bba01609d036dbb5cad25776d11")
            self.assertEqual(hashlib.sha256(ink["dark"].encode()).hexdigest(),
                             "f234aa6262f857a386ccbebc423acea8efb818c467fedbaefdbd0c8ecc40d8c6")
            page, frame, snapshot = self.browser()
            added = ["opencode-color-scheme", "opencode-theme-css-dark", "opencode-theme-css-light", "opencode-theme-id"]
            for key in added:
                snapshot["state"][key] = None
            snapshot["state"]["gambiarra.lite_mode"] = "0"
            before = profile_fingerprint(self.profile)
            sync = NoopPreferenceSync(self.profile, before, clock=lambda: 0)
            sync.capture_browser(page)
            snapshot["state"].update({"opencode-theme-id": "larpcode-ink", "opencode-color-scheme": "dark",
                "opencode-theme-css-dark": ink["dark"], "opencode-theme-css-light": ink["light"]})
            self.assertTrue(sync.seal_browser())
            self.assertEqual(sync.defaults_added, added)
            self.assertEqual(sync.browser_diagnostic["unsupported_keys"], [])
            mirror = {key: value for key, value in snapshot["state"].items() if value is not None}
            self.assertTrue(sync.accepts_initial_mirror(json.dumps({"state": mirror}).encode(), frame))
            self.assertEqual(sync.browser_current["state"]["gambiarra.lite_mode"], "0")
            self.assertEqual(profile_fingerprint(self.profile), before)
            self.assertFalse(sync.file.exists())
            print(json.dumps({"public_theme_source_files": len(fixtures["sources"]), "generated_cache_checks": len(rows),
                "public_caches": 72, "entry_kit_caches": 4, "controlled_compound_caches": 2,
                "all_generated_caches_accepted": True, "real_kit_mount_seal_and_mirror": True,
                "product_started": False, "browser_started": False, "personal_profile_read": False}), flush=True)

        def test_theme_color_grammar_blocks_active_unknown_and_quoted_css_and_reports_only_fixed_keys(self):
            for css in ('--x:url(https://private.invalid);', '--x:expression(alert(1));', '--x:paint(secret);',
                        '--x:attr(data-secret);', '--x:image-set(url(x));', '--x:"unknown";', "--x:'unknown';",
                        '--x:#fff;@import "x";', '--x:#fff;}body{color:red}', '--x:var(--x, url(x));',
                        '--x:color-mix(in oklab, #fff 5%, expression(1));', '--x:color-mix(in unknown, #fff, #000);',
                        '--x:color-mix(in oklab, #fff 101%, #000);', '--x:color-mix(in oklab, #fff, #000;',
                        r'--x:u\72l(x);', '--x:rgb(1,2,3)!important;', '--x:' + 'var(--x,' * 10 + '#fff' + ')' * 10 + ';'):
                with self.subTest(css=css):
                    self.assertFalse(safe_appearance_value("opencode-theme-css-dark", css))
            page, _, snapshot = self.browser()
            snapshot["state"]["opencode-theme-css-dark"] = None
            sync = NoopPreferenceSync(self.profile, profile_fingerprint(self.profile))
            sync.capture_browser(page)
            snapshot["state"]["opencode-theme-css-dark"] = '--surface-base:url(https://private.invalid);'
            self.assertFalse(sync.browser_unchanged())
            self.assertEqual(sync.browser_diagnostic["unsupported_keys"], ["opencode-theme-css-dark"])
            self.assertNotIn("private.invalid", json.dumps(sync.browser_diagnostic))
            self.assertFalse(safe_appearance_value("opencode-theme-id", "larpcode-unknown"))

        def test_initial_mirror_is_suppressed_separately_with_unchanged_browser_and_absent_api_file(self):
            before = profile_fingerprint(self.profile)
            sync = NoopPreferenceSync(self.profile, before)
            page, frame, snapshot = self.browser()
            sync.capture_browser(page)
            mirror = {key: value for key, value in snapshot["state"].items() if value is not None}
            report = {"external_requests": [], "blocked_mutations": [], "noop_preference_sync_suppressed": 0}
            guard = installed_guard(snapshot["origin"], report, sync)
            for _ in range(3):
                route = mock.Mock()
                route.request.url = snapshot["origin"] + "/_larpcode/ui-state"
                route.request.method, route.request.frame = "POST", frame
                route.request.headers = {"content-type": "application/json"}
                route.request.post_data_buffer = json.dumps({"state": mirror}).encode()
                guard(route)
                route.fulfill.assert_called_once()
                route.continue_.assert_not_called()
                route.abort.assert_not_called()
            self.assertEqual(report["migration_suppressed"], 3)
            self.assertEqual(report["noop_preference_sync_suppressed"], 0)
            self.assertFalse(report["blocked_mutations"])
            self.assertFalse(sync.file.exists())
            self.assertEqual(profile_fingerprint(self.profile), before)
            self.assertTrue(sync.browser_unchanged())
            self.assertNotIn("pt-BR", json.dumps(report))
            self.assertNotIn("opencode-theme-id", json.dumps(report))

        def test_initial_mirror_refuses_payload_file_frame_browser_and_sensitive_value_changes(self):
            for mode in ("different_value", "partial", "unknown_key", "delete", "coerced", "duplicate", "oversized",
                         "api_file_exists", "foreign_frame", "new_main_frame", "new_document", "changed_browser",
                         "sensitive_snapshot", "wrong_origin", "wrong_mime", "query"):
                with self.subTest(mode=mode):
                    page, frame, snapshot = self.browser()
                    if mode == "sensitive_snapshot":
                        snapshot["state"]["opencode-theme-id"] = "secret-private-token"
                    if mode == "api_file_exists":
                        self.write("data/opencode/ui-state.json", b'{}')
                    sync = NoopPreferenceSync(self.profile, profile_fingerprint(self.profile))
                    sync.capture_browser(page)
                    mirror = {key: value for key, value in snapshot["state"].items() if value is not None}
                    if mode == "different_value": mirror["opencode-theme-id"] = "other-theme"
                    if mode == "partial": mirror.pop("opencode-theme-id")
                    if mode == "unknown_key": mirror["unexpected"] = "dark"
                    if mode == "delete": mirror["opencode-theme-id"] = None
                    if mode == "coerced": mirror["opencode-theme-id"] = True
                    route = mock.Mock()
                    route.request.url = snapshot["origin"] + "/_larpcode/ui-state"
                    route.request.method, route.request.frame = "POST", frame
                    route.request.headers = {"content-type": "application/json"}
                    route.request.post_data_buffer = json.dumps({"state": mirror}).encode()
                    if mode == "duplicate": route.request.post_data_buffer = b'{"state":{},"state":{}}'
                    if mode == "oversized": route.request.post_data_buffer = b" " * (MAX_APPEARANCE_BYTES + 1)
                    if mode == "foreign_frame": route.request.frame = mock.Mock()
                    if mode == "new_main_frame": page.main_frame = mock.Mock()
                    if mode == "new_document": snapshot["generation"] += 1
                    if mode == "changed_browser": snapshot["state"]["opencode-theme-id"] = "changed-theme"
                    if mode == "wrong_origin": route.request.url = "http://127.0.0.1:12346/_larpcode/ui-state"
                    if mode == "wrong_mime": route.request.headers = {"content-type": "text/plain"}
                    if mode == "query": route.request.url += "?extra=1"
                    report = {"external_requests": [], "blocked_mutations": []}
                    installed_guard("http://127.0.0.1:12345", report, sync)(route)
                    route.abort.assert_called_once()
                    route.fulfill.assert_not_called()
                    route.continue_.assert_not_called()
                    self.assertEqual(report.get("migration_suppressed", 0), 0)
                    if mode == "changed_browser":
                        snapshot["state"]["opencode-theme-id"] = "oc-2"
                        self.assertFalse(sync.browser_unchanged())  # Observed drift cannot be cleared by restoration.
                    sync.file.unlink(missing_ok=True)

        def test_mount_adds_only_absent_safe_defaults_then_seals_without_replacing_existing_off(self):
            before = profile_fingerprint(self.profile)
            page, frame, snapshot = self.browser()
            snapshot["state"]["gambiarra.lite_mode"] = "0"
            ticks, pauses = [0.0], []
            sync = NoopPreferenceSync(self.profile, before, clock=lambda: ticks[0])
            sync.capture_browser(page)
            original = json.loads(json.dumps(sync.browser_before))

            def initialize(milliseconds):
                ticks[0] += milliseconds / 1000
                pauses.append(milliseconds)
                snapshot["state"].update(locale="pt-BR", theme="dark")

            page.wait_for_timeout.side_effect = initialize
            self.assertTrue(sync.wait_for_initial_defaults())
            self.assertTrue(sync.seal_browser())
            self.assertFalse(sync.seal_browser())  # There is no second baseline.
            self.assertEqual(sync.browser_before, original)
            self.assertEqual(sync.browser_current["state"]["gambiarra.lite_mode"], "0")
            self.assertEqual(sync.defaults_added, ["locale", "theme"])
            self.assertEqual(sync.browser_changes, [{"key": "locale", "change": "added", "before_seal": True},
                                                    {"key": "theme", "change": "added", "before_seal": True}])
            self.assertTrue(pauses and ticks[0] < 15)
            ticks[0] = 20  # The initialization timeout does not expire a valid seal.
            mirror = {key: value for key, value in snapshot["state"].items() if value is not None}
            self.assertTrue(sync.accepts_initial_mirror(json.dumps({"state": mirror}).encode(), frame))
            self.assertEqual(profile_fingerprint(self.profile), before)
            self.assertFalse(sync.file.exists())
            public = json.dumps({"changes": sync.browser_changes, "defaults_added": sync.defaults_added})
            self.assertNotIn("pt-BR", public)
            self.assertNotIn("dark", public)

        def test_mount_and_sealed_defaults_refuse_off_mutation_deletion_unsafe_addition_and_late_changes(self):
            for mode in ("off_modified", "off_deleted", "unsafe_added", "added_then_modified",
                         "late_added", "sealed_modified", "sealed_deleted", "mount_timeout"):
                with self.subTest(mode=mode):
                    page, _, snapshot = self.browser()
                    snapshot["state"]["gambiarra.lite_mode"] = "0"
                    ticks = [0.0]
                    sync = NoopPreferenceSync(self.profile, profile_fingerprint(self.profile), clock=lambda: ticks[0])
                    sync.capture_browser(page)
                    if mode in {"added_then_modified", "sealed_modified", "sealed_deleted"}:
                        snapshot["state"]["locale"] = "pt-BR"
                        self.assertTrue(sync.browser_unchanged())
                    if mode in {"late_added", "sealed_modified", "sealed_deleted"}:
                        self.assertTrue(sync.seal_browser())
                    valid = json.loads(json.dumps(snapshot))
                    if mode == "off_modified": snapshot["state"]["gambiarra.lite_mode"] = "1"
                    if mode == "off_deleted": snapshot["state"]["gambiarra.lite_mode"] = None
                    if mode == "unsafe_added": snapshot["state"]["locale"] = "secret-private-token"
                    if mode in {"added_then_modified", "sealed_modified"}: snapshot["state"]["locale"] = "en"
                    if mode == "sealed_deleted": snapshot["state"]["locale"] = None
                    if mode == "late_added": snapshot["state"]["theme"] = "dark"
                    if mode == "mount_timeout": ticks[0] = 16
                    self.assertFalse(sync.browser_unchanged())
                    snapshot.clear()
                    snapshot.update(valid)
                    ticks[0] = 0
                    self.assertFalse(sync.browser_unchanged())  # Observed drift stays failed after restoration.
                    self.assertFalse(sync.seal_browser())
                    self.assertNotIn("secret-private-token", json.dumps(sync.browser_diagnostic))

        def test_profile_link_is_refused_before_reading_target(self):
            target = self.profile / "outside-owned-file"
            target.write_bytes(b"synthetic-private")
            linked = self.profile / "data/opencode/ui-state.json"
            os.link(target, linked)
            with self.assertRaises(AssertionError): profile_fingerprint(self.profile)

        def test_context_guard_installed_before_ui_wait_and_handlers_do_not_copy_errors(self):
            page, context = mock.Mock(), mock.Mock()
            context.pages = [page]
            report = {"page_errors": [], "console_errors": [], "http_error_responses": []}
            install_early_context_guard(context, page, "http://127.0.0.1:12345", report, mock.Mock())
            context.route.assert_called_once()
            page.wait_for_function.assert_not_called()
            handlers = {call.args[0]: call.args[1] for call in page.on.call_args_list}
            handlers["pageerror"](Exception("synthetic-private-value"))
            handlers["console"](SimpleNamespace(type="error", text="synthetic-private-value"))
            self.assertNotIn("synthetic-private-value", json.dumps(report))

        def test_root_exit_with_live_descendant_does_not_confirm_job_cleanup(self):
            owner = mock.Mock(pid=1, process=2, thread=None, job=3)
            owner.exit_code.return_value = 0
            owner.pids.return_value = {42}
            owner.api.kernel.WaitForSingleObject.return_value = 0
            clock = [0.0]
            result = close_owned_host(owner, timeout=0.1, clock=lambda: clock[0], pause=lambda delay: clock.__setitem__(0, clock[0] + delay))
            self.assertTrue(result["root_stopped"])
            self.assertFalse(result["tree_termination_confirmed"])
            owner.api.kernel.TerminateJobObject.assert_called_once_with(3, 1)

        def test_empty_job_waits_for_root_signal_before_exit_query_and_checks_windows_status(self):
            for status in (0, 0x102, 0xffffffff, 0x80):
                with self.subTest(status=status):
                    owner = mock.Mock(pid=1, process=2, thread=None, job=3)
                    ticks, members, events = [0.0], {42}, []
                    owner.pids.side_effect = lambda: set(members)
                    owner.exit_code.side_effect = lambda: events.append("exit_query") or (1 if "signaled" in events else None)
                    owner.api.windows.return_value = []

                    def terminate(*_):
                        events.append("terminate_job")
                        members.clear()
                        return True

                    def wait(handle, milliseconds):
                        self.assertEqual(handle, 2)
                        self.assertGreaterEqual(milliseconds, 0)
                        if "terminate_job" not in events:
                            ticks[0] += 3
                            return 0x102
                        self.assertLessEqual(milliseconds, 2000)
                        events.append("post_terminate_wait")
                        if status == 0:
                            ticks[0] += 0.2
                            events.append("signaled")
                        return status

                    owner.api.kernel.TerminateJobObject.side_effect = terminate
                    owner.api.kernel.WaitForSingleObject.side_effect = wait
                    if status in (0xffffffff, 0x80):
                        with self.assertRaises(AssertionError): close_owned_host(owner, clock=lambda: ticks[0])
                    else:
                        result = close_owned_host(owner, clock=lambda: ticks[0])
                        self.assertTrue(result["tree_termination_confirmed"] and result["forced_owned_job"])
                        self.assertEqual(result["root_stopped"], status == 0)
                        self.assertEqual(result["root_exit_code"], 1 if status == 0 else None)
                        if status == 0:
                            self.assertLess(events.index("signaled"), len(events) - 1)
                            self.assertEqual(events[-1], "exit_query")
                    self.assertEqual(owner.exit_code.call_count, 2 if status == 0 else 1)
                    self.assertEqual([call.args[0] for call in owner.api.kernel.CloseHandle.call_args_list], [2, 3])

        def test_handle_close_failure_still_releases_owned_job(self):
            owner = mock.Mock(pid=1, process=2, thread=4, job=3)
            owner.exit_code.return_value = 0
            owner.pids.return_value = set()
            owner.api.kernel.WaitForSingleObject.return_value = 0
            owner.api.check.side_effect = [RuntimeError("synthetic"), None, None]
            with self.assertRaises(AssertionError): close_owned_host(owner)
            self.assertEqual([call.args[0] for call in owner.api.kernel.CloseHandle.call_args_list], [4, 2, 3])

    prior = runner.self_test()
    guards = qa.self_test()
    result = unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(Preservation))
    return int(bool(prior) or bool(guards) or not result.wasSuccessful())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--execute", action="store_true")
    parser.add_argument("--host-sha256")
    parser.add_argument("--engine-sha256")
    parser.add_argument("--compiled-inputs", type=Path)
    parser.add_argument("--compiled-inputs-sha256")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    for name in ("execute", "host_sha256", "engine_sha256", "compiled_inputs", "compiled_inputs_sha256", "output"):
        if not getattr(args, name):
            parser.error("--" + name.replace("_", "-") + " is required for runtime")
    return run(args)


if __name__ == "__main__":
    raise SystemExit(main())
