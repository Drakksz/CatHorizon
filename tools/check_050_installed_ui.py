#!/usr/bin/env python3
"""Guarded UI QA of a coordinator-started CatHorizon 0.5.0 WebView2.

This script never launches/stops the application, installs it, changes its
preferences, submits a prompt or rotates a connection. Execution requires the
coordinator's explicit --execute, process IDs and exact artifact hashes.
Screenshots and full reports are private, exclusively created under Temp/opencode.
Use --self-test to check the harness guards without a browser or personal profile.
The normal frontend's exact local STT warmup POST is permitted and recorded;
no audio is submitted and speech recognition is not validated.
Automatic worktree refresh is also permitted and recorded. It may update local
worktree database metadata; configuration and session preservation remain required.

Stable/latest is not claimed by this tool alone. Coordinator evidence must also
show 100% install/reinstall with profile preservation, real egress health plus a
different IP before/after, and a non-empty real free-provider response.
"""
from __future__ import annotations

import argparse
from collections import Counter
from contextlib import ExitStack
import ctypes
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path, PurePosixPath
import re
import sqlite3
import stat
import sys
import unittest
from unittest import mock
import urllib.parse


ROOT = Path(__file__).resolve().parents[1]
PREFIX = "packages/v5-web/assets/"
REQUIRED_ASSETS = {
    "index.html", "_assets/index-DwT3m3xH.js", "_assets/logo-_3Tz97HL.js",
    "_assets/menu-B1McHSKr.js", "_assets/cathorizon-studio.js", "_assets/cathorizon-studio.css",
    "_assets/cathorizon-usage.js", "_assets/cathorizon-usage.css",
    "_assets/cathorizon-access.js", "_assets/cathorizon-access.css",
    "_assets/cathorizon-jb-library.js", "_assets/cathorizon-jb-library.css",
    "_assets/cathorizon-onboarding.js", "_assets/cathorizon-onboarding.css",
    "_assets/cathorizon-composer-actions.js", "cathorizon-local-actions.js",
}
STABLE_CRITERIA = {
    "compiled_ui": "exact 0.5.0 engine/compiled-input hashes; inline tokens, menus, pets and access",
    "installation": "coordinator-owned install and reinstall 100% with configuration/session preservation",
    "network": "real egress health verified and IP before/after differs; same_ip/unverified is not success",
    "inference": "real free-provider response through product path is non-empty; fixtures/HTTP 200 are insufficient",
}
CONFIG_FILES = (
    "integrations.json", "data/opencode/larpcode-settings.json",
    "data/opencode/larpcode-abliterated.json", "data/opencode/cathorizon-studio.json",
    "data/opencode/gambiarra-prompt-enhancer.json", "data/opencode/custom-provider-keys.json",
    "data/opencode/auth.json", "config/opencode/opencode.json", "config/opencode/opencode.jsonc",
)


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def digest(path):
    with Path(path).open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def regular(path):
    path = Path(path).absolute()
    for item in (path, *path.parents):
        metadata = item.lstat()
        require(not stat.S_ISLNK(metadata.st_mode)
                and not getattr(metadata, "st_file_attributes", 0) & 0x400,
                "Links/junctions are not accepted")
    require(path.is_file(), "Expected a regular file")
    return path


def loopback_url(value, *, origin_only=False):
    uri = urllib.parse.urlsplit(value)
    require(uri.scheme == "http" and uri.hostname == "127.0.0.1" and uri.port
            and not uri.username and not uri.password and not uri.query and not uri.fragment,
            "An explicit HTTP 127.0.0.1 port without credentials is required")
    require(uri.path in ("", "/"), "Only the loopback origin is accepted")
    return f"http://127.0.0.1:{uri.port}" if origin_only else uri.port


def token_total(value):
    if not isinstance(value, dict) or not isinstance(value.get("cache"), dict):
        return None
    values = [value.get(name) for name in ("input", "output", "reasoning")]
    values.extend(value["cache"].get(name) for name in ("read", "write"))
    if any(type(number) not in (int, float) or not math.isfinite(number) or number < 0 for number in values):
        return None
    return round(sum(values))


