#!/usr/bin/env python3
"""Exercise real access-panel assets against a local API fixture in a dedicated headless browser."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import json
import os
import tempfile

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).absolute().parents[1]
ASSETS = ROOT / "source/packages/v5-web/assets"
OUTPUT = Path(tempfile.mkdtemp(prefix="cathorizon-access-ui-", dir=Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"))
state = {"profile": None, "session": None}
writes = []


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def respond(self, body, content_type="application/json"):
        data = body if isinstance(body, bytes) else json.dumps(body).encode()
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        route = urlsplit(self.path).path
        if route == "/api/permission/access":
            self.respond({"data": {**state, "effective": state["session"] or state["profile"], "source": "session" if state["session"] else "profile" if state["profile"] else "existing"}})
        elif route in ("/_assets/cathorizon-access.js", "/_assets/cathorizon-access.css"):
            self.respond((ASSETS / route[1:]).read_bytes(), "text/javascript" if route.endswith(".js") else "text/css")
        else:
            self.respond(b'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Private access fixture</title><link rel="stylesheet" href="/_assets/cathorizon-access.css"><body style="background:#111;color:white;font-family:system-ui"><h1>Fixture local CatHorizon</h1><button type="button" id="access-trigger">Acesso</button><script defer src="/_assets/cathorizon-access.js"></script><script>addEventListener("DOMContentLoaded",()=>document.getElementById("access-trigger").onclick=()=>window.__CATHORIZON_ACCESS__?.open())</script></body></html>', "text/html; charset=utf-8")

    def do_PATCH(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        assert body["confirmed"] is True
        assert body["scope"] in ("profile", "session")
        assert body["preset"] in (None, "full", "partial", "ask", "blocked")
        writes.append(body)
        state[body["scope"]] = body["preset"]
        self.do_GET()


server = ThreadingHTTPServer(("127.0.0.1", 0), Fixture)
Thread(target=server.serve_forever, daemon=True).start()
origin = f"http://127.0.0.1:{server.server_port}"
checks, errors = [], []
report = {"success": False, "scope": "real assets with local mocked API; not installed app", "checks": checks, "output": str(OUTPUT)}


def check(name, value):
    assert value, name
    checks.append(name)


try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="msedge", headless=True)
        try:
            context = browser.new_context(viewport={"width": 900, "height": 900})
            context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin + "/") else route.abort())
            page = context.new_page()
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(origin + "/session/ses_access_fixture")
            page.get_by_role("button", name="Acesso", exact=True).click()
            page.locator("#cathorizon-access-status").filter(has_text="Atual:").wait_for()
            check("opening the panel never writes or selects a stronger preset", writes == [] and page.locator('input[name="cathorizon-access-preset"]:checked').input_value() == "")
            check("session is detected from the route", "ses_access_fixture" in page.locator(".cathorizon-access-context").inner_text())
            check("save requires explicit confirmation", page.get_by_role("button", name="Salvar acesso").is_disabled())
            page.locator('input[value="full"]').check()
            check("selecting full access still requires confirmation", page.get_by_role("button", name="Salvar acesso").is_disabled())
            page.locator("#cathorizon-access-confirm").check()
            page.get_by_role("button", name="Salvar acesso").click()
            page.get_by_text("Acesso salvo. Regras manuais e aprovações anteriores preservadas.").wait_for()
            check("profile preset is saved through the canonical endpoint", writes[-1] == {"scope": "profile", "preset": "full", "sessionID": "ses_access_fixture", "confirmed": True})
            page.get_by_role("button", name="Fechar", exact=True).click()
            page.get_by_role("button", name="Acesso", exact=True).click()
            page.locator("#cathorizon-access-status").filter(has_text="Atual:").wait_for()
            check("reopening reads the persisted profile selection", page.locator('input[value="full"]').is_checked())
            page.locator("#cathorizon-access-scope").select_option("session")
            for mode in ("partial", "ask", "blocked"):
                page.locator(f'input[value="{mode}"]').check()
                page.locator("#cathorizon-access-confirm").check()
                page.get_by_role("button", name="Salvar acesso").click()
                page.wait_for_function("document.getElementById('cathorizon-access-confirm').checked === false")
                check(f"session preset {mode} uses explicit confirmation", writes[-1]["scope"] == "session" and writes[-1]["preset"] == mode)
            check("blocked session does not overwrite profile choice", state == {"profile": "full", "session": "blocked"})
            page.screenshot(path=str(OUTPUT / "access-panel-desktop.png"))
            page.set_viewport_size({"width": 390, "height": 844})
            check("panel fits a narrow viewport", page.locator("dialog").evaluate("node => { const r=node.getBoundingClientRect();return r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight }") )
            page.screenshot(path=str(OUTPUT / "access-panel-mobile.png"))
            page.get_by_role("button", name="Fechar", exact=True).click()
            page.goto(origin + "/")
            page.get_by_role("button", name="Acesso", exact=True).click()
            page.locator("#cathorizon-access-status").filter(has_text="Atual:").wait_for()
            report["without_session"] = page.evaluate("({url:location.href, context:document.querySelector('.cathorizon-access-context').textContent, scope:document.getElementById('cathorizon-access-scope').outerHTML})")
            check("session choice is disabled without an explicit session", page.locator('#cathorizon-access-scope option[value="session"]').evaluate("node => node.disabled === true"))
            check("no JavaScript errors", errors == [])
            report["success"] = True
        finally:
            browser.close()
except Exception as error:
    report["error"] = str(error)
finally:
    server.shutdown()
    server.server_close()
    report.update({"writes": writes, "page_errors": errors, "external_requests_forwarded": 0, "browser_closed": True})
    (OUTPUT / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(json.dumps(report, ensure_ascii=False))
raise SystemExit(0 if report["success"] else 1)
