#!/usr/bin/env python3
"""Validate 0.7.0 update panels with isolated HTTP/browser fixtures only."""
from __future__ import annotations

import argparse
import base64
import copy
from datetime import datetime, timedelta, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import threading
import time
import urllib.parse

import check_060_stability_ui as baseline

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "source/packages/v5-web/assets"
SUBJECTS = [ASSETS / "_assets" / name for name in (
    "shell-LvijhyD3.js", "shell-CmccDd-N.js", "cathorizon-studio.js", "cathorizon-studio.css",
    "cathorizon-client-integrations.js", "cathorizon-client-integrations.css",
)]
FIXTURE_PASSWORD = "fixture-local-password"
WALLPAPER = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1cAAAAASUVORK5CYII=")


def web_status():
    future = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()
    return {"ok": True, "browserFound": True, "browserName": "Fixture Edge", "browserPath": "C:/fixture/edge.exe",
        "selectedBrowserPath": "auto", "availableBrowsers": [
            {"id": "edge", "name": "Fixture Edge", "path": "C:/fixture/edge.exe", "engine": "chromium"},
            {"id": "chrome", "name": "Fixture Chrome", "path": "C:/fixture/chrome.exe", "engine": "chromium"}],
        "storageDir": "C:/fixture/profiles", "providers": [{
            "id": "chatgpt", "name": "ChatGPT", "siteName": "chatgpt.com", "connected": True,
            "activeAccountId": "account-a", "totalAccountsCount": 2, "readyAccountsCount": 1,
            "poolExhausted": False, "models": [{"id": "chatgpt/fixture", "name": "Fixture model", "context": 8192}],
            "accounts": [
                {"id": "account-a", "index": 1, "accountLabel": "fixture-a@example.invalid", "connected": True,
                    "isActive": True, "loginWindowOpen": False, "quota": {"status": "ready", "source": "estimated"}},
                {"id": "account-b", "index": 2, "accountLabel": "fixture-b@example.invalid", "connected": True,
                    "isActive": False, "loginWindowOpen": False, "cooldownUntil": future,
                    "quota": {"status": "exhausted", "source": "passive_429", "resetAt": future}},
            ]}, {"id": "claude", "name": "Claude", "siteName": "claude.ai", "connected": False,
                "activeAccountId": "", "accounts": [], "readyAccountsCount": 0, "totalAccountsCount": 0,
                "models": [{"id": "claude/fixture", "name": "Fixture Claude", "context": 8192}]}]}


def client_status():
    return {"ok": True, "clients": [{"id": client, "name": name, "configured": False, "selectedModel": None,
        "capabilities": {"sync": client in ("claude-code", "codex"), "manualExport": True},
        "instructions": ["Configuração de fixture; nenhum cliente real será alterado."]}
        for client, name in [("claude-code", "Claude Code"), ("codex", "Codex"), ("antigravity", "Antigravity"), ("cursor", "Cursor")]],
        "models": [{"id": "ollama/fixture", "providerID": "ollama", "name": "Fixture local"},
            {"id": "ollama/other", "providerID": "ollama", "name": "Fixture alternative"}],
        "gateway": {"enabled": True, "running": True, "baseURL": "http://127.0.0.1:4199/v1"}}


FIXTURE_SCRIPT = r"""
import { createWebModelsPanel, createClientIntegrationsPanel, startUiPreferencesSync, requestUiWallpaper } from '/_assets/cathorizon-client-integrations.js';
const kind = new URL(location.href).searchParams.get('kind') || 'web';
const panel = kind === 'clients' ? createClientIntegrationsPanel() : createWebModelsPanel();
document.getElementById('fixture').append(panel.element);
const context = {connection:{url:location.origin,password:'fixture-local-password'},active:true,language:'pt-BR'};
panel.setContext(context);
window.fixturePanel = panel;
window.fixtureContext = context;
window.startFixtureSync = () => startUiPreferencesSync({url:location.origin,password:'fixture-local-password'});
window.requestFixtureWallpaper = requestUiWallpaper;
"""


