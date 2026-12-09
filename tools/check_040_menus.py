#!/usr/bin/env python3
"""Exercise menus in source assets or a hash-identified compiled CatHorizon.

The default uses local HTTP fixtures. --engine/--hash/--version instead runs
the supplied engine with a disposable profile and real preference endpoints.
Neither mode builds, installs, calls a model or uses a personal profile.
"""
from __future__ import annotations

import argparse
from collections import Counter
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import tempfile
import threading
import time
from types import SimpleNamespace
import urllib.error
import urllib.parse


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "source/packages/v5-web/assets"


class Fixture(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, preimages=None):
        self.requests = []
        self.unhandled = []
        self.preimages = preimages
        self.jb = {"enabled": True, "selection": "auto", "smartAuto": True,
                   "custom": False, "active": {"id": "universal", "name": "Universal"},
                   "profiles": [{"id": "universal", "name": "Universal", "description": "Fixture local", "scope": "universal"},
                                {"id": "bigpickle", "name": "Big Pickle", "description": "Fixture local", "scope": "model"}],
                   "installed": [{"slug": "local-fixture", "title": "Perfil local", "models": []}]}
        super().__init__(("127.0.0.1", 0), Handler)


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def reply(self, value, status=200, content_type="application/json"):
        body = value if isinstance(value, bytes) else json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def do_GET(self):
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        self.server.requests.append(("GET", path))
        local = (ASSETS / path.lstrip("/")).resolve()
        if self.server.preimages and path in ("/_assets/index-DwT3m3xH.js", "/_assets/logo-_3Tz97HL.js", "/_assets/menu-B1McHSKr.js"):
            local = self.server.preimages / Path(path).name
        if path == "/" or not path.startswith(("/_assets/", "/api/", "/_larpcode/")) and "." not in path:
            local = ASSETS / "index.html"
        if local.is_file() and (local.is_relative_to(ASSETS) or self.server.preimages and local.is_relative_to(self.server.preimages)):
            return self.reply(local.read_bytes(), content_type=mimetypes.guess_type(local.name)[0] or "application/octet-stream")
        if path == "/api/info":
            return self.reply({"version": "0.4.0-fixture", "pid": os.getpid(), "hostname": "Menus QA", "urls": [],
                               "paths": {name: "/fixture/" + name for name in ("home", "data", "config", "cache", "state", "tmp", "bin", "log", "repos")},
                               "capabilities": {"persistentPty": False}})
        if path == "/api/event":
            return self.reply(b'data: {"type":"server.connected","properties":{}}\n\n', content_type="text/event-stream")
        if path == "/api/session":
            return self.reply({"data": [], "next": None})
        if path == "/api/location":
            return self.reply({"directory": "C:/fixture/menus", "project": {"id": "global", "directory": "C:/fixture/menus", "canonical": "C:/fixture/menus"}})
        if path == "/api/project":
            return self.reply([{"id": "global", "canonical": "C:/fixture/menus", "name": "Menus QA", "time": {"created": 1, "updated": 1, "active": 1}, "sandboxes": []}])
        if path == "/_larpcode/warp-status":
            return self.reply({"connected": False, "installed": False})
        if path in ("/api/config", "/api/project", "/api/worktree", "/api/agent", "/api/skill", "/api/command", "/api/integration", "/api/credential"):
            return self.reply([])
        if path in ("/api/form", "/api/mcp/resource", "/api/reference", "/api/shell"):
            return self.reply({"location": {"directory": "C:/fixture/menus"}, "data": []})
        if path == "/api/vcs":
            return self.reply({"location": {"directory": "C:/fixture/menus"}, "data": {"branch": {}}})
        if path in ("/api/config/global", "/api/mcp", "/api/provider/auth", "/api/session/status"):
            return self.reply({})
        if path == "/api/provider":
            return self.reply({"all": [], "connected": [], "default": {}})
        if path == "/api/model":
            return self.reply([])
        if path == "/_larpcode/settings":
            return self.reply({})
        if path == "/_larpcode/abliterated":
            return self.reply(self.server.jb)
        if path == "/_larpcode/prompt-enhancer":
            return self.reply({"enabled": False, "mode": "auto", "customInstructions": ""})
        if path == "/_larpcode/studio/state":
            return self.reply({"ok": True, "state": {"mascot": {"enabled": False}, "wallpaper": {"kind": "none"}, "promptEnhancer": {"enabled": False}}})
        self.server.unhandled.append(("GET", path))
        self.reply({}, 404)

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        self.server.requests.append(("POST", path))
        size = int(self.headers.get("Content-Length", "0"))
        body = self.rfile.read(min(size, 65536))
        if path == "/_larpcode/abliterated/content":
            self.server.jb["selection"] = json.loads(body)["profile"]
            return self.reply({"ok": True, **self.server.jb})
        if path == "/_larpcode/stt/warmup":
            return self.reply({"ok": True, "ready": False, "fixture": True})
        if path == "/api/worktree/refresh":
            return self.reply(b"", 204)
        if path == "/_larpcode/abliterated":
            self.server.jb["enabled"] = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get("enabled") == ["1"]
            return self.reply({"ok": True, **self.server.jb})
        self.server.unhandled.append(("POST", path))
        self.reply({"error": "Fixture rejects mutations outside Auto JB preferences"}, 403)