def expected_assets(document, engine_hash, engine_bytes, version):
    import verify_release
    _, rows = verify_release.compiled_records(document, version)
    require(document["engine"]["sha256"].lower() == engine_hash.lower()
            and document["engine"]["bytes"] == engine_bytes,
            "Compiled inputs are not bound to the supplied engine")
    assets = {row["path"][len(PREFIX):]: row for row in rows}
    require(REQUIRED_ASSETS <= assets.keys(), "Compiled inputs omit a required 0.5.0 UI asset")
    return assets


def private_output(path):
    raw_path = Path(path)
    require(".." not in raw_path.parts, "Output path cannot contain parent traversal")
    base = (Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData/Local")) / "Temp/opencode").absolute()
    path = raw_path.absolute()
    require(path.is_relative_to(base) and path != base and not path.exists(),
            "Output must be a new private directory below LOCALAPPDATA/Temp/opencode")
    current = path.parent
    while not current.exists():
        current = current.parent
    for item in (current, *current.parents):
        require(not item.is_symlink() and not getattr(item.lstat(), "st_file_attributes", 0) & 0x400,
                "Output ancestors cannot be links/junctions")
    return path


def profile_fingerprint(profile):
    """Hash owned configuration and logical session tables; never copy their bodies."""
    profile = Path(profile).absolute()
    for item in (profile, *profile.parents):
        metadata = item.lstat()
        require(not stat.S_ISLNK(metadata.st_mode)
                and not getattr(metadata, "st_file_attributes", 0) & 0x400,
                "Profile root cannot contain links/junctions")
    require(profile.is_dir(), "Profile root must exist; this harness does not create it")
    names = set(CONFIG_FILES)
    for directory in ("data/opencode/jb", "config/opencode"):
        folder = profile / directory
        if folder.exists():
            for entry in folder.rglob("*"):
                require(not entry.is_symlink() and not getattr(entry.lstat(), "st_file_attributes", 0) & 0x400,
                        "Profile links/junctions are refused")
                if entry.is_file() and entry.suffix.lower() in {".json", ".jsonc", ".md"}:
                    names.add(entry.relative_to(profile).as_posix())
    require(len(names) <= 4096, "Configuration inventory exceeds the bounded QA scope")
    files = {}
    for name in sorted(names):
        target = profile / name
        if target.exists():
            regular(target)
            require(target.stat().st_size <= 16 * 1024 * 1024, "Configuration file exceeds QA read limit")
            files[name] = digest(target)
        else:
            files[name] = None
    databases = {}
    for path in sorted((profile / "data/opencode").glob("*.db")):
        regular(path)
        with sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=2) as database:
            database.execute("PRAGMA query_only=ON")
            database.execute("BEGIN")
            tables = {row[0] for row in database.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            result = {}
            for name in ("session_v2", "session_message", "session"):
                if name not in tables:
                    continue
                checksum, count = hashlib.sha256(), 0
                for row in database.execute(f'SELECT * FROM "{name}" ORDER BY id'):
                    encoded = json.dumps(row, ensure_ascii=True, default=lambda value: value.hex()).encode("ascii")
                    checksum.update(len(encoded).to_bytes(8, "big")); checksum.update(encoded)
                    count += 1
                result[name] = {"rows": count, "sha256": checksum.hexdigest()}
            databases[path.name] = result
    return {"configuration": files, "logical_sessions": databases}


def process_table():
    """Read process ownership without command lines, credentials or terminating anything."""
    from ctypes import wintypes as w
    class Entry(ctypes.Structure):
        _fields_ = [("size", w.DWORD), ("usage", w.DWORD), ("pid", w.DWORD),
                    ("heap", ctypes.c_size_t), ("module", w.DWORD), ("threads", w.DWORD),
                    ("parent", w.DWORD), ("priority", w.LONG), ("flags", w.DWORD), ("exe", w.WCHAR * 260)]
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateToolhelp32Snapshot.argtypes = [w.DWORD, w.DWORD]
    kernel.CreateToolhelp32Snapshot.restype = w.HANDLE
    kernel.CloseHandle.argtypes = [w.HANDLE]
    kernel.Process32FirstW.argtypes = [w.HANDLE, ctypes.POINTER(Entry)]
    kernel.Process32NextW.argtypes = [w.HANDLE, ctypes.POINTER(Entry)]
    snapshot = kernel.CreateToolhelp32Snapshot(2, 0)
    require(snapshot not in (None, ctypes.c_void_p(-1).value), "Process snapshot unavailable")
    try:
        item = Entry(); item.size = ctypes.sizeof(item)
        rows, found = {}, kernel.Process32FirstW(snapshot, ctypes.byref(item))
        while found:
            rows[int(item.pid)] = {"parent": int(item.parent), "name": item.exe}
            found = kernel.Process32NextW(snapshot, ctypes.byref(item))
        return rows
    finally:
        kernel.CloseHandle(snapshot)


def process_image(pid):
    from ctypes import wintypes as w
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.OpenProcess.argtypes = [w.DWORD, w.BOOL, w.DWORD]; kernel.OpenProcess.restype = w.HANDLE
    kernel.QueryFullProcessImageNameW.argtypes = [w.HANDLE, w.DWORD, w.LPWSTR, ctypes.POINTER(w.DWORD)]
    kernel.CloseHandle.argtypes = [w.HANDLE]
    handle = kernel.OpenProcess(0x1000, False, pid)
    require(bool(handle), "Supplied process is not readable/alive")
    try:
        buffer, length = ctypes.create_unicode_buffer(32768), w.DWORD(32768)
        require(kernel.QueryFullProcessImageNameW(handle, 0, buffer, ctypes.byref(length)), "Process image unavailable")
        return Path(buffer.value).absolute()
    finally:
        kernel.CloseHandle(handle)


def descendant(pid, root, rows):
    seen = set()
    while pid and pid not in seen:
        if pid == root:
            return True
        seen.add(pid); pid = rows.get(pid, {}).get("parent", 0)
    return False


def json_get(page, path):
    require(path.startswith("/") and not path.startswith("//"), "Only same-origin API reads are accepted")
    return page.evaluate("""async path => {
      const response = await fetch(path, {cache:'no-store', credentials:'same-origin'});
      if (!response.ok) throw new Error('Read failed: HTTP ' + response.status);
      return response.json();
    }""", path)


def shot(page, output, report, name):
    path = output / name
    require(not path.exists(), "A screenshot may not replace old evidence")
    page.screenshot(path=str(path), timeout=15000)
    report["screenshots"].append({"name": name, "sha256": digest(path), "bytes": path.stat().st_size})


def verify_http_assets(context, origin, expected, paths, report):
    observed = report.setdefault("verified_assets", {})
    for name in sorted(paths - observed.keys()):
        require(name in expected, "Loaded UI asset absent from compiled inputs: " + name)
        row = expected[name]
        response = context.request.get(origin + "/" + urllib.parse.quote(name, safe="/"),
                                       timeout=15000, max_redirects=0)
        try:
            require(response.status == 200, "Compiled asset HTTP failure: " + name)
            length = response.headers.get("content-length")
            if length is not None:
                require(int(length) <= 16 * 1024 * 1024, "Asset HTTP body exceeds QA limit")
            body = response.body()
            matches = len(body) == row["bytes"] and hashlib.sha256(body).hexdigest() == row["sha256"].lower()
            require(matches, "Served asset bytes differ from compiled inputs: " + name)
            observed[name] = {"sha256": row["sha256"], "bytes": len(body)}
        finally:
            response.dispose()


def exercise(page, context, origin, expected, output, report, args):
    from playwright.sync_api import expect
    def check(name, value, evidence=None):
        report["checks"].append({"check": name, "passed": bool(value), "evidence": evidence})
        require(value, name)

    check("native_bridge" if args.installed else "compiled_web_frontend",
          bool(page.evaluate("() => !!window.__GAMBIARRA_RUST__")) if args.installed else page.locator("#root").count() == 1)
    info = json_get(page, "/api/info")
    check("exact_version_and_engine_pid", info.get("version", "").split("+")[0] == args.version
          and info.get("pid") == args.engine_pid)
    verify_http_assets(context, origin, expected, set(REQUIRED_ASSETS), report)
    before = {"jb": json_get(page, "/_larpcode/abliterated"),
              "access": json_get(page, "/api/permission/access"),
              "studio": json_get(page, "/_larpcode/studio/state")}
    editor = page.locator('[data-component="composer-editor"][contenteditable="true"]:visible').first
    if editor.count():
        require(not editor.inner_text().strip(), "Existing composer draft is not empty; no interaction performed")
    else:
        page.get_by_role("button", name=re.compile(r"^(Nova sessão|New session)$")).first.click()
    expect(editor).to_be_visible()
    check("empty_draft_only", not editor.inner_text().strip())
    usage = page.locator('[data-slot="composer-usage"]:visible').first
    access = page.locator('[data-slot="composer-access"]:visible').first
    enhancer = page.locator('[data-slot="gambiarra-prompt-enhancer-toggle"]:visible').first
    for control in (usage, access, enhancer):
        expect(control).to_be_visible()
    check("inline_counter_bound_before_modal", usage.get_attribute("data-cathorizon-usage-bound") == "true")
    expect(usage).to_have_attribute("title", re.compile(r"^Uso (da sessão|do perfil hoje): [\d.]+ tokens"))
    editor.click()
    with page.expect_response(lambda response: urllib.parse.urlsplit(response.url).path == "/_larpcode/usage/analytics"):
        page.evaluate("() => window.__CATHORIZON_USAGE__.refresh()")
    check("inline_refresh_keeps_focus_and_modal_closed", editor.evaluate("node => node === document.activeElement")
          and page.locator(".ch-usage-dialog[open]").count() == 0)
    shot(page, output, report, "composer-tokens-pets.png")

    studio = before["studio"].get("state", before["studio"])
    mascot = studio.get("mascot", {})
    kinds = [mascot.get("primary") or "cat"] if mascot.get("enabled") else []
    if kinds and mascot.get("duo"):
        kinds.append(mascot.get("secondary") or ("dog" if kinds[0] == "cat" else "cat"))
    require(not args.require_pets or set(args.require_pets) <= set(kinds),
            "Requested pets are disabled in the saved state; QA will not enable them")
    canvases = page.locator('.ch-pr-mascot-dock [data-cathorizon-pet]:visible')
    if kinds:
        expect(canvases).to_have_count(len(kinds))
        painted = canvases.evaluate_all("""nodes => nodes.map(node => ({
          kind:node.dataset.cathorizonPet, width:node.width, height:node.height,
          painted:node.getContext('2d').getImageData(0,0,node.width,node.height).data.some((v,i)=>i%4===3&&v>0)
        }))""")
        check("saved_pets_visible_and_painted", sorted(row["kind"] for row in painted) == sorted(kinds)
              and all(row["painted"] and row["width"] and row["height"] for row in painted), painted)
    else:
        expect(canvases).to_have_count(0)
        check("pets_off_preserved", True)

    usage.click()
    panel = page.locator("dialog.ch-usage-dialog")
    expect(panel).to_be_visible()
    expect(panel.locator(".ch-usage-analytics")).to_be_visible()
    expect(panel.locator(".ch-usage-analytics")).to_contain_text("84 dias")
    shot(page, output, report, "usage-analytics.png")
    panel.get_by_role("button", name="Fechar", exact=True).click()
    expect(usage).to_be_focused()
    check("usage_restores_focus", True)

    caret = page.locator('button[aria-label^="Selecionar perfil Auto JB ("]:visible').first
    menu = page.locator('.gb-rich-menu[role="menu"]')
    for attempt in range(3):
        caret.click(); expect(menu).to_be_visible()
        expect(menu.get_by_role("menuitem", name="Perfis JB", exact=True)).to_be_visible()
        if attempt == 2:
            shot(page, output, report, "autojb-menu.png")
        page.keyboard.press("Escape"); expect(menu).to_be_hidden()
    check("autojb_three_cycles_and_embedded_library", True)
    access.click()
    access_panel = page.locator("dialog.cathorizon-access")
    expect(access_panel.locator("#cathorizon-access-status")).to_contain_text("Atual:")
    for name in ("Acesso total", "Parcial", "Perguntar sempre", "Bloqueado"):
        expect(access_panel.get_by_text(name, exact=True)).to_be_visible()
    check("access_requires_confirmation", access_panel.get_by_role("button", name="Salvar acesso", exact=True).is_disabled())
    shot(page, output, report, "access-read-only.png")
    access_panel.get_by_role("button", name="Fechar", exact=True).click()
    after = {"jb": json_get(page, "/_larpcode/abliterated"),
             "access": json_get(page, "/api/permission/access"),
             "studio": json_get(page, "/_larpcode/studio/state")}
    check("autojb_access_and_studio_choices_unchanged", after == before)
    check("no_error_boundary", page.get_by_role("textbox", name="Detalhes do erro", exact=True).count() == 0)


def is_read_only_rpc(method, path):
    # GoalPlugin.get only decodes ctx.storage.get; no command or model is invoked.
    return method == "POST" and path == "/api/rpc/opencode.goal/get"


def is_local_warmup(method, path):
    return method == "POST" and path == "/_larpcode/stt/warmup"


def record_local_warmup(method, path, report):
    if is_local_warmup(method, path):
        report.setdefault("local_warmup_requests", []).append({
            "method": method, "path": path, "operation": "local_whisper_warmup",
            "audio_submitted": False, "transcription_validated": False,
        })


def is_local_worktree_refresh(method, path):
    return method == "POST" and path == "/api/worktree/refresh"


def record_local_worktree_refresh(method, path, report):
    if is_local_worktree_refresh(method, path):
        report.setdefault("local_worktree_refresh_requests", []).append({
            "method": method, "path": path, "operation": "local_worktree_metadata_refresh",
            "database_metadata_may_change": True, "filesystem_create_remove_requested": False,
        })


def record_http_error(response, origin, report):
    if response.status < 400:
        return
    uri = urllib.parse.urlsplit(response.url)
    row = {"method": response.request.method, "path": uri.path, "status": response.status}
    if f"{uri.scheme}://{uri.netloc}" == origin:
        try:
            text = response.text()
            try:
                payload = json.loads(text)
                message = payload.get("error", payload.get("message", text)) if isinstance(payload, dict) else text
                if isinstance(message, dict):
                    message = message.get("message", message)
                text = message if isinstance(message, str) else json.dumps(message, ensure_ascii=False)
            except ValueError:
                pass
            row["message"] = text[:700]
        except Exception as error:
            row["message_unavailable"] = type(error).__name__
    report.setdefault("http_error_responses", []).append(row)


def record_console_error(message, origin, report):
    if message.type != "error":
        return
    text = message.text[:700]
    report["console_errors"].append(text)
    uri = urllib.parse.urlsplit(message.location.get("url", ""))
    report.setdefault("console_error_details", []).append({
        "text": text, "path": uri.path if f"{uri.scheme}://{uri.netloc}" == origin else None,
    })


def install_read_only_routes(page, origin, report):
    resources = set()
    def guard(route):
        request = route.request
        uri = urllib.parse.urlsplit(request.url)
        if f"{uri.scheme}://{uri.netloc}" != origin:
            report["external_requests"].append(uri.hostname)
            return route.abort("blockedbyclient")
        if request.method not in {"GET", "HEAD", "OPTIONS"} and not (
                is_read_only_rpc(request.method, uri.path) or is_local_warmup(request.method, uri.path)
                or is_local_worktree_refresh(request.method, uri.path)):
            report["blocked_mutations"].append({"method": request.method, "path": uri.path})
            return route.abort("blockedbyclient")
        if uri.path.endswith((".js", ".css")):
            resources.add(urllib.parse.unquote(uri.path).lstrip("/"))
        record_local_warmup(request.method, uri.path, report)
        record_local_worktree_refresh(request.method, uri.path, report)
        return route.continue_()
    page.route("**/*", guard)
    page.route_web_socket("**/*", lambda socket: socket.close(code=1008, reason="guarded UI QA"))
    return resources, guard


def run_attached(args, context, page, origin, expected, output, report, route_state=None):
    report.update(page_errors=[], console_errors=[], console_error_details=[], http_error_responses=[],
                  external_requests=[], blocked_mutations=[], local_warmup_requests=[],
                  local_worktree_refresh_requests=[], checks=[], screenshots=[])
    report.setdefault("limits", []).append("Automatic local Whisper warmup is permitted; no audio is submitted and speech recognition is not validated.")
    report["limits"].append("Automatic POST /api/worktree/refresh may update discovered worktree metadata in the local database; no filesystem creation/removal is requested. Configuration and session preservation remain required.")
    report["stable_criteria"] = STABLE_CRITERIA
    initial_url = page.url
    require(urllib.parse.urlsplit(initial_url).path in ("/", "/new-session"),
            "Coordinator must leave Home or an empty draft open; existing sessions are not navigated")
    page.on("pageerror", lambda error: report["page_errors"].append(str(error)[:600]))
    page.on("console", lambda message: record_console_error(message, origin, report))
    page.on("response", lambda response: record_http_error(response, origin, report))
    resources, guard = route_state or install_read_only_routes(page, origin, report)
    before = profile_fingerprint(args.profile_root)
    try:
        exercise(page, context, origin, expected, output, report, args)
        loaded = page.evaluate("() => performance.getEntriesByType('resource').map(row=>row.name)")
        for url in loaded:
            uri = urllib.parse.urlsplit(url)
            if f"{uri.scheme}://{uri.netloc}" == origin and uri.path.endswith((".js", ".css")):
                resources.add(urllib.parse.unquote(uri.path).lstrip("/"))
        verify_http_assets(context, origin, expected, resources, report)
        require(not report["page_errors"] and not report["console_errors"] and not report["external_requests"]
                and not report["blocked_mutations"] and not report["http_error_responses"],
                "Browser error, HTTP error, outbound request or attempted mutation observed")
        report["status"] = "passed_read_only_ui"
    except Exception:
        try:
            shot(page, output, report, "failure-private.png")
        except Exception:
            pass
        raise
    finally:
        try:
            for selector in ("dialog.ch-usage-dialog[open]", "dialog.cathorizon-access[open]"):
                node = page.locator(selector)
                if node.count():
                    node.get_by_role("button", name="Fechar", exact=True).click(timeout=2000)
            if page.url != initial_url:
                page.goto(initial_url, wait_until="domcontentloaded", timeout=15000)
            after = profile_fingerprint(args.profile_root)
            report["configuration_and_sessions_preserved"] = before == after
            require(before == after, "Configuration or logical session data changed; no automatic restore attempted")
        finally:
            page.unroute("**/*", guard)
            # Disconnect only when the Playwright driver exits. Never browser.close,
            # page.close, context.close or termination of coordinator-owned processes.


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--execute", action="store_true")
    parser.add_argument("--cdp")
    parser.add_argument("--host-pid", type=int)
    parser.add_argument("--engine-pid", type=int)
    parser.add_argument("--install-root", type=Path)
    parser.add_argument("--host-sha256")
    parser.add_argument("--engine-sha256")
    parser.add_argument("--compiled-inputs", type=Path)
    parser.add_argument("--compiled-inputs-sha256")
    parser.add_argument("--profile-root", type=Path)
    parser.add_argument("--allow-personal-profile-read-only", action="store_true")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--require-pets", nargs="+", choices=("cat", "dog"))
    parser.add_argument("--version", choices=("0.5.0",), default="0.5.0")
    args = parser.parse_args(argv)
    if args.self_test:
        return self_test()
    require(args.require_pets, "Missing explicit --require-pets cat dog")
    for name in ("execute", "cdp", "host_pid", "engine_pid", "install_root", "host_sha256", "engine_sha256",
                 "compiled_inputs", "compiled_inputs_sha256", "profile_root", "output"):
        require(getattr(args, name), "Missing explicit --" + name.replace("_", "-"))
    require(os.name == "nt", "Installed WebView2 QA requires Windows")
    for name in ("host_sha256", "engine_sha256", "compiled_inputs_sha256"):
        require(re.fullmatch(r"[a-fA-F0-9]{64}", getattr(args, name)), "Invalid explicit SHA-256")
    personal = (Path(os.environ["LOCALAPPDATA"]) / "CatHorizon").absolute()
    require(os.path.normcase(str(args.profile_root.absolute())) == os.path.normcase(str(personal)),
            "Installed UI QA must fingerprint the profile used by this installation")
    require(args.allow_personal_profile_read_only,
            "Installed profile read requires explicit coordinator confirmation --allow-personal-profile-read-only")
    port = loopback_url(args.cdp)
    output = private_output(args.output); output.mkdir(parents=True, exist_ok=False)
    report = {"schema_version": 1, "version": args.version, "status": "failed",
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "private": True,
              "installed_webview2": True, "processes_launched": False, "model_called": False,
              "network_rotation": False, "screenshots": [], "checks": [],
              "required_pets": args.require_pets,
              "stable_criteria": STABLE_CRITERIA,
              "limits": ["Attaches only to coordinator-started processes; does not prove installation/reinstallation.",
                         "HTTP mutation guard applies to this page after attachment, not to backend/background network.",
                         "Configuration and logical session data are compared after app startup; WebView caches may change.",
                         "Saved pets are checked without enabling them. Screenshots require separate visual review."]}
    args.installed = True
    try:
        import smoke_installer_ui as gui
        from playwright.sync_api import sync_playwright
        host = regular(args.install_root / "CatHorizon.exe")
        engine = regular(args.install_root / "engine/opencode-cli.exe")
        manifest = regular(args.compiled_inputs)
        require(digest(manifest) == args.compiled_inputs_sha256.lower(), "Compiled manifest hash differs")
        document = json.loads(manifest.read_bytes())
        expected = expected_assets(document, args.engine_sha256, engine.stat().st_size, args.version)
        require(process_image(args.host_pid) == host and process_image(args.engine_pid) == engine,
                "Supplied PIDs do not run the approved installed images")
        rows = process_table()
        require(descendant(args.engine_pid, args.host_pid, rows), "Engine is not a child of the supplied host")
        api = gui.Windows()
        listeners = api.listeners(port)
        require(listeners and all(row["address"] == "127.0.0.1" and descendant(row["pid"], args.host_pid, rows)
                                  for row in listeners), "CDP listener is not owned by the supplied host tree")
        with ExitStack() as stack:
            locked_host = stack.enter_context(gui.LockedImage(api, host))
            locked_engine = stack.enter_context(gui.LockedImage(api, engine))
            require(locked_host.fingerprint() == args.host_sha256.lower(), "Installed host hash differs")
            require(locked_engine.fingerprint() == args.engine_sha256.lower(), "Installed engine hash differs")
            with sync_playwright() as playwright:
                browser = playwright.chromium.connect_over_cdp(args.cdp, timeout=15000)
                candidates = [(context, page) for context in browser.contexts for page in context.pages
                              if not page.is_closed() and urllib.parse.urlsplit(page.url).hostname == "127.0.0.1"
                              and page.locator("#root").count()]
                require(len(candidates) == 1, "Expected exactly one application WebView target")
                context, page = candidates[0]
                origin = urllib.parse.urlunsplit((*urllib.parse.urlsplit(page.url)[:2], "", "", ""))
                loopback_url(origin)
                page.set_default_timeout(10000)
                run_attached(args, context, page, origin, expected, output, report)
            require(process_image(args.host_pid) == host and process_image(args.engine_pid) == engine,
                    "Coordinator processes no longer match after QA")
        report["identity"] = {"host_sha256": args.host_sha256.lower(), "engine_sha256": args.engine_sha256.lower(),
                              "compiled_inputs_sha256": args.compiled_inputs_sha256.lower()}
    except Exception as error:
        report.update(status="failed", error=type(error).__name__ + ": " + str(error)[:1500])
    with (output / "result.json").open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2); stream.write("\n")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]),
                      "report": str(output / "result.json"), "error": report.get("error")}, ensure_ascii=True))
    return int(report["status"] != "passed_read_only_ui")