class Handler(baseline.Handler):
    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        path = parsed.path
        if path == "/_fixture/panels":
            return self.reply(b'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>CatHorizon UI fixture</title>'
                b'<body style="margin:0;background:#08080c;color:#f1f5f9;font-family:Arial,sans-serif"><main id="fixture"></main>'
                b'<script type="module" src="/_fixture/panels.js"></script></body></html>', content_type="text/html")
        if path == "/_fixture/panels.js":
            return self.reply(FIXTURE_SCRIPT.encode(), content_type="text/javascript")
        if path in ("/", "/settings") and self.server.alternative:
            content = (ASSETS / "index.html").read_bytes().replace(b"/_assets/index-DwT3m3xH.js", b"/_assets/index-DQ8o4doe.js")
            return self.reply(content, content_type="text/html")
        if path == "/_larpcode/web-models/status":
            self.server.status_reads += 1
            if self.server.delay_status:
                self.server.status_started.set()
                self.server.status_release.wait(4)
            return self.reply(self.server.web)
        if path == "/_larpcode/ui-state":
            expected = "Basic b3BlbmNvZGU6Zml4dHVyZS1sb2NhbC1wYXNzd29yZA=="
            header_ok = self.headers.get("Authorization") == expected
            cookie_ok = "fixture_ui_session=native-fixture-only" in self.headers.get("Cookie", "")
            self.server.preference_reads.append({"header_valid": header_ok, "cookie_valid": cookie_ok})
            if self.server.preference_auth == "header" and not header_ok or self.server.preference_auth == "cookie" and not cookie_ok:
                return self.reply({"ok": False, "error": {"message": "Fixture authentication required"}}, 401)
            if self.server.preference_http_status != 200:
                return self.reply({"ok": False, "error": {"message": "Fixture engine profile unavailable"}}, self.server.preference_http_status)
            if self.server.delay_preferences:
                self.server.preference_started.set()
                self.server.preference_release.wait(4)
            return self.reply({"ok": True, "state": self.server.preferences})
        if path == "/_larpcode/gateway":
            return self.reply({"ok": True, "status": {"enabled": True, "running": True, "port": 4199,
                "baseURL": "http://127.0.0.1:4199/v1", "apiKey": "cathorizon-fixture-key-never-a-real-credential"},
                "models": [{"id": "ollama/fixture", "providerID": "ollama", "name": "Fixture local"}]})
        if path == "/_cathorizon/client-integrations":
            return self.reply(self.server.clients)
        if path == "/_larpcode/ui-wallpaper":
            return self.reply(self.server.wallpaper, content_type="image/png") if self.server.wallpaper else self.reply(b"", 404)
        if path == "/_larpcode/updates/status":
            return self.reply(self.server.updates)
        return super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        if path in ("/_larpcode/updates/check", "/_larpcode/updates/download"):
            self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 8192))
            self.server.update_operations.append(path)
            if path.endswith("/check"):
                if self.server.update_check_failure:
                    return self.reply({"ok": False, "error": "Fixture update check failed"})
                self.server.updates.update(available=True, checkedAt="2026-12-11T22:00:00Z")
                return self.reply(self.server.updates)
            if self.server.update_download_failure:
                return self.reply({"ok": False, "error": "Fixture update download failed"}, 502)
            if not self.server.update_unverified:
                self.server.updates.update(ready=True, stagedPath="C:/fixture/updates/CatHorizon-Setup.exe", verified={
                    "version": self.server.updates["latestVersion"], "file": "CatHorizon-Setup.exe", "sha256": "b" * 64,
                    "size": 2048, "repo": "Drakksz/CatHorizon", "verifiedAt": "2026-12-11T22:00:00Z"})
            return self.reply(self.server.updates)
        if path == "/_larpcode/ui-wallpaper":
            payload = self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 1048576))
            self.server.wallpaper_operations.append({"method": "POST", "bytes": len(payload)})
            if self.server.wallpaper_failure:
                return self.reply({"ok": False, "error": {"message": "Fixture wallpaper save failure"}}, 503)
            self.server.wallpaper = payload
            return self.reply({"ok": True, "size": len(payload)})
        if path.startswith("/_larpcode/web-models/") or path == "/_larpcode/ui-state" or path.startswith("/_cathorizon/client-integrations/"):
            body = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 1048576)))
            self.server.operations.append({"path": path, "body": body,
                "basic_auth": self.headers.get("Authorization") == "Basic b3BlbmNvZGU6Zml4dHVyZS1sb2NhbC1wYXNzd29yZA=="})
            if path == "/_larpcode/ui-state":
                if self.server.preference_failure:
                    return self.reply({"ok": False, "error": {"message": "Fixture preference failure"}}, 503)
                for key, value in body["state"].items():
                    if value is None:
                        self.server.preferences.pop(key, None)
                    else:
                        self.server.preferences[key] = value
                return self.reply({"ok": True, "count": len(self.server.preferences)})
            action = path.rsplit("/", 1)[-1]
            if self.server.action_failure == action:
                return self.reply({"ok": False, "error": {"message": "Fixture rejected operation"}}, 409)
            if self.server.soft_failure == action:
                return self.reply({"ok": False, "error": {"message": "Fixture logical failure"}})
            if path.startswith("/_cathorizon/client-integrations/"):
                client = next(c for c in self.server.clients["clients"] if c["id"] == body["clientId"])
                if action == "plan":
                    self.server.plan_number += 1
                    plan = {"planId": f"{self.server.plan_number:032x}", "planHash": "a" * 64,
                        "clientId": body["clientId"], "operation": body["operation"], "selectedModel": body.get("model", "ollama/fixture"),
                        "expiresAt": int(datetime.now(timezone.utc).timestamp() * 1000) + 600000,
                        "canSync": client["capabilities"]["sync"], "target": "~/.codex/config.toml" if client["id"] == "codex" else "~/.claude/settings.json" if client["id"] == "claude-code" else None,
                        "changedFields": ["profiles.cathorizon"] if client["id"] == "codex" else ["env.ANTHROPIC_BASE_URL"],
                        "instructions": client["instructions"]}
                    self.server.plans[plan["planId"]] = plan
                    return self.reply({"ok": True, "plan": plan})
                plan = self.server.plans[body["planId"]]
                assert body["confirm"] is True and body["planHash"] == plan["planHash"]
                if action == "export":
                    return self.reply({"ok": True, "filename": "ignored-fixture-name.json",
                        "content": json.dumps({"clientId": client["id"], "model": plan["selectedModel"], "apiKey": "<CATHORIZON_GATEWAY_KEY>"}),
                        "containsGatewayCredential": body.get("includeCredential", False)})
                client["configured"] = plan["operation"] == "configure"
                client["selectedModel"] = plan["selectedModel"]
                return self.reply({"ok": True, "applied": True, "restored": plan["operation"] == "restore", "client": client})
            if action == "browser":
                self.server.web["selectedBrowserPath"] = body["path"]
                return self.reply(self.server.web)
            provider = next(p for p in self.server.web["providers"] if p["id"] == body["provider"])
            account = next((a for a in provider.get("accounts", []) if a["id"] == body.get("accountId")), None)
            if action == "select-account":
                provider["activeAccountId"] = body["accountId"]
                for row in provider["accounts"]:
                    row["isActive"] = row["id"] == body["accountId"]
            elif action == "reset-cooldown" and account:
                account.pop("cooldownUntil", None)
                account["quota"] = {"status": "unknown", "source": "estimated"}
            elif action == "login":
                if body.get("addNew"):
                    provider["accounts"].append({"id": "new-account", "index": 1, "loginWindowOpen": True, "connected": False})
                    provider["totalAccountsCount"] += 1
                elif account:
                    account["loginWindowOpen"] = True
                else:
                    provider["loginWindowOpen"] = True
            elif action == "disconnect":
                provider["accounts"] = [a for a in provider.get("accounts", []) if a["id"] != body.get("accountId")] if account else []
            return self.reply({**self.server.web, "reply": "Fixture reply"} if action == "test" else self.server.web)
        return super().do_POST()

    def do_DELETE(self):
        if urllib.parse.urlsplit(self.path).path == "/_larpcode/ui-wallpaper":
            self.server.wallpaper_operations.append({"method": "DELETE"})
            if self.server.wallpaper_failure:
                return self.reply({"ok": False, "error": {"message": "Fixture wallpaper delete failure"}}, 503)
            self.server.wallpaper = b""
            return self.reply({"ok": True})
        return self.reply({}, 404)


class Fixture(baseline.Fixture):
    def __init__(self):
        super().__init__()
        self.RequestHandlerClass = Handler
        self.web = web_status()
        self.clients = client_status()
        self.plan_number = 0
        self.plans = {}
        self.status_reads = 0
        self.operations = []
        self.preferences = {"theme": "fixture-remote", "gambiarra.lite_mode": "1"}
        self.action_failure = self.soft_failure = ""
        self.alternative = self.delay_status = self.delay_preferences = self.preference_failure = False
        self.status_started, self.status_release = threading.Event(), threading.Event()
        self.preference_started, self.preference_release = threading.Event(), threading.Event()
        self.preference_reads = []
        self.preference_auth = ""
        self.preference_http_status = 200
        self.wallpaper = WALLPAPER
        self.wallpaper_operations = []
        self.wallpaper_failure = False
        self.updates = {"ok": True, "repo": "Drakksz/CatHorizon", "currentVersion": "0.7.0", "busy": False,
            "available": False, "ready": False, "latestVersion": "0.8.0", "releaseUrl": "https://github.com/Drakksz/CatHorizon/releases/tag/v0.8.0",
            "verified": None, "stagedPath": None, "checkedAt": None}
        self.update_operations = []
        self.update_check_failure = self.update_download_failure = self.update_unverified = False