@contextmanager
def backend(args, output, report):
    if args.engine is None:
        fixture = Fixture(args.preimages)
        if args.compact:
            fixture.jb["installed"] = [{"slug": f"fixture-{i}", "title": f"Perfil local {i}", "models": []} for i in range(30)]
        worker = threading.Thread(target=fixture.serve_forever, daemon=True)
        worker.start()
        try:
            yield SimpleNamespace(origin=f"http://127.0.0.1:{fixture.server_port}", state=lambda: fixture.jb,
                                  pair_url=None, env=None)
        finally:
            fixture.shutdown()
            fixture.server_close()
            worker.join(timeout=2)
            report["requests"] = dict(Counter(f"{method} {path}" for method, path in fixture.requests))
            report["unhandled"] = sorted(set(fixture.unhandled))
        return

    # These helpers create only disposable XDG roots and stop only the process
    # tree launched here. Importing them does not execute the Studio test suite.
    import check_studio_020 as infra
    engine = args.engine.resolve(strict=True)
    if any(part.casefold() in {"recovered", "gambiarra source", "gambiarrainfinite"} for part in engine.parts):
        raise ValueError("Reference executables are not accepted")
    digest = infra.sha256_file(engine)
    if digest != args.hash.lower() or digest == infra.REFERENCE_SHA256:
        raise ValueError("Engine SHA-256 does not match the explicitly supplied hash")
    report["engine"] = {"sha256": digest, "bytes": engine.stat().st_size, "required_version": args.version}
    temporary_base = Path(os.environ.get("LOCALAPPDATA", tempfile.gettempdir())) / "Temp/opencode"
    temporary_base.mkdir(parents=True, exist_ok=True)
    temporary = Path(tempfile.mkdtemp(prefix="cathorizon-040-menus-engine-", dir=temporary_base))
    process = watchdog = None
    cleanup_lock = threading.Lock()
    secrets_used = set()
    try:
        password = secrets.token_urlsafe(32)
        secrets_used.add(password)
        env = infra.build_isolated_env(temporary / "profile", password)
        config_file = Path(env["XDG_CONFIG_HOME"]) / "opencode/opencode.json"
        config = json.loads(config_file.read_bytes())
        config["plugins"] += ["-larpcode.provider.public-chat-bridge", "-larpcode.provider.web-models"]
        config_file.write_text(json.dumps(config), encoding="utf-8")
        env.update(OPENCODE_CONFIG_CONTENT=json.dumps(config), CATHORIZON_IMPORT_OPENCODE="0",
                   GAMBIARRA_GATEWAY_ENABLED="0", LARPCODE_RETRY_FOREVER="0")
        data = Path(env["XDG_DATA_HOME"]) / "opencode"
        (data / "larpcode-abliterated.json").write_text(json.dumps({"enabled": True, "profile": "auto"}), encoding="utf-8")
        (data / "gambiarra-prompt-enhancer.json").write_text(json.dumps({"enabled": False, "mode": "auto"}), encoding="utf-8")
        library = data / "jb"
        library.mkdir()
        for i in range(30 if args.compact else 1):
            (library / f"menu-fixture-{i}.md").write_text(f"# Perfil local {i}\n\nLocal menu QA fixture. Do not submit a prompt.\n", encoding="utf-8")
        workspace = temporary / "workspace"
        workspace.mkdir()
        origin = f"http://127.0.0.1:{infra.reserve_loopback_port({4199, 8787})}"
        client = infra.LoopbackClient(origin, password, secrets_used)
        secrets_used.add(client.auth_header)
        with (temporary / "stdout.log").open("wb") as stdout, (temporary / "stderr.log").open("wb") as stderr:
            process = subprocess.Popen([str(engine), "serve", "--hostname", "127.0.0.1", "--port", origin.rsplit(":", 1)[1]],
                                       cwd=workspace, env=env, stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr,
                                       creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
            def expire():
                report["deadline_exceeded"] = True
                with cleanup_lock:
                    infra.stop_owned_process(process)
            watchdog = threading.Timer(args.timeout, expire)
            watchdog.daemon = True
            watchdog.start()
            end = time.monotonic() + min(args.timeout, 60)
            info = {}
            while time.monotonic() < end:
                if process.poll() is not None:
                    raise RuntimeError("Owned engine exited before readiness")
                try:
                    code, _, info = client.json_req("/api/info", timeout=2)
                    if code == 200 and isinstance(info, dict) and info.get("pid") == process.pid:
                        break
                except (OSError, urllib.error.URLError):
                    pass
                time.sleep(.1)
            if info.get("pid") != process.pid or str(info.get("version", "")).split("+")[0] != args.version:
                raise AssertionError("Owned engine PID/version mismatch")
            report["engine"].update(pid=process.pid, version=info["version"])
            for name in ("index-DwT3m3xH.js", "logo-_3Tz97HL.js", "menu-B1McHSKr.js"):
                code, _, body = client.request("/_assets/" + name, timeout=8)
                if code != 200:
                    raise AssertionError("Compiled frontend asset missing: " + name)
                item = {"sha256": hashlib.sha256(body).hexdigest(), "bytes": len(body)}
                item["matches_current_source"] = item == report["inputs"][name]
                report.setdefault("compiled_inputs", {})[name] = item
            if args.version == "0.4.0" and not all(item["matches_current_source"] for item in report["compiled_inputs"].values()):
                raise AssertionError("Engine embeds older menu assets; compile the frozen sources before final QA")
            def state():
                code, _, body = client.json_req("/_larpcode/abliterated", timeout=8)
                if code != 200 or not isinstance(body, dict):
                    raise AssertionError("Real isolated Auto JB state unavailable")
                return body
            code, _, pair = client.json_req("/api/pair", method="POST", timeout=8)
            pair_code = pair.get("code") if isinstance(pair, dict) else None
            if code != 200 or not isinstance(pair_code, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,512}", pair_code):
                raise AssertionError("Pairing code unavailable")
            secrets_used.add(pair_code)
            yield SimpleNamespace(origin=origin, state=state, pair_url=origin + "/auth/connect/" + pair_code, env=env)
    finally:
        if watchdog:
            watchdog.cancel()
        if process:
            with cleanup_lock:
                report["engine_cleanup"] = infra.stop_owned_process(process)
        shutil.rmtree(temporary)
        report["temporary_profile_removed"] = not temporary.exists()
        # Pairing details stay out of the persisted report, including failures.
        sanitized = infra.redact_text(json.dumps(report, ensure_ascii=False), secrets_used)
        report.clear()
        report.update(json.loads(sanitized))


def exercise(page, service, output, args, report):
    from playwright.sync_api import expect

    def check(name, passed, evidence=None):
        report["checks"].append({"name": name, "passed": bool(passed), "evidence": evidence})
        if not passed:
            raise AssertionError(name)

    def healthy():
        details = page.get_by_role("textbox", name="Detalhes do erro", exact=True)
        error = details.input_value() if details.count() else None
        if error:
            report["boundary_error"] = error
        check("no_error_boundary", error is None, error)

    if service.pair_url:
        page.goto(service.pair_url, wait_until="domcontentloaded")
    page.goto(service.origin, wait_until="domcontentloaded")
    desktop = page.locator(".gb-titlebar-avatar-trigger")
    expect(desktop).to_be_visible()
    expect(page).to_have_title(re.compile("CatHorizon"))

    if args.area in ("all", "desktop"):
        for attempt in range(args.cycles):
            desktop.click()
            page.wait_for_timeout(180)
            healthy()
            menu = page.locator(".gb-desktop-avatar-menu")
            expect(menu).to_be_visible()
            label = menu.locator('[role="group"] [data-slot="menu-v2-group-label"]')
            expect(label).to_have_text("CatHorizon")
            menu.get_by_role("menuitem", name="Arquivo", exact=True).hover()
            settings = page.get_by_role("menuitem", name=re.compile(r"^Configurações"))
            expect(settings).to_be_visible()
            settings.click()
            back = page.get_by_role("button", name="Voltar ao aplicativo", exact=True)
            expect(back).to_be_visible()
            healthy()
            check("settings_from_desktop_menu", True, {"attempt": attempt, "path": urllib.parse.urlsplit(page.url).path})
            page.reload(wait_until="domcontentloaded")
            expect(back).to_be_visible()
            healthy()
            check("settings_reload", True, {"attempt": attempt})
            if attempt == args.cycles - 1:
                page.screenshot(path=str(output / "settings.png"))
            back.click()
            expect(desktop).to_be_visible()
        check("desktop_menu_cycles", True, {"cycles": args.cycles})

    if args.area not in ("all", "autojb"):
        return
    # A real titlebar action avoids racing keyboard-command registration during
    # the first server bootstrap. It creates only a client draft.
    page.get_by_role("button", name=re.compile(r"^(Nova sessão|New session)$")).first.click()
    trigger = page.locator('button[aria-label^="Selecionar perfil Auto JB ("]')
    expect(trigger).to_be_enabled()
    expect(page.locator('[data-component="composer-editor"][contenteditable="true"]')).to_be_visible()
    healthy()
    check("real_composer_draft", urllib.parse.urlsplit(page.url).path == "/new-session" and
          bool(urllib.parse.parse_qs(urllib.parse.urlsplit(page.url).query).get("draftId")))
    # Observation only: no component or store is replaced. Every input below is a
    # real pointer/keyboard action on the production frontend's own DOM.
    trigger.evaluate("""target => {
      window.__menuObservations = [];
      window.__menuObserver = new MutationObserver(records => records.forEach(record => {
        window.__menuObservations.push({old:record.oldValue,value:target.getAttribute('aria-expanded'),time:performance.now()});
      }));
      window.__menuObserver.observe(target,{attributes:true,attributeOldValue:true,attributeFilter:['aria-expanded']});
    }""")
    menu = page.locator('.gb-rich-menu[role="menu"]')

    def opened():
        expect(trigger).to_have_attribute("aria-expanded", "true")
        expect(menu).to_be_visible()
        page.wait_for_timeout(200)
        healthy()

    for attempt in range(args.cycles):
        before = len(page.evaluate("window.__menuObservations"))
        trigger.click()
        opened()
        geometry = menu.evaluate("""node => {
          const rect = node.getBoundingClientRect();
          return {top:rect.top,bottom:rect.bottom,height:rect.height,viewport:innerHeight};
        }""")
        check("autojb_within_viewport", geometry["top"] >= -1 and geometry["bottom"] <= geometry["viewport"] + 1, geometry)
        menu.get_by_role("menuitem").first.hover()
        page.mouse.move(5, 5)
        menu.get_by_role("menuitem").last.hover()
        page.wait_for_timeout(300)
        expect(trigger).to_have_attribute("aria-expanded", "true")
        # Existing app event refreshes and replaces the installed-profile list.
        with page.expect_response(lambda response: urllib.parse.urlsplit(response.url).path == "/_larpcode/abliterated"):
            page.evaluate("window.dispatchEvent(new CustomEvent('gambiarracode:jb-updated'))")
        page.wait_for_timeout(120)
        expect(trigger).to_have_attribute("aria-expanded", "true")
        if attempt == args.cycles - 1:
            page.screenshot(path=str(output / "autojb.png"))
        page.keyboard.press("Escape")
        expect(trigger).to_have_attribute("aria-expanded", "false")
        expect(menu).to_be_hidden()
        transitions = page.evaluate("window.__menuObservations")[before:]
        check("autojb_open_hover_refresh_escape", [(item["old"], item["value"]) for item in transitions] ==
              [("false", "true"), ("true", "false")], {"attempt": attempt, "transitions": transitions})

    for attempt in range(3):
        trigger.click()
        opened()
        trigger.click()
        expect(trigger).to_have_attribute("aria-expanded", "false")
        expect(menu).to_be_hidden()
        check("autojb_second_click_closes", True, {"attempt": attempt})

    trigger.click()
    opened()
    # A modal menu intentionally blocks outside elements from receiving clicks.
    # Press an empty viewport corner to exercise the document dismiss listener.
    page.mouse.click(page.viewport_size["width"] - 4, page.viewport_size["height"] - 4)
    expect(trigger).to_have_attribute("aria-expanded", "false")
    expect(menu).to_be_hidden()
    page.wait_for_timeout(200)
    expect(trigger).to_have_attribute("aria-expanded", "false")
    check("autojb_outside_click_stays_closed", True)

    initial = service.state()
    installed = initial["installed"][-1]
    names = {profile["id"]: profile["name"] for profile in initial["profiles"]}
    for profile, name in [("universal", names["universal"]), ("jb:" + installed["slug"], installed["title"]), ("bigpickle", names["bigpickle"]), ("auto", "Auto")]:
        trigger.click()
        opened()
        with page.expect_response(lambda response: response.request.method == "POST" and
                                  urllib.parse.urlsplit(response.url).path == "/_larpcode/abliterated/content"):
            menu.get_by_role("menuitem", name=re.compile(r"^" + re.escape(name) + r"(?:\s|$)")).click()
        expect(trigger).to_be_enabled()
        expect(trigger).to_have_attribute("aria-expanded", "false")
        expect(menu).to_be_hidden()
        selected = service.state()["selection"]
        check("autojb_selection", selected == profile, {"expected": profile, "selected": selected})

    trigger.focus()
    trigger.press("ArrowDown")
    opened()
    page.keyboard.press("End")
    expect(menu.get_by_role("menuitem").last).to_be_focused()
    page.keyboard.press("Home")
    expect(menu.get_by_role("menuitem").first).to_be_focused()
    page.keyboard.press("Escape")
    expect(trigger).to_have_attribute("aria-expanded", "false")
    expect(trigger).to_be_focused()
    check("autojb_keyboard_and_focus", True)
    page.locator('[data-slot="larpcode-abliterated-toggle"]').click()
    expect(page.locator('[data-slot="larpcode-abliterated-toggle"]')).to_have_attribute("aria-pressed", "false")
    final = service.state()
    check("autojb_off_preserves_profile", final["enabled"] is False and final["selection"] == "auto")
    healthy()
    report["autojb_transitions"] = page.evaluate("window.__menuObservations")
    page.evaluate("window.__menuObserver.disconnect()")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compact", action="store_true", help="880x610 with 30 installed local-profile fixtures")
    parser.add_argument("--area", choices=("all", "desktop", "autojb"), default="all")
    parser.add_argument("--engine", type=Path, help="Explicitly authorized compiled CatHorizon executable")
    parser.add_argument("--hash", "--sha256", dest="hash", help="Expected SHA-256 of --engine")
    parser.add_argument("--version", default="0.4.0", help="Required engine version (default: 0.4.0)")
    parser.add_argument("--cycles", type=int, default=10, help="Menu and Settings/reload cycles (minimum: 10)")
    parser.add_argument("--timeout", type=int, default=240, help="Owned engine watchdog in seconds")
    parser.add_argument("--preimages", type=Path, help="Serve saved index/composer/menu bytes to prove the regression fails")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.cycles < 10 or not 30 <= args.timeout <= 900:
        parser.error("Use at least 10 cycles and a timeout between 30 and 900 seconds")
    if args.engine and (not args.hash or not re.fullmatch(r"[a-fA-F0-9]{64}", args.hash)):
        parser.error("--engine requires its exact 64-character --hash")
    if args.preimages and args.engine:
        parser.error("--engine uses embedded assets only; --preimages is source-debug evidence")
    from playwright.sync_api import sync_playwright

    base = Path(os.environ.get("LOCALAPPDATA", tempfile.gettempdir())) / "Temp/opencode"
    base.mkdir(parents=True, exist_ok=True)
    output = (args.output or Path(tempfile.mkdtemp(prefix="cathorizon-040-menus-", dir=base))).resolve()
    if output.exists() and any(output.iterdir()):
        parser.error("--output must be empty or new")
    output.mkdir(parents=True, exist_ok=True)
    preimages = args.preimages.resolve() if args.preimages else None
    if preimages:
        for name in ("index-DwT3m3xH.js", "logo-_3Tz97HL.js", "menu-B1McHSKr.js"):
            if not (preimages / name).is_file():
                parser.error("All three saved frontend chunks must exist in --preimages")
    args.preimages = preimages
    viewport = {"width": 880, "height": 610} if args.compact else {"width": 1440, "height": 1000}
    report = {"scope": "Hash-identified engine/frontend with disposable preferences" if args.engine else "Source frontend with in-memory HTTP fixtures",
              "personal_profile_used": False, "model_calls": False, "host_fixture_only": True,
              "started": datetime.now(timezone.utc).isoformat(),
              "status": "running", "area": args.area, "cycles": args.cycles, "viewport": viewport, "preimages": bool(preimages),
              "page_errors": [], "console_errors": [], "blocked_external": [], "websockets": [], "blocked_mutations": [], "checks": [], "inputs": {}}
    observed = {}
    for name in ("index-DwT3m3xH.js", "logo-_3Tz97HL.js", "menu-B1McHSKr.js", "cathorizon-studio.js", "cathorizon-studio.css"):
        path = preimages / name if preimages and name in ("index-DwT3m3xH.js", "logo-_3Tz97HL.js", "menu-B1McHSKr.js") else ASSETS / "_assets" / name
        observed[path] = path.read_bytes()
        report["inputs"][name] = {"sha256": hashlib.sha256(observed[path]).hexdigest(), "bytes": len(observed[path])}
    try:
        with backend(args, output, report) as service, sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True, env=service.env, args=["--disable-background-networking", "--disable-component-update", "--disable-sync"])
            report["chromium"] = browser.version
            try:
                context = browser.new_context(locale="pt-BR", viewport=viewport, service_workers="block")
                def guard(route):
                    request = route.request
                    parsed = urllib.parse.urlsplit(request.url)
                    if request.url.startswith(service.origin + "/"):
                        if request.method not in ("GET", "HEAD", "OPTIONS") and parsed.path not in (
                            "/_larpcode/abliterated", "/_larpcode/abliterated/content", "/_larpcode/stt/warmup", "/api/worktree/refresh",
                        ):
                            report["blocked_mutations"].append({"method": request.method, "path": parsed.path})
                            return route.fulfill(status=403, content_type="application/json", body='{"error":"Model or unrelated mutation not executed"}')
                        if args.engine and parsed.path == "/_larpcode/stt/warmup":
                            return route.fulfill(status=200, content_type="application/json", body='{"ok":true,"ready":false,"fixture":true}')
                        return route.continue_()
                    report["blocked_external"].append(urllib.parse.urlsplit(route.request.url).netloc)
                    route.abort("blockedbyclient")
                def socket_guard(ws):
                    report["websockets"].append(urllib.parse.urlsplit(ws.url).path)
                    ws.close(code=1008, reason="Offline fixture")
                context.route("**/*", guard)
                context.route_web_socket("**/*", socket_guard)
                context.add_init_script("window.__GAMBIARRA_RUST__ = Object.freeze({version:" + json.dumps(args.version if args.engine else "0.4.0-fixture") + "});")
                page = context.new_page()
                page.set_default_timeout(7000)
                page.on("pageerror", lambda error: report["page_errors"].append(str(error)))
                page.on("console", lambda msg: report["console_errors"].append(msg.text[:600]) if msg.type == "error" else None)
                try:
                    exercise(page, service, output, args, report)
                except Exception:
                    page.screenshot(path=str(output / "failure.png"))
                    raise
            finally:
                browser.close()
                report["browser_closed"] = True
        if (report["page_errors"] or report["console_errors"] or report["blocked_external"] or report["websockets"] or
                report["blocked_mutations"] or report.get("unhandled") or report.get("deadline_exceeded") or
                args.engine and not report.get("engine_cleanup", {}).get("tree_termination_confirmed")):
            raise AssertionError("Unexpected page error, console error or request outside the fixture contract")
        report["status"] = "passed_compiled_menus" if args.engine else "passed_frontend_fixture"
    except Exception as error:
        report["status"] = "failed"
        report["failure"] = str(error)
    finally:
        report["input_changes_during_test"] = [path.name for path, before in observed.items() if path.read_bytes() != before]
        if report["input_changes_during_test"]:
            report["status"] = "failed"
            report["failure"] = "Frontend inputs changed during verification"
        report["checks_passed"] = sum(item["passed"] for item in report["checks"])
        report["finished"] = datetime.now(timezone.utc).isoformat()
        (output / "result.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({key: value for key, value in {"report": str(output / "result.json"), **report}.items()
                      if key in ("report", "status", "checks_passed", "failure", "boundary_error", "page_errors", "console_errors", "unhandled", "input_changes_during_test")}, ensure_ascii=True))
    return int(report["status"] not in ("passed_frontend_fixture", "passed_compiled_menus"))


if __name__ == "__main__":
    raise SystemExit(main())