def self_test():
    class Guards(unittest.TestCase):
        def test_loopback_scope(self):
            self.assertEqual(loopback_url("http://127.0.0.1:12345"), 12345)
            for value in ("https://example.com", "http://localhost:12345", "http://127.0.0.1:1/path",
                          "http://user:secret@127.0.0.1:12345", "http://127.0.0.1:1?secret=x"):
                with self.assertRaises((AssertionError, ValueError)):
                    loopback_url(value)

        def test_unknown_is_not_zero(self):
            self.assertIsNone(token_total(None))
            self.assertIsNone(token_total({"input": 0}))
            self.assertEqual(token_total({"input": 0, "output": 0, "reasoning": 0,
                                          "cache": {"read": 0, "write": 0}}), 0)
            self.assertEqual(token_total({"input": 1200, "output": 350, "reasoning": 80,
                                          "cache": {"read": 240, "write": 40}}), 1910)

        def test_pid_ownership(self):
            rows = {2: {"parent": 1}, 3: {"parent": 2}, 4: {"parent": 4}}
            self.assertTrue(descendant(3, 1, rows))
            self.assertFalse(descendant(4, 1, rows))
            self.assertFalse(descendant(99, 1, rows))

        def test_manifest_requires_exact_engine(self):
            with self.assertRaises((AssertionError, ValueError)):
                expected_assets({"version": "0.4.0"}, "a" * 64, 1, "0.5.0")

        def test_guard_allows_only_explicit_local_posts(self):
            page = mock.Mock()
            origin = "http://127.0.0.1:12345"
            report = {"blocked_mutations": [], "external_requests": []}
            _, guard = install_read_only_routes(page, origin, report)
            for method, path, allowed in (("POST", "/api/rpc/opencode.goal/get", True),
                                           ("POST", "/_larpcode/stt/warmup", True),
                                           ("POST", "/api/worktree/refresh", True),
                                           ("PUT", "/api/worktree/refresh", False),
                                           ("POST", "/api/worktree/refresh/", False),
                                           ("POST", "/api/worktree/create", False),
                                           ("POST", "/api/worktree/remove", False),
                                           ("POST", "/_larpcode/stt/transcribe", False),
                                           ("POST", "/api/rpc/opencode.goal/clear", False),
                                           ("POST", "/api/rpc/other/get", False),
                                           ("PUT", "/api/rpc/opencode.goal/get", False)):
                route = mock.Mock()
                route.request.url, route.request.method = origin + path, method
                guard(route)
                self.assertEqual(route.continue_.call_count, int(allowed))
                self.assertEqual(route.abort.call_count, int(not allowed))
            self.assertEqual(len(report["local_warmup_requests"]), 1)
            self.assertFalse(report["local_warmup_requests"][0]["transcription_validated"])
            self.assertEqual(report["local_worktree_refresh_requests"], [{
                "method": "POST", "path": "/api/worktree/refresh", "operation": "local_worktree_metadata_refresh",
                "database_metadata_may_change": True, "filesystem_create_remove_requested": False,
            }])
            external = mock.Mock()
            external.request.url, external.request.method = "http://127.0.0.1:12346/api/worktree/refresh", "POST"
            guard(external)
            external.abort.assert_called_once_with("blockedbyclient")
            external.continue_.assert_not_called()
            self.assertEqual(len(report["local_worktree_refresh_requests"]), 1)

        def test_http_errors_keep_path_status_and_bounded_message(self):
            origin = "http://127.0.0.1:12345"
            response = mock.Mock(status=400, url=origin + "/fixture?private=query")
            response.request.method = "POST"
            response.text.return_value = json.dumps({"error": {"message": "x" * 1000}})
            report = {}
            record_http_error(response, origin, report)
            self.assertEqual(report["http_error_responses"], [{"method": "POST", "path": "/fixture", "status": 400, "message": "x" * 700}])
            response.status = 200
            record_http_error(response, origin, report)
            self.assertEqual(len(report["http_error_responses"]), 1)

    result = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(Guards))
    return int(not result.wasSuccessful())


if __name__ == "__main__":
    raise SystemExit(main())