def bootstrap_checks(output: Path) -> int:
    """Exercise startup ordering, authentication and bounded fallback in both real source entries."""
    from playwright.sync_api import expect, sync_playwright

    subjects = [*SUBJECTS, ASSETS / "index.html", *[ASSETS / "_assets" / name for name in (
        "cathorizon-ui-bootstrap.js", "index-DwT3m3xH.js", "index-DQ8o4doe.js")], Path(__file__)]
    identity = lambda: {p.relative_to(ROOT).as_posix(): {"sha256": hashlib.sha256(p.read_bytes()).hexdigest(), "bytes": p.stat().st_size} for p in subjects}
    report = {"schema_version": 1, "version": "0.7.0", "scope": "Focused source bootstrap fixtures, without compiled product or personal profile",
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "checks": [], "screenshots": [], "page_errors": [],
        "console_errors": [], "expected_http_errors": [], "external_requests": [], "inputs_before": identity()}
    matrix = [(False, "stored_off_cookie"), (True, "stored_off_header"), (False, "existing_off"),
        (False, "removed_during_hydration"), (False, "profile_500"), (True, "profile_timeout")]
    contexts_closed = 0
    service = Fixture()
    worker = threading.Thread(target=service.serve_forever, daemon=True)
    worker.start()
    origin = f"http://127.0.0.1:{service.server_port}"
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])
            for alternative, scenario in matrix:
                service.alternative = alternative
                service.preferences = {"gambiarra.lite_mode": "1", "gambiarracode:custom-theme": json.dumps({
                    "backgroundMode": "default", "showMatrix": False, "jbOverridesAccent": False}),
                    "opencode-color-scheme": "dark", "opencode.global.dat:language": '{"locale":"en"}',
                    "auth_token": "server-value-never-imported"}
                service.preference_reads = []
                service.operations = []
                service.preference_auth = "header" if scenario == "stored_off_header" else "cookie"
                service.preference_http_status = 500 if scenario == "profile_500" else 200
                service.delay_preferences = scenario in ("removed_during_hydration", "profile_timeout")
                service.preference_started.clear(); service.preference_release.clear()
                initial = {"cathorizon.onboarding.v1.state": "skipped", "auth_token": "unrelated-stored-secret-fixture"}
                if scenario in ("existing_off", "removed_during_hydration"):
                    initial["gambiarra.lite_mode"] = "0"
                    initial["gambiarracode:custom-theme"] = json.dumps({"backgroundMode": "default", "showMatrix": False, "jbOverridesAccent": False})
                    if scenario == "existing_off":
                        service.preferences["gambiarracode:custom-theme"] = json.dumps({"showMatrix": True, "jbOverridesAccent": True})
                context = browser.new_context(locale="pt-BR", viewport={"width": 1280, "height": 900}, service_workers="block")
                if service.preference_auth == "cookie":
                    context.add_cookies([{"name": "fixture_ui_session", "value": "native-fixture-only", "url": origin,
                        "httpOnly": True, "sameSite": "Strict"}])
                context.add_init_script("const initial = " + json.dumps(initial) + "; for (const [key,value] of Object.entries(initial)) localStorage.setItem(key,value);")
                context.add_init_script(r"""(() => {
                    const snapshot = () => ({at:performance.now(),lite:document.documentElement.getAttribute('data-gb-lite'),
                        matrix:document.documentElement.getAttribute('data-gb-matrix'),
                        accent:document.documentElement.getAttribute('data-gb-jb-accent'),
                        preference:localStorage.getItem('gambiarracode:custom-theme'),
                        language:localStorage.getItem('opencode.global.dat:language')});
                    window.fixtureBoot = {firstRoot:null,firstPaint:null};
                    const observer = new MutationObserver(() => {
                        if (!fixtureBoot.firstRoot && document.querySelector('#root')?.textContent.trim()) {
                            fixtureBoot.firstRoot=snapshot();observer.disconnect();
                        }
                    });
                    observer.observe(document,{subtree:true,childList:true});
                    new PerformanceObserver(list => {
                        if (list.getEntries().some(entry=>entry.name==='first-contentful-paint')) fixtureBoot.firstPaint=snapshot();
                    }).observe({type:'paint',buffered:true});
                })();""")
                def guard(route):
                    if route.request.url.startswith(origin + "/"):
                        return route.continue_()
                    if route.request.url == "https://opencode.ai/changelog.json":
                        return route.fulfill(status=200, content_type="application/json", body="[]")
                    report["external_requests"].append(urllib.parse.urlsplit(route.request.url).netloc)
                    route.abort("blockedbyclient")
                context.route("**/*", guard)
                context.route_web_socket("**/*", lambda socket: socket.close(code=1008, reason="bootstrap fixture"))
                page = context.new_page()
                page.set_default_timeout(8000)
                page.on("pageerror", lambda error: report["page_errors"].append(str(error)))
                def console(message):
                    if message.type != "error":
                        return
                    expected = urllib.parse.urlsplit(message.location.get("url", "")).path == "/_larpcode/ui-state" and "500" in message.text
                    report["expected_http_errors" if expected else "console_errors"].append(message.text[:400])
                page.on("console", console)
                try:
                    token = base64.urlsafe_b64encode(b"opencode:fixture-local-password").decode().rstrip("=")
                    query = "&auth_token=" + token if service.preference_auth == "header" else ""
                    started = time.monotonic()
                    with page.expect_request(lambda request: urllib.parse.urlsplit(request.url).path == "/_larpcode/ui-state"):
                        page.goto(origin + "/settings?tab=appearance" + query, wait_until="domcontentloaded", timeout=20000)
                    if scenario == "removed_during_hydration":
                        page.evaluate("localStorage.removeItem('gambiarracode:custom-theme')")
                        service.preference_release.set()
                    expect(page.locator('[data-testid="settings-screen"]')).to_be_visible()
                    page.wait_for_function("fixtureBoot.firstRoot && fixtureBoot.firstPaint")
                    evidence = page.evaluate("fixtureBoot")
                    evidence["render_elapsed_ms"] = round((time.monotonic() - started) * 1000)
                    same_instance = page.evaluate("""async()=>{
                        const sync=await import('/_assets/cathorizon-client-integrations.js');
                        const boot=await import('/_assets/cathorizon-ui-bootstrap.js');
                        const first=sync.getUiPreferencesSync();
                        await boot.bootstrapUi();
                        return !!first&&sync.startUiPreferencesSync()===first&&sync.getUiPreferencesSync()===first;
                    }""")
                    assert same_instance and len(service.preference_reads) == 1, "Bootstrap and Studio must share a single hydration request"
                    assert service.preference_reads[0]["header_valid" if service.preference_auth == "header" else "cookie_valid"], "Wrong startup engine authentication"
                    assert page.evaluate("localStorage.getItem('auth_token')") == initial["auth_token"], "Unrelated stored credential was read or replaced"
                    assert "auth_token=" not in page.url, "Existing entry must remove the pairing URL credential"
                    if scenario in ("stored_off_cookie", "stored_off_header"):
                        assert evidence["firstRoot"]["lite"] == "on" and evidence["firstPaint"]["lite"] == "on", "Lite preference cached before hydration"
                        assert json.loads(evidence["firstRoot"]["preference"])["showMatrix"] is False
                        assert json.loads(evidence["firstRoot"]["language"])["locale"] == "en", "Language cache initialized before restore"
                        if not alternative:
                            assert evidence["firstRoot"]["matrix"] == "off" and evidence["firstPaint"]["matrix"] == "off", "Stored OFF missed the first content paint"
                            assert evidence["firstRoot"]["accent"] == "preserve"
                    elif scenario == "existing_off":
                        assert evidence["firstRoot"]["lite"] is None and evidence["firstRoot"]["matrix"] == "off", "Existing local OFF was overwritten"
                    elif scenario == "removed_during_hydration":
                        assert evidence["firstRoot"]["preference"] is None, "Deleted preference was resurrected"
                    else:
                        assert evidence["firstRoot"]["preference"] is None, "Failed hydration must not import server defaults"
                        assert service.operations == [], "Failed hydration must not upload fallback defaults"
                        if scenario == "profile_timeout":
                            assert evidence["firstRoot"]["at"] >= 1200 and evidence["render_elapsed_ms"] < 10000, "Startup timeout did not release mounting"
                            service.preference_release.set()
                            page.wait_for_timeout(150)
                            assert page.evaluate("localStorage.getItem('gambiarracode:custom-theme')") is None, "Late response modified the mounted UI"
                    evidence.update(single_instance=same_instance, preference_reads=service.preference_reads, entry="alternative" if alternative else "primary")
                    if scenario == "stored_off_cookie":
                        name = "bootstrap-stored-off-first-render.png"
                        page.screenshot(path=str(output / name))
                        report["screenshots"].append({"name": name, "sha256": hashlib.sha256((output / name).read_bytes()).hexdigest()})
                    report["checks"].append({"name": scenario, "passed": True, "evidence": evidence})
                except Exception as error:
                    report["checks"].append({"name": scenario, "passed": False, "error": f"{type(error).__name__}: {str(error)[:1200]}"})
                finally:
                    service.preference_release.set(); service.delay_preferences = False
                    context.close(); contexts_closed += 1
            browser.close()
    except Exception as error:
        report["fatal_error"] = f"{type(error).__name__}: {str(error)[:1200]}"
    finally:
        service.preference_release.set()
        service.shutdown(); service.server_close(); worker.join(timeout=5)
        report["inputs_after"] = identity()
        report["inputs_unchanged"] = report["inputs_before"] == report["inputs_after"]
        report["passed"] = sum(row["passed"] for row in report["checks"])
        report["failed"] = len(report["checks"]) - report["passed"]
        report["cleanup"] = {"contexts_closed": contexts_closed, "server_thread_stopped": not worker.is_alive()}
        report["success"] = report["passed"] == len(matrix) and not report.get("fatal_error") and report["inputs_unchanged"] and not any(report[key] for key in ("page_errors", "console_errors", "external_requests"))
        with (output / "result.json").open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
        print(json.dumps({"success": report["success"], "passed": report["passed"], "failed": report["failed"], "output": str(output)}))
    return int(not report["success"])


def review_fix_checks(output: Path) -> int:
    """Reproduce the three auxiliary-1 findings with source fixtures only."""
    from playwright.sync_api import expect, sync_playwright

    paths = [*SUBJECTS, ASSETS / "_assets/cathorizon-ui-bootstrap.js", Path(__file__)]
    identity = lambda: {p.relative_to(ROOT).as_posix(): {"sha256": hashlib.sha256(p.read_bytes()).hexdigest(), "bytes": p.stat().st_size} for p in paths}
    report = {"schema_version": 1, "version": "0.7.0", "scope": "Three source review fixes; synthetic HTTP and disposable Chromium",
        "checks": [], "page_errors": [], "console_errors": [], "expected_http_errors": [], "external_requests": [],
        "screenshots": [], "inputs_before": identity(), "recorded_at_utc": datetime.now(timezone.utc).isoformat()}
    services = [Fixture(), Fixture()]
    workers = [threading.Thread(target=s.serve_forever, daemon=True) for s in services]
    for worker in workers:
        worker.start()
    origins = [f"http://127.0.0.1:{s.server_port}" for s in services]
    contexts_closed = 0
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])

            def context_page(kind="web"):
                context = browser.new_context(locale="pt-BR", viewport={"width": 1280, "height": 900}, service_workers="block")
                context.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")
                def guard(route):
                    if any(route.request.url.startswith(origin + "/") for origin in origins):
                        return route.continue_()
                    if route.request.url == "https://opencode.ai/changelog.json":
                        return route.fulfill(status=200, content_type="application/json", body="[]")
                    report["external_requests"].append(urllib.parse.urlsplit(route.request.url).netloc)
                    route.abort("blockedbyclient")
                context.route("**/*", guard)
                context.route_web_socket("**/*", lambda socket: socket.close(code=1008, reason="review fixture"))
                page = context.new_page()
                page.set_default_timeout(7000)
                page.on("pageerror", lambda error: report["page_errors"].append(type(error).__name__))
                def console(message):
                    if message.type == "error":
                        path = urllib.parse.urlsplit(message.location.get("url", "")).path
                        key = "expected_http_errors" if "500" in message.text and path in (
                            "/_larpcode/web-models/status", "/_cathorizon/client-integrations", "/_larpcode/gateway") else "console_errors"
                        report[key].append({"path": path, "message": message.text[:200]})
                page.on("console", console)
                page.goto(origins[0] + "/_fixture/panels?kind=" + kind, wait_until="domcontentloaded")
                expect(page.locator('[data-cathorizon-update-panel] [data-action="refresh"]')).to_be_enabled()
                return context, page

            def run(name, work):
                nonlocal contexts_closed
                context = None
                try:
                    context, page = context_page("clients" if name.startswith("clients_") else "web")
                    evidence = work(context, page)
                    report["checks"].append({"name": name, "passed": True, "evidence": evidence})
                except Exception as error:
                    report["checks"].append({"name": name, "passed": False, "error": f"{type(error).__name__}: {str(error)[:900]}"})
                finally:
                    if context:
                        context.close(); contexts_closed += 1

            unicode_password = "fixture-caf\u00e9-\U0001f511"
            expected_basic = "Basic " + base64.b64encode(("opencode:" + unicode_password).encode("utf-8")).decode()

            def unicode_auth(context, page):
                observed = []
                def verify(route):
                    request = route.request
                    observed.append({"path": urllib.parse.urlsplit(request.url).path,
                        "method": request.method, "utf8_basic_matches": request.headers.get("authorization") == expected_basic})
                    return route.continue_()
                for path in ("/_larpcode/web-models/status", "/_cathorizon/client-integrations", "/_larpcode/gateway", "/_larpcode/ui-wallpaper", "/_larpcode/ui-state"):
                    context.route(origins[0] + path, verify)
                page.evaluate("""async password=>{
                    fixturePanel.dispose();
                    const mod=await import('/_assets/cathorizon-client-integrations.js');
                    window.unicodePanels=[mod.createWebModelsPanel(),mod.createClientIntegrationsPanel()];
                    for(const panel of unicodePanels){document.body.append(panel.element);panel.setContext({connection:{url:location.origin,password},active:true,language:'pt-BR'})}
                    const sync=mod.startUiPreferencesSync({url:location.origin,password});await sync.ready;
                    await mod.requestUiWallpaper({url:location.origin,password});
                    localStorage.setItem('theme','unicode-synthetic-preference');await sync.flush();sync.dispose();
                }""", unicode_password)
                expect(page.locator('[data-cathorizon-update-panel="clients"] input[type="password"]')).to_be_visible()
                assert len(observed) >= 6 and all(row["utf8_basic_matches"] for row in observed)
                assert any(row["path"] == "/_larpcode/ui-state" and row["method"] == "POST" for row in observed)
                return {"requests": observed, "credential": "synthetic non-ASCII, encoded as UTF-8 before Base64"}
            run("unicode_basic_all_new_request_builders", unicode_auth)

            def unicode_bootstrap(context, page):
                services[0].preference_auth = "cookie"
                services[0].preference_reads = []
                context.add_cookies([{"name": "fixture_ui_session", "value": "native-fixture-only", "url": origins[0], "httpOnly": True, "sameSite": "Strict"}])
                observed = []
                def verify(route):
                    observed.append(route.request.headers.get("authorization") == expected_basic)
                    route.continue_()
                context.route(origins[0] + "/_larpcode/ui-state", verify)
                token = base64.urlsafe_b64encode(("opencode:" + unicode_password).encode()).decode().rstrip("=")
                page.goto(origins[0] + "/settings?tab=appearance&auth_token=" + token, wait_until="domcontentloaded")
                expect(page.locator('[data-testid="settings-screen"]')).to_be_visible()
                expect(page.get_by_role("button", name="Abrir CatHorizon Studio")).to_be_visible()
                assert observed and all(observed) and services[0].preference_reads[0]["cookie_valid"]
                assert "auth_token=" not in page.url
                services[0].preference_auth = ""
                return {"unicode_url_credential": True, "utf8_header_matches": True, "cookie_valid": True, "real_source_entry_mounted": True}
            run("unicode_bootstrap_mount_cookie", unicode_bootstrap)

            def bootstrap_error(context, page):
                context.add_cookies([{"name": "fixture_ui_session", "value": "native-fixture-only", "url": origins[0], "httpOnly": True, "sameSite": "Strict"}])
                services[0].preference_auth = "cookie"
                services[0].preference_reads = []
                services[0].operations = []
                module = (ASSETS / "_assets/cathorizon-client-integrations.js").read_text(encoding="utf-8")
                injected = module.replace("export function startUiPreferencesSync(connection) {", "export function startUiPreferencesSync(connection) { throw Error('fixture synchronous sync failure');", 1)
                assert injected != module
                context.route(origins[0] + "/_assets/cathorizon-client-integrations.js", lambda route: route.fulfill(status=200, content_type="text/javascript", body=injected))
                started = time.monotonic()
                page.goto(origins[0] + "/settings?tab=appearance", wait_until="domcontentloaded")
                expect(page.locator('[data-testid="settings-screen"]')).to_be_visible()
                expect(page.get_by_role("button", name="Abrir CatHorizon Studio")).to_be_visible()
                assert time.monotonic() - started < 8
                assert page.evaluate("fetch('/_larpcode/ui-state').then(r=>r.ok)")
                assert services[0].preference_reads[-1]["cookie_valid"]
                assert not [row for row in services[0].operations if row["path"] == "/_larpcode/ui-state"]
                name = "review-bootstrap-sync-error-cookie.png"
                page.screenshot(path=str(output / name))
                report["screenshots"].append({"name": name, "sha256": hashlib.sha256((output / name).read_bytes()).hexdigest()})
                services[0].preference_auth = ""
                return {"synchronous_error_injected": True, "app_and_studio_mounted": True, "cookie_verified": True, "fallback_uploaded": False}
            run("bootstrap_sync_constructor_error_uses_cookie_fallback", bootstrap_error)

            def hidden_switch(kind, change):
                def work(context, page):
                    root = page.locator(f'[data-cathorizon-update-panel="{kind}"]')
                    if kind == "clients":
                        card = root.locator('[data-client-id="codex"]')
                        card.locator('[data-client-model]').select_option("ollama/fixture")
                        card.get_by_role("button", name="Revisar plano", exact=True).click()
                        expect(card.locator('[data-client-plan]')).to_be_visible()
                        expect(root.locator('input[type="password"]')).not_to_have_value("")
                    else:
                        expect(root.locator('[data-account-id="account-a"]')).to_be_visible()
                    target = origins[1] if change == "url" else origins[0]
                    wanted = "changed-synthetic-password" if change == "password" else FIXTURE_PASSWORD
                    page.evaluate("""({target,password})=>{
                        fixturePanel.setContext({...fixtureContext,active:false});
                        fixtureContext.connection.url=target;fixtureContext.connection.password=password;
                        fixturePanel.setContext({...fixtureContext,active:false});
                    }""", {"target": target, "password": wanted})
                    assert root.inner_text() == "" and root.locator("input,button,[data-client-plan],[data-account-id]").count() == 0
                    reads = []
                    def fail(route):
                        reads.append({"new_origin": route.request.url.startswith(target + "/"),
                            "new_password": route.request.headers.get("authorization") == "Basic " + base64.b64encode(("opencode:" + wanted).encode()).decode()})
                        route.fulfill(status=500, content_type="application/json", body='{"ok":false,"error":{"message":"new engine unavailable"}}')
                    endpoints = ["/_larpcode/web-models/status"] if kind == "web-models" else ["/_cathorizon/client-integrations", "/_larpcode/gateway"]
                    for endpoint in endpoints:
                        context.route(target + endpoint, fail)
                    page.evaluate("fixturePanel.setContext(fixtureContext)")
                    expect(root.locator('[data-update-message]')).to_contain_text("new engine unavailable")
                    assert root.locator('[data-account-id],input[type="password"],[data-client-plan],[data-action="select-account"],[data-action="sync"],[data-action="plan"]').count() == 0
                    assert reads and all(row["new_origin"] and row["new_password"] for row in reads)
                    return {"changed": change, "hidden_dom_cleared": True, "failed_reopen_has_no_old_actions_or_key": True, "new_connection_requests": len(reads)}
                return work
            for kind in ("web-models", "clients"):
                for change in ("url", "password"):
                    run(("clients_" if kind == "clients" else "web_") + "hidden_" + change + "_invalidates_cache", hidden_switch(kind, change))

            def stale_poll(fail_late):
                def work(context, page):
                    service = services[0]
                    service.web = web_status()
                    service.web["providers"][0]["loginWindowOpen"] = True
                    page.reload(wait_until="domcontentloaded")
                    row = page.locator('[data-account-id="account-b"]')
                    expect(row.get_by_role("button", name="Usar conta", exact=True)).to_be_enabled()
                    page.evaluate("""failLate=>{
                        const original=fetch;window.releaseStalePoll=null;
                        window.fetch=async(input,options)=>{
                            const path=new URL(typeof input==='string'?input:input.url||String(input),location.href).pathname;
                            const response=await original(input,options);
                            if(path==='/_larpcode/web-models/status'&&(!options?.method||options.method==='GET')&&!window.pollHeld){
                                window.pollHeld=true;const body=await response.text();
                                return await new Promise(resolve=>{window.releaseStalePoll=()=>resolve(new Response(failLate?JSON.stringify({ok:false,error:{message:'stale poll failure'}}):body,{status:failLate?500:200,headers:{'content-type':'application/json'}}))});
                            }
                            return response;
                        };
                    }""", fail_late)
                    page.wait_for_function("typeof releaseStalePoll==='function'", timeout=5000)
                    assert row.get_by_role("button", name="Usar conta", exact=True).is_enabled()
                    row.get_by_role("button", name="Usar conta", exact=True).click()
                    expect(row).to_have_attribute("data-active", "true")
                    page.evaluate("releaseStalePoll()")
                    page.wait_for_timeout(180)
                    expect(row).to_have_attribute("data-active", "true")
                    expect(page.locator('[data-update-message]')).not_to_have_attribute("data-error", "true")
                    assert page.locator('[data-account-id="account-a"][data-active="true"]').count() == 0
                    service.web["providers"][0]["loginWindowOpen"] = False
                    return {"late_get": "500" if fail_late else "old successful state", "mutation_wins": True,
                        "transport_ignored_abort_deliberately": True, "stale_error_shown": False}
                return work
            run("polling_old_success_cannot_overwrite_account_action", stale_poll(False))
            run("polling_old_failure_cannot_replace_success_message", stale_poll(True))
            browser.close()
    except Exception as error:
        report["fatal_error"] = f"{type(error).__name__}: {str(error)[:900]}"
    finally:
        for service, worker in zip(services, workers):
            service.preference_release.set(); service.status_release.set()
            service.shutdown(); service.server_close(); worker.join(timeout=5)
        report["inputs_after"] = identity()
        report["inputs_unchanged"] = report["inputs_before"] == report["inputs_after"]
        report["passed"] = sum(row["passed"] for row in report["checks"])
        report["failed"] = len(report["checks"]) - report["passed"]
        report["cleanup"] = {"contexts_closed": contexts_closed, "fixture_threads_stopped": all(not worker.is_alive() for worker in workers)}
        report["success"] = report["passed"] == 9 and not report.get("fatal_error") and report["inputs_unchanged"] and not any(report[key] for key in ("page_errors", "console_errors", "external_requests"))
        with (output / "result.json").open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2); stream.write("\n")
        print(json.dumps({"success": report["success"], "passed": report["passed"], "failed": report["failed"], "output": str(output)}))
    return int(not report["success"])


def main():
    from playwright.sync_api import expect, sync_playwright

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--bootstrap-only", action="store_true", help="Run only the focused UI startup checks")
    parser.add_argument("--review-fixes-only", action="store_true", help="Run only the three review findings and their focused variants")
    args = parser.parse_args()
    output = args.output or Path(tempfile.mkdtemp(prefix="cathorizon-070-update-ui-", dir=Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"))
    if args.output:
        output.mkdir(parents=True, exist_ok=False)
    if args.review_fixes_only:
        return review_fix_checks(output)
    if args.bootstrap_only:
        return bootstrap_checks(output)
    report = {"schema_version": 1, "version": "0.7.0", "scope": "Source modules and both source shells; isolated Playwright HTTP fixtures",
        "checks": [], "screenshots": [], "page_errors": [], "console_errors": [], "expected_http_errors": [], "external_requests": [],
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "personal_accounts": False, "model_inference": False}
    identity = lambda: {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in SUBJECTS}
    report["inputs_before"] = identity()
    service = Fixture()
    worker = threading.Thread(target=service.serve_forever, daemon=True)
    worker.start()
    origin = f"http://127.0.0.1:{service.server_port}"

    def check(name, work):
        try:
            evidence = work()
            report["checks"].append({"name": name, "passed": True, "evidence": evidence})
        except Exception as error:
            report["checks"].append({"name": name, "passed": False, "error": f"{type(error).__name__}: {str(error)[:900]}"})

    def shot(page, name):
        page.screenshot(path=str(output / name), full_page=True)
        report["screenshots"].append({"name": name, "sha256": hashlib.sha256((output / name).read_bytes()).hexdigest()})

    def last(action):
        rows = [r for r in service.operations if r["path"].endswith("/" + action)]
        assert rows, f"Missing operation: {action}"
        return rows[-1]["body"]

    browser = context = None
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])
            context = browser.new_context(locale="pt-BR", viewport={"width": 1280, "height": 1000}, service_workers="block")
            context.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")
            def guard(route):
                if route.request.url.startswith(origin + "/"):
                    return route.continue_()
                if route.request.url == "https://opencode.ai/changelog.json":
                    report.setdefault("local_fixture_responses", []).append("legacy_changelog_empty")
                    return route.fulfill(status=200, content_type="application/json", body="[]")
                report["external_requests"].append(route.request.url.split("/", 3)[2])
                report.setdefault("blocked_request_details", []).append({"url": route.request.url.split("?", 1)[0],
                    "resource": route.request.resource_type, "page": route.request.frame.url.split("?", 1)[0]})
                route.abort("blockedbyclient")
            context.route("**/*", guard)
            context.route_web_socket("**/*", lambda socket: socket.close(code=1008, reason="offline fixture"))
            page = context.new_page()
            page.set_default_timeout(6000)
            page.on("pageerror", lambda error: report["page_errors"].append(str(error)))
            def console(message):
                if message.type != "error":
                    return
                path = urllib.parse.urlsplit(message.location.get("url", "")).path
                expected = (path == "/_cathorizon/client-integrations/sync" and "409" in message.text
                    or path in ("/_larpcode/ui-state", "/_larpcode/ui-wallpaper") and "503" in message.text
                    or path == "/_larpcode/updates/download" and "502" in message.text)
                report["expected_http_errors" if expected else "console_errors"].append(message.text[:400])
            page.on("console", console)
            page.goto(origin + "/_fixture/panels", wait_until="domcontentloaded")
            panel = page.locator('[data-cathorizon-update-panel="web-models"]')
            expect(panel.locator('[data-account-id="account-a"]')).to_be_visible()

            def initial():
                assert service.operations == []
                expect(panel.locator('[data-account-id="account-a"]')).to_have_attribute("data-active", "true")
                expect(panel).not_to_contain_text("fixture-a@example.invalid")
                expect(panel).to_contain_text("Em espera")
                shot(page, "web-models-pool.png")
            check("opening_pool_is_read_only_and_masks_account_identity", initial)

            def select():
                row = panel.locator('[data-account-id="account-b"]')
                row.get_by_role("button", name="Usar conta", exact=True).click()
                expect(row).to_have_attribute("data-active", "true")
                assert last("select-account") == {"provider": "chatgpt", "accountId": "account-b"}
            check("selecting_an_account_sends_its_exact_provider_and_id", select)

            def browser_choice():
                with page.expect_response(lambda response: response.request.method == "POST" and response.url.endswith("/_larpcode/web-models/browser")) as response:
                    panel.locator("select").select_option("C:/fixture/chrome.exe")
                response.value.finished()
                expect(panel.locator("select")).to_have_value("C:/fixture/chrome.exe")
                expect(panel.locator("select")).to_be_enabled()
                assert last("browser") == {"path": "C:/fixture/chrome.exe"}
            check("browser_selection_uses_backend_paths", browser_choice)

            def cooldown():
                panel.locator('[data-account-id="account-b"]').get_by_role("button", name="Limpar espera local").click()
                expect(panel).to_contain_text("A quota do serviço continua valendo")
                assert last("reset-cooldown")["accountId"] == "account-b"
            check("cooldown_clear_keeps_upstream_quota_distinct", cooldown)

            def quota_failure():
                service.soft_failure = "refresh-quota"
                panel.locator('[data-account-id="account-a"]').get_by_role("button", name="Consultar cota").click()
                expect(panel.locator('[data-update-message]')).to_contain_text("Fixture logical failure")
                expect(panel.locator('[data-update-message]')).to_have_attribute("data-error", "true")
                service.soft_failure = ""
            check("http_200_with_ok_false_is_visible_failure", quota_failure)

            def removal():
                before = len(service.operations)
                panel.locator('[data-account-id="account-a"]').get_by_role("button", name="Remover", exact=True).click()
                expect(panel.get_by_role("button", name="Confirmar remoção", exact=True)).to_be_visible()
                assert len(service.operations) == before
                panel.get_by_role("button", name="Cancelar", exact=True).click()
                assert len(service.operations) == before
            check("destructive_account_removal_requires_explicit_confirmation", removal)

            def add_login():
                card = panel.locator('[data-web-provider="claude"]')
                card.get_by_role("button", name="Adicionar conta", exact=True).click()
                expect(card.get_by_role("button", name="Verificar", exact=True)).to_be_visible()
                assert last("login") == {"provider": "claude", "addNew": True}
            check("adding_account_is_explicit_and_opens_its_own_controls", add_login)

            def mobile():
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                shot(page, "web-models-mobile.png")
                page.set_viewport_size({"width": 1280, "height": 1000})
            check("pool_controls_fit_mobile_without_horizontal_overflow", mobile)

            def stop_poll():
                page.evaluate("fixturePanel.setContext({...fixtureContext,active:false})")
                reads = service.status_reads
                page.wait_for_timeout(1700)
                assert service.status_reads == reads
            check("leaving_panel_cancels_account_polling", stop_poll)

            def legacy():
                service.web = web_status()
                service.web.pop("availableBrowsers")
                for provider in service.web["providers"]:
                    provider.pop("accounts", None)
                page.reload(wait_until="domcontentloaded")
                expect(panel).to_contain_text("Modo compatível")
                expect(panel.locator('[data-action="select-account"]')).to_have_count(0)
                before = len(service.operations)
                panel.locator('[data-web-provider="claude"]').get_by_role("button", name="Conectar conta").click()
                expect(panel).to_contain_text("Janela de login solicitada")
                assert last("login") == {"provider": "claude"}
                assert len(service.operations) == before + 1
            check("legacy_status_keeps_existing_single_account_contract", legacy)

            def preference_sync():
                page.evaluate("""async()=>{
                    localStorage.setItem('gambiarra.lite_mode','0');
                    localStorage.setItem('cathorizon.studio.state.v1',JSON.stringify({mascot:{enabled:false}}));
                    localStorage.setItem('auth_token','fixture-private-value');
                    window.preferenceSync=startFixtureSync();await preferenceSync.ready;
                }""")
                assert page.evaluate("localStorage.getItem('gambiarra.lite_mode')") == "0"
                assert page.evaluate("localStorage.getItem('theme')") == "fixture-remote"
                page.evaluate("localStorage.setItem('theme','fixture-new');preferenceSync.flush()")
                page.wait_for_function("fetch('/_larpcode/ui-state').then(r=>r.json()).then(r=>r.state.theme==='fixture-new')")
                body = last("ui-state")["state"]
                assert "auth_token" not in body and "cathorizon.studio.state.v1" not in body
                page.evaluate("localStorage.removeItem('theme');preferenceSync.flush()")
                page.wait_for_function("fetch('/_larpcode/ui-state').then(r=>r.json()).then(r=>!('theme' in r.state))")
                assert last("ui-state")["state"]["theme"] is None
                page.evaluate("preferenceSync.dispose()")
            check("preferences_preserve_local_off_exclude_secrets_and_sync_deletions", preference_sync)

            def preference_race_and_retry():
                service.delay_preferences = True
                service.preference_started.clear(); service.preference_release.clear()
                service.preferences["theme"] = "fixture-remote-stale"
                with page.expect_request(lambda r: r.method == "GET" and r.url.endswith("/_larpcode/ui-state")):
                    page.evaluate("localStorage.setItem('theme','fixture-existing');window.preferenceSync=startFixtureSync()")
                page.evaluate("localStorage.removeItem('theme')")
                service.preference_release.set(); service.delay_preferences = False
                page.evaluate("preferenceSync.ready")
                assert page.evaluate("localStorage.getItem('theme')") is None, "Hydration restored a locally removed value"
                service.preference_failure = True
                with page.expect_response(lambda r: r.request.method == "POST" and r.url.endswith("/_larpcode/ui-state")) as saved:
                    page.evaluate("async()=>{localStorage.setItem('theme','fixture-retry');await preferenceSync.flush()}")
                assert saved.value.status == 503
                assert service.preferences["theme"] == "fixture-remote-stale", "Failed save changed server fixture state"
                service.preference_failure = False
                page.evaluate("async()=>await preferenceSync.flush()")
                assert service.preferences["theme"] == "fixture-retry", "Retry did not save the current local value"
                page.evaluate("preferenceSync.dispose()")
            check("hydration_respects_removal_during_request_and_retries_failed_save", preference_race_and_retry)

            def stale_account_status():
                service.web = web_status()
                service.delay_status = True
                service.status_started.clear(); service.status_release.clear()
                try:
                    with page.expect_request(lambda r: r.method == "GET" and r.url.endswith("/_larpcode/web-models/status")):
                        page.reload(wait_until="domcontentloaded")
                    page.evaluate("fixturePanel.setContext({...fixtureContext,active:false})")
                    service.status_release.set(); service.delay_status = False
                    page.wait_for_timeout(150)
                    expect(panel.locator('[data-account-id]')).to_have_count(0)
                    page.evaluate("fixturePanel.setContext(fixtureContext)")
                    expect(panel.locator('[data-account-id=\"account-a\"]')).to_be_visible()
                finally:
                    service.status_release.set(); service.delay_status = False
            check("leaving_panel_rejects_delayed_account_response", stale_account_status)

            def clients_read_only():
                before = len(service.operations)
                page.goto(origin + "/_fixture/panels?kind=clients", wait_until="domcontentloaded")
                clients = page.locator('[data-cathorizon-update-panel="clients"]')
                expect(clients.locator('[data-client-id="codex"]')).to_be_visible()
                expect(clients.locator('input[type="password"]')).to_have_value("cathorizon-fixture-key-never-a-real-credential")
                expect(clients.locator('[data-client-id="codex"] [data-action="plan"]')).to_be_disabled()
                assert len(service.operations) == before
                assert "cathorizon-fixture-key" not in clients.inner_text()
                shot(page, "client-integrations.png")
            check("client_status_is_read_only_and_gateway_key_is_masked", clients_read_only)

            def review_and_export():
                card = page.locator('[data-client-id="codex"]')
                card.locator('[data-client-model]').select_option("ollama/fixture")
                before = len(service.operations)
                card.get_by_role("button", name="Revisar plano", exact=True).click()
                expect(card.locator('[data-client-plan]')).to_be_visible()
                assert len(service.operations) == before + 1
                assert last("plan") == {"clientId": "codex", "operation": "configure", "model": "ollama/fixture"}
                expect(card.get_by_role("button", name="Aplicar configuração", exact=True)).to_be_disabled()
                card.get_by_label(re.compile("Revisei o plano de Codex")).check()
                with page.expect_download() as pending_download:
                    card.get_by_role("button", name="Exportar configuração", exact=True).click()
                download = pending_download.value
                download.save_as(str(output / "fixture-export.json"))
                data = json.loads((output / "fixture-export.json").read_bytes())
                assert data["apiKey"] == "<CATHORIZON_GATEWAY_KEY>"
                assert last("export")["includeCredential"] is False and last("export")["confirm"] is True
                assert service.clients["clients"][1]["configured"] is False
                shot(page, "client-reviewed-plan.png")
            check("review_requires_model_and_export_requires_plan_consent_without_key_by_default", review_and_export)

            def stale_plan():
                card = page.locator('[data-client-id="codex"]')
                card.locator('[data-client-model]').select_option("ollama/other")
                expect(card.locator('[data-client-plan]')).to_have_count(0)
                card.get_by_role("button", name="Revisar plano", exact=True).click()
                card.get_by_label(re.compile("Revisei o plano de Codex")).check()
                service.action_failure = "sync"
                card.get_by_role("button", name="Aplicar configuração", exact=True).click()
                expect(page.locator('[data-update-message]')).to_contain_text("Fixture rejected operation")
                expect(card.locator('[data-client-plan]')).to_have_count(0)
                assert service.clients["clients"][1]["configured"] is False
                service.action_failure = ""
            check("model_change_invalidates_plan_and_sync_failure_requires_new_review", stale_plan)

            def apply_restore():
                card = page.locator('[data-client-id="codex"]')
                card.get_by_role("button", name="Revisar plano", exact=True).click()
                card.get_by_label(re.compile("Revisei o plano de Codex")).check()
                card.get_by_role("button", name="Aplicar configuração", exact=True).click()
                expect(card).to_contain_text("Configurado localmente")
                assert last("sync")["clientId"] == "codex" and last("sync")["confirm"] is True
                assert "model" not in last("sync") and "apiKey" not in last("sync")
                card.get_by_label("Operação", exact=True).select_option("restore")
                card.get_by_role("button", name="Revisar plano", exact=True).click()
                expect(card.get_by_role("button", name="Restaurar configuração", exact=True)).to_be_disabled()
                assert service.clients["clients"][1]["configured"] is True
                card.get_by_label(re.compile("Revisei o plano de Codex")).check()
                card.get_by_role("button", name="Restaurar configuração", exact=True).click()
                expect(page.locator('[data-update-message]')).to_contain_text("Configuração anterior restaurada")
                assert service.clients["clients"][1]["configured"] is False
            check("apply_and_restore_each_require_their_own_confirmed_client_plan", apply_restore)

            def manual_only():
                card = page.locator('[data-client-id="cursor"]')
                card.locator('[data-client-model]').select_option("ollama/fixture")
                card.get_by_role("button", name="Revisar plano", exact=True).click()
                expect(card.locator('[data-client-plan]')).to_be_visible()
                expect(card.locator('[data-action="sync"]')).to_have_count(0)
                expect(card).to_contain_text("Arquivo de exportação manual")
                shot(page, "manual-client-plan.png")
            check("cursor_and_antigravity_have_manual_export_without_native_apply", manual_only)

            def source_shell(alternative=False):
                service.alternative = alternative
                service.web = web_status()
                page.goto(origin + "/settings?tab=providers", wait_until="domcontentloaded", timeout=20000)
                page.get_by_role("tab", name="Web Models", exact=True).click()
                expect(page.locator('[data-cathorizon-update-panel="web-models"] [data-account-id="account-a"]')).to_be_visible()
                shot(page, "alternative-shell-pool.png" if alternative else "primary-shell-pool.png")
                page.get_by_role("tab", name="Integrações de clientes", exact=True).click()
                expect(page.locator('[data-cathorizon-update-panel="clients"] input[type="password"]')).to_be_visible()
                page.get_by_role("tab", name="Provedores", exact=True).click()
                expect(page.locator('[data-cathorizon-update-panel="clients"]')).to_be_hidden()
            check("primary_shell_navigates_new_panels_and_returns_to_provider_editor", lambda: source_shell(False))
            check("alternative_shell_navigates_new_panels_without_shared_registry_edits", lambda: source_shell(True))

            def inherited_wallpaper():
                service.alternative = False
                service.wallpaper = WALLPAPER
                page.evaluate("localStorage.setItem('gambiarracode:custom-theme',JSON.stringify({backgroundMode:'image'}))")
                page.goto(origin + "/settings?tab=appearance", wait_until="domcontentloaded", timeout=20000)
                preview = page.locator(".gb-ap-wallpaper-thumb")
                expect(preview).to_be_visible()
                page.wait_for_function("document.querySelector('.gb-ap-wallpaper-thumb')?.complete")
                assert service.wallpaper_operations == []
                with page.expect_response(lambda r: r.request.method == "POST" and r.url.endswith("/_larpcode/ui-wallpaper")):
                    page.locator('.gb-ap-wallpaper-box input[type="file"]').set_input_files({"name": "fixture.png", "mimeType": "image/png", "buffer": WALLPAPER})
                expect(page.get_by_role("button", name="Trocar imagem", exact=True)).to_be_enabled()
                assert service.wallpaper == WALLPAPER
                shot(page, "inherited-wallpaper.png")
                service.wallpaper_failure = True
                page.locator(".gb-ap-wallpaper-box").get_by_role("button", name="Remover", exact=True).click()
                expect(page.locator(".settings-panel[data-selected]")).to_contain_text("Fixture wallpaper delete failure")
                expect(preview).to_be_visible()
                assert service.wallpaper == WALLPAPER
                service.wallpaper_failure = False
                page.locator(".gb-ap-wallpaper-box").get_by_role("button", name="Remover", exact=True).click()
                expect(preview).to_have_count(0)
                assert service.wallpaper == b""
                assert service.studio_state["wallpaper"]["enabled"] is False
            check("inherited_wallpaper_restores_uploads_and_preserves_local_image_on_delete_failure", inherited_wallpaper)

            def open_updates():
                page.get_by_role("button", name="Abrir CatHorizon Studio", exact=True).click()
                page.get_by_role("tab", name="Sistema, Gateway & Updates", exact=True).click()
                expect(page.locator('[data-cathorizon-updates]')).to_contain_text("Nenhuma verificação concluída")
                assert service.update_operations == []
                page.evaluate("""()=>{
                    window.fixtureInstallers=[];window.fixtureReleaseLinks=[];
                    window.__CATHORIZON_NATIVE__={
                        launchVerifiedInstaller:async version=>{fixtureInstallers.push(version)},
                        openExternal:async url=>{fixtureReleaseLinks.push(url)}
                    };
                }""")
            check("opening_updater_reads_local_status_without_check_download_or_install", open_updates)

            update = page.locator('[data-cathorizon-updates]')
            def retry_check():
                service.update_check_failure = True
                update.get_by_role("button", name="Verificar Atualizações", exact=True).click()
                expect(update.get_by_role("alert")).to_contain_text("Fixture update check failed")
                expect(update.get_by_role("button", name="Tentar novamente", exact=True)).to_be_visible()
                count = len(service.update_operations)
                page.wait_for_timeout(1600)
                assert len(service.update_operations) == count
                shot(page, "updater-check-error.png")
                service.update_check_failure = False
                update.get_by_role("button", name="Tentar novamente", exact=True).click()
                notice = page.get_by_role("dialog", name="Atualização CatHorizon 0.8.0", exact=True)
                expect(notice).to_be_visible()
                shot(page, "updater-available-notice.png")
                notice.get_by_role("button", name="Adiar v0.8.0", exact=True).click()
                expect(notice).to_have_count(0)
                expect(update.locator('[data-update-deferred="0.8.0"]')).to_be_visible()
                expect(update.get_by_role("button", name="Baixar & Verificar SHA-256", exact=True)).to_be_visible()
                assert page.evaluate("localStorage.getItem('cathorizon.update.dismissed.v1')") == "0.8.0"
            check("failed_update_check_retries_only_on_click_and_defers_exact_version", retry_check)

            def defer_survives_reload():
                page.reload(wait_until="domcontentloaded")
                page.get_by_role("button", name="Abrir CatHorizon Studio", exact=True).click()
                page.get_by_role("tab", name="Sistema, Gateway & Updates", exact=True).click()
                expect(update.locator('[data-update-deferred="0.8.0"]')).to_be_visible()
                expect(page.locator('.ch-st-update-dialog[open]')).to_have_count(0)
                expect(update.get_by_role("link", name="Abrir release", exact=True)).to_be_visible()
                assert not any(path.endswith("/download") for path in service.update_operations)
                service.updates.update(latestVersion="0.9.0", releaseUrl="https://github.com/Drakksz/CatHorizon/releases/tag/v0.9.0")
                update.get_by_role("button", name="Verificar Atualizações", exact=True).click()
                notice = page.get_by_role("dialog", name="Atualização CatHorizon 0.9.0", exact=True)
                expect(notice).to_be_visible()
                notice.get_by_role("button", name="Ver opções", exact=True).click()
                page.evaluate("""()=>{
                    window.fixtureInstallers=[];window.fixtureReleaseLinks=[];
                    window.__CATHORIZON_NATIVE__={launchVerifiedInstaller:async version=>{fixtureInstallers.push(version)},
                        openExternal:async url=>{fixtureReleaseLinks.push(url)}};
                }""")
            check("defer_survives_reload_keeps_support_and_does_not_hide_new_version", defer_survives_reload)

            def retry_download():
                service.update_download_failure = True
                update.get_by_role("button", name="Baixar & Verificar SHA-256", exact=True).click()
                expect(update.get_by_role("alert")).to_contain_text("Fixture update download failed")
                count = len(service.update_operations)
                page.wait_for_timeout(400)
                assert len(service.update_operations) == count
                assert page.evaluate("fixtureInstallers") == []
                shot(page, "updater-download-error.png")
                service.update_download_failure = False
                service.update_unverified = True
                update.get_by_role("button", name="Tentar novamente", exact=True).click()
                expect(update.get_by_role("alert")).to_contain_text("não confirmou um instalador verificado")
                expect(update.get_by_role("button", name="Executar Instalador Verificado", exact=True)).to_have_count(0)
                service.update_unverified = False
                update.get_by_role("button", name="Tentar novamente", exact=True).click()
                expect(update.get_by_role("button", name="Executar Instalador Verificado", exact=True)).to_be_visible()
                expect(update).to_contain_text("Setup verificado pronto para instalar")
                update.locator('[data-update-result]').scroll_into_view_if_needed()
                assert page.evaluate("fixtureInstallers") == []
                update.get_by_role("button", name="Executar Instalador Verificado", exact=True).click()
                expect(update).to_contain_text("Instalador verificado iniciado")
                assert page.evaluate("fixtureInstallers") == ["0.9.0"]
                shot(page, "updater-verified-fixture.png")
            check("download_failure_is_explicit_and_install_requires_verified_metadata_and_click", retry_download)

            def release_url():
                update.get_by_role("link", name="Abrir release", exact=True).click()
                expect(update).to_contain_text("Download manual pela release não verifica SHA-256 no CatHorizon")
                assert page.evaluate("fixtureReleaseLinks") == ["https://github.com/Drakksz/CatHorizon/releases/tag/v0.9.0"]
                service.updates["releaseUrl"] = "https://github.com.evil.invalid/Drakksz/CatHorizon/releases/tag/v0.9.0"
                update.get_by_role("button", name="Verificar Atualizações", exact=True).click()
                expect(update.get_by_role("link", name="Abrir release", exact=True)).to_have_count(0)
                assert page.evaluate("fixtureReleaseLinks") == ["https://github.com/Drakksz/CatHorizon/releases/tag/v0.9.0"]
                assert service.studio_writes == []
            check("manual_release_link_is_pinned_and_never_claims_sha_verification", release_url)
    except Exception as error:
        report["fatal_error"] = f"{type(error).__name__}: {str(error)[:1500]}"
    finally:
        service.status_release.set(); service.preference_release.set()
        if context:
            try:
                context.close()
            except Exception:
                pass  # Exiting sync_playwright already closes owned browser contexts.
        if browser:
            try:
                browser.close()
            except Exception:
                pass
        service.shutdown(); service.server_close(); worker.join(timeout=5)
        report["inputs_after"] = identity()
        report["inputs_unchanged"] = report["inputs_before"] == report["inputs_after"]
        report["operations"] = service.operations
        report["wallpaper_operations"] = service.wallpaper_operations
        report["update_operations"] = service.update_operations
        report["cleanup"] = {"server_thread_stopped": not worker.is_alive(), "isolated_browser_owned_by_playwright": True}
        report["passed"] = sum(row["passed"] for row in report["checks"])
        report["failed"] = len(report["checks"]) - report["passed"]
        report["success"] = not report.get("fatal_error") and report["failed"] == 0 and not report["page_errors"] and not report["console_errors"] and not report["external_requests"] and report["inputs_unchanged"]
        with (output / "result.json").open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=False, indent=2)
            stream.write("\n")
        print(json.dumps({"success": report["success"], "passed": report["passed"], "failed": report["failed"], "page_errors": report["page_errors"][:3], "fatal_error": report.get("fatal_error"), "output": str(output)}))
    return int(not report["success"])


if __name__ == "__main__":
    raise SystemExit(main())
