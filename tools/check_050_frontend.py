#!/usr/bin/env python3
"""Exercise the 0.5.0 usage counter, analytics panel and composer controls.

The default uses disposable local HTTP fixtures and a temporary screenshot
directory. It does not build, install, call a model, or use a product profile.
The report path is created exclusively so an old evidence file cannot be
silently replaced.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
import hashlib
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import threading
import time
import urllib.parse

import check_040_menus as menus


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "source/packages/v5-web/assets"
DEFAULT_REPORT = ROOT / "analysis/release-0.5.0-usage-frontend.json"

SESSION_ID = "ses_usage_fixture"
OTHER_SESSION_ID = "ses_usage_other"
SLOW_SESSION_ID = "ses_usage_slow"
UNKNOWN_SESSION_ID = "ses_usage_unknown"
RECOVERY_SESSION_ID = "ses_usage_recovery"
BUSY_SESSION_ID = "ses_usage_busy"
EMPTY_SESSION_ID = "ses_usage_empty_range"
SESSION_TITLES = {
    SESSION_ID: "Uso fixture",
    OTHER_SESSION_ID: "Outra sessão",
    SLOW_SESSION_ID: "Resposta antiga",
    UNKNOWN_SESSION_ID: "Dados desconhecidos",
    RECOVERY_SESSION_ID: "Sessão recuperada",
    BUSY_SESSION_ID: "Sessão executando",
    EMPTY_SESSION_ID: "Sessão nova sem intervalo",
}

SESSION_TOKENS = {
    "input": 1200,
    "output": 350,
    "reasoning": 80,
    "cache": {"read": 240, "write": 40},
}
LIVE_TOKENS = {
    "input": 1600,
    "output": 500,
    "reasoning": 110,
    "cache": {"read": 250, "write": 50},
}
LAST_STEP_TOKENS = {
    "input": 100,
    "output": 50,
    "reasoning": 10,
    "cache": {"read": 20, "write": 5},
}


def token_total(tokens: dict) -> int:
    cache = tokens.get("cache") or {}
    return sum(
        int(tokens.get(key) or 0)
        for key in ("input", "output", "reasoning")
    ) + int(cache.get("read") or 0) + int(cache.get("write") or 0)


def iso_ms(value: datetime) -> str:
    return value.isoformat(timespec="milliseconds").replace("+00:00", "Z")


def fixture_session(session_id: str, *, tokens: dict | None = SESSION_TOKENS, title: str | None = None,
                    busy: bool = False, model: bool = True) -> dict:
    now = datetime.now(timezone.utc)
    created = now - timedelta(minutes=2)
    updated = now - timedelta(milliseconds=250)
    busy_at = now - timedelta(seconds=2 if busy else 8)
    idle_at = now - timedelta(seconds=1 if not busy else 12)
    data = {
        "id": session_id,
        "projectID": "global",
        "title": title or "Uso fixture",
        "cost": 0.015,
        "tokens": tokens,
        "time": {
            "created": iso_ms(created),
            "updated": iso_ms(updated),
            "busy": iso_ms(busy_at),
            "idle": iso_ms(idle_at),
        },
        "location": {"directory": "C:/fixture/usage"},
    }
    if model:
        # 0.5.0 browser wire: provider identity is model.provider.id.
        data["model"] = {"provider": {"id": "fixture"}, "id": "fixture-model"}
    return data


def fixture_context() -> list[dict]:
    return [
        {"type": "user", "content": [{"type": "text", "text": "fixture prompt"}]},
        {
            "type": "assistant",
            "model": {"provider": {"id": "fixture"}, "id": "fixture-model"},
            "tokens": LAST_STEP_TOKENS,
            "content": [{"type": "text", "text": "last fixture step"}],
        },
    ]


def analytics_fixture() -> dict:
    today = datetime.now(timezone.utc).date()
    heatmap = []
    for offset in range(83, -1, -1):
        day = today - timedelta(days=offset)
        tokens = 3000 if offset == 0 else 0
        heatmap.append({
            "date": day.isoformat(),
            "tokens": tokens,
            "messages": 2 if tokens else 0,
            "level": 4 if tokens else 0,
        })
    return {
        "ok": True,
        "days": 84,
        "totals": {
            "input": 10000,
            "output": 4000,
            "reasoning": 1000,
            "cacheRead": 2000,
            "cacheWrite": 500,
            "total": 17500,
            "messages": 7,
            "sessions": 3,
            "books": 0.1,
            "cacheHitPct": 20,
            "avgTps": 42.5,
            "avgTtftMs": 700,
            "todayTokens": 3000,
            "weekTokens": 9000,
        },
        "streak": {"current": 3, "best": 5, "activeDays": 12},
        "heatmap": heatmap,
        "models": [{
            "id": "fixture-model",
            "provider": "fixture",
            "input": 10000,
            "output": 4000,
            "reasoning": 1000,
            "total": 17500,
            "messages": 7,
            "pct": 100,
            "avgTps": 42.5,
            "cacheHitPct": 20,
        }],
    }


class FrontendHandler(menus.Handler):
    def reply(self, value, status=200, content_type="application/json"):
        # The inherited fixture omitted charset, which made UTF-8 UI strings
        # render as replacement characters in screenshots.
        if (content_type.startswith("text/") or content_type == "application/json") and "charset=" not in content_type:
            content_type = f"{content_type}; charset=utf-8"
        return super().reply(value, status, content_type)

    def _session(self, session_id: str) -> dict:
        value = dict(self.server.sessions[session_id])
        if session_id == SLOW_SESSION_ID:
            # Short delay creates a deterministic stale-response race without
            # adding a long sleep to the harness.
            time.sleep(0.25)
        if session_id == SESSION_ID and self.server.live_mode:
            value.update(tokens=LIVE_TOKENS, title="Uso fixture atualizado")
        return value

    def do_GET(self):
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        self.server.requests.append(("GET", path))

        # The app loads persisted sessions from its API and mounts its own
        # /server/:serverKey/session/:id route. Never replace a Session provider
        # or set only the URL while leaving a new-session adapter mounted.
        if path == "/api/event":
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            try:
                self.wfile.write(b'data: {"id":"evt_fixture_connected","type":"server.connected","data":{}}\n\n')
                self.wfile.flush()
                while not self.server.stopping.wait(1):
                    self.wfile.write(b": fixture heartbeat\n\n")
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                pass
            return
        if path == "/api/session":
            return self.reply({"data": list(self.server.sessions.values()), "cursor": {}})
        if path == "/api/session/active":
            return self.reply({"data": {}})
        if path == "/_larpcode/images/chats":
            return self.reply({"data": []})
        if path == "/api/experimental/session/stats":
            # This endpoint is a period aggregate, never a session total.
            query = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
            start, end = query.get("from", [None])[0], query.get("to", [None])[0]
            invalid = start is not None and end is not None and int(start) >= int(end)
            self.server.stats_requests.append({"from": start, "to": end, "status": 400 if invalid else 200})
            if invalid:
                return self.reply({"error": {"message": "Stats range must end after it starts"}}, 400)
            return self.reply({"data": {"tokens": LIVE_TOKENS, "cost": 0.02, "steps": 2, "prompts": 1, "models": []}})
        if path == "/_larpcode/studio/state":
            return self.reply({"ok": True, "state": self.server.studio_state})
        match = re.fullmatch(r"/api/session/(ses_[A-Za-z0-9_-]+)/(message|inbox|permission|form|children|diff|todo)", path)
        if match:
            kind = match[2]
            return self.reply({"data": [], "cursor": {}} if kind in ("message", "inbox") else {"data": []})

        if path.startswith("/api/session/") and path.endswith("/context"):
            session_id = path.split("/")[3]
            if session_id in (UNKNOWN_SESSION_ID, EMPTY_SESSION_ID):
                return self.reply({"data": []})
            return self.reply({"data": fixture_context()})

        if path.startswith("/api/session/"):
            session_id = path.rsplit("/", 1)[-1]
            if not re.fullmatch(r"ses_[A-Za-z0-9_-]+", session_id):
                return self.reply({"error": "invalid session"}, 400)
            if session_id == RECOVERY_SESSION_ID and self.server.recovery_failures:
                return self.reply({"error": "Fixture recovery failure"}, 503)
            data = self._session(session_id)
            return self.reply({"data": data})

        if path == "/api/model":
            return self.reply({"data": [{"provider": {"id": "fixture"}, "id": "fixture-model", "limit": {"context": 8192}}]})
        if path == "/api/model/default":
            return self.reply({"data": {"provider": {"id": "fixture"}, "id": "fixture-model", "limit": {"context": 8192}}})
        if path == "/api/location":
            return self.reply({"directory": "C:/fixture/usage", "project": {"id": "global", "directory": "C:/fixture/usage", "canonical": "C:/fixture/usage"}})
        if path == "/api/project":
            return self.reply([{"id": "global", "canonical": "C:/fixture/usage", "name": "Usage QA", "time": {"created": 1, "updated": 1, "active": 1}, "sandboxes": []}])
        if path == "/api/rpc/opencode.goal/get":
            return self.reply({"data": None})
        if path == "/_larpcode/usage/analytics":
            self.server.analytics_calls += 1
            return self.reply(analytics_fixture())
        if path == "/_fixture/live":
            self.server.live_mode = True
            return self.reply({"ok": True})
        if path in {"/_larpcode/claude/status", "/_larpcode/claude/usage", "/_larpcode/sessions/recent"}:
            return self.reply({"ok": False, "data": None})
        if path == "/api/permission/access":
            return self.reply({"data": {"profile": None, "session": None, "effective": "ask"}})
        if path == "/_larpcode/jb-repository/panel":
            return self.reply(b"<!doctype html><meta charset=utf-8><title>Fixture library</title><p>Local panel fixture</p>", content_type="text/html")
        return super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == "/api/rpc/opencode.goal/get":
            self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 65536))
            return self.reply({"data": None})
        if re.fullmatch(r"/api/session/ses_[A-Za-z0-9_-]+/(compact|view)", path):
            self.server.requests.append(("POST", path))
            self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 65536))
            if path.endswith("/view"):
                return self.reply(b"", 204)
            self.server.compact_posts += 1
            return self.reply({"ok": True, "fixture": True})
        if path == "/_larpcode/studio/state":
            self.server.requests.append(("POST", path))
            patch = json.loads(self.rfile.read(min(int(self.headers.get("Content-Length", "0")), 65536)))
            self.server.studio_writes.append(patch)
            for key, value in patch.items():
                if isinstance(value, dict) and isinstance(self.server.studio_state.get(key), dict):
                    self.server.studio_state[key].update(value)
                else:
                    self.server.studio_state[key] = value
            return self.reply({"ok": True, "state": self.server.studio_state})
        return super().do_POST()


class FrontendFixture(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self):
        self.requests, self.unhandled, self.studio_writes = [], [], []
        self.stats_requests = []
        self.preimages = None
        self.stopping = threading.Event()
        self.sessions = {sid: fixture_session(sid, title=title, busy=sid == BUSY_SESSION_ID) for sid, title in SESSION_TITLES.items()}
        self.sessions[UNKNOWN_SESSION_ID].pop("model")
        self.sessions[UNKNOWN_SESSION_ID]["tokens"] = None
        self.sessions[OTHER_SESSION_ID]["tokens"] = {"input": 77, "output": 33, "reasoning": 11, "cache": {"read": 9, "write": 4}}
        created = self.sessions[EMPTY_SESSION_ID]["time"]["created"]
        self.sessions[EMPTY_SESSION_ID].update(
            time={"created": created, "updated": created}, cost=0,
            tokens={"input": 0, "output": 0, "reasoning": 0, "cache": {"read": 0, "write": 0}},
        )
        self.live_mode = False
        self.recovery_failures = 0
        self.compact_posts = self.analytics_calls = 0
        self.studio_state = {"mascot": {"enabled": False}, "ascii": {"enabled": False}, "wallpaper": {"enabled": False}, "promptEnhancer": {"enabled": False}}
        self.jb = {"enabled": True, "selection": "auto", "smartAuto": True, "custom": False,
                   "active": {"id": "universal", "name": "Universal"},
                   "profiles": [{"id": "universal", "name": "Universal", "description": "Fixture local", "scope": "universal"}],
                   "installed": []}
        super().__init__(("127.0.0.1", 0), FrontendHandler)

    def shutdown(self):
        self.stopping.set()
        super().shutdown()


def open_session(page, session_id: str):
    """Select a persisted session through the app's real session search."""
    from playwright.sync_api import expect

    page.get_by_role("button", name=re.compile(r"^(Search sessions|Buscar sessões|Pesquisar sessões|Localizar sessões)$", re.I)).first.click()
    page.get_by_role("option").filter(has_text=SESSION_TITLES[session_id]).first.click()
    expect(page).to_have_url(re.compile(r"/server/[^/]+/session/" + re.escape(session_id) + r"$"))
    expect(page.locator('[data-slot="composer-usage"]')).to_have_attribute("data-session-id", session_id)


def extended_checks(page, service, output, report):
    """Run the 25 focus/font/scroll/pet checks in the complete frontend."""
    from playwright.sync_api import expect

    rows = report["additional_checks"]
    usage = page.locator('[data-slot="composer-usage"]')
    studio = page.locator('.ch-st-modal[role="dialog"]')
    editor = page.locator('[data-component="composer-editor"][contenteditable="true"]:visible')

    def check(name, passed, evidence=None):
        rows.append({"name": name, "passed": bool(passed), "evidence": evidence})
        if not passed:
            raise AssertionError(name)

    def shot(name):
        page.screenshot(path=str(output / name))
        report["screenshots"].append(name)

    def font_value(locator):
        return locator.evaluate("node => getComputedStyle(node).fontFamily")

    def focus_ends(locator):
        ends = locator.evaluate_handle("""node => [...node.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter(x=>!x.closest('[hidden]')&&x.getClientRects().length)""")
        ends.evaluate("nodes => nodes.at(-1).focus()")
        page.keyboard.press("Tab")
        forward = ends.evaluate("nodes => document.activeElement === nodes[0]")
        page.keyboard.press("Shift+Tab")
        reverse = ends.evaluate("nodes => document.activeElement === nodes.at(-1)")
        ends.dispose()
        return {"forward": forward, "reverse": reverse}

    page.set_viewport_size({"width": 1440, "height": 1000})
    previous_fonts = page.evaluate("""() => {
      const s=document.documentElement.style;
      const old={text:s.getPropertyValue('--font-family-text'),sans:s.getPropertyValue('--font-family-sans')};
      s.setProperty('--font-family-text','Georgia');s.setProperty('--font-family-sans','Georgia');return old;
    }""")
    service.live_mode = False
    open_session(page, SESSION_ID)
    expect(usage).to_have_text(re.compile(r"1[,.]9\s*mil|1\.910"), timeout=10000)
    editor.fill("Rascunho isolado da revisão UI. Não enviar.")
    editor.focus()
    before = sum(path == "/api/session/" + SESSION_ID for _, path in service.requests)
    service.live_mode = True
    expect(usage).to_have_text(re.compile(r"2[,.]5\s*mil|2\.510"), timeout=10000)
    after = sum(path == "/api/session/" + SESSION_ID for _, path in service.requests)
    check("automatic_counter_refresh_without_refresh_call", after > before, {"before": before, "after": after, "label": usage.inner_text(), "sessionID": usage.get_attribute("data-session-id")})
    check("automatic_counter_preserves_draft_focus", editor.evaluate("n=>n===document.activeElement") and editor.inner_text() == "Rascunho isolado da revisão UI. Não enviar.")
    shot("extra-composer-automatic.png")
    usage.click()
    panel = page.locator("dialog.ch-usage-dialog[open]")
    expect(panel).to_be_visible()
    expect(panel.locator(".ch-usage-meta")).to_contain_text("Uso fixture atualizado")
    fonts = {"panel": font_value(panel), "close": font_value(panel.get_by_role("button", name="Fechar", exact=True))}
    check("usage_respects_custom_font_variables", all("Georgia" in value for value in fonts.values()), fonts)
    panel.get_by_role("button", name="Fechar", exact=True).click()
    expect(usage).to_be_focused()
    check("usage_close_restores_focus_after_automatic_refresh", True)

    page.get_by_role("button", name="Abrir CatHorizon Studio", exact=True).click()
    expect(studio).to_be_visible()
    close = studio.get_by_role("button", name="Fechar Studio", exact=True)
    expect(close).to_be_focused()
    check("studio_initial_focus_on_close", True)
    ends = focus_ends(studio)
    check("studio_tab_and_shift_tab_wrap", all(ends.values()), ends)
    fonts = {"panel": font_value(studio), "tab": font_value(studio.get_by_role("tab", name="Aparência", exact=True))}
    check("studio_respects_custom_font_variables", all("Georgia" in value for value in fonts.values()), fonts)
    area = studio.locator(".ch-st-body")
    data = area.evaluate("""n=>({height:n.clientHeight,scrollHeight:n.scrollHeight,overflow:getComputedStyle(n).overflowY,overscroll:getComputedStyle(n).overscrollBehaviorY,gutter:getComputedStyle(n).scrollbarGutter,marked:n.hasAttribute('data-scrollable')})""")
    check("studio_scroll_container_contract", data["scrollHeight"] > data["height"] and data["marked"] and data["overscroll"] == "contain", data)
    area.evaluate("n=>n.scrollTop=0")
    rect = area.bounding_box()
    page.mouse.move(rect["x"] + rect["width"] - 20, rect["y"] + rect["height"] / 2)
    page.mouse.wheel(0, 450)
    page.wait_for_function("document.querySelector('.ch-st-body').scrollTop>0")
    check("studio_real_wheel_scrolls_body", area.evaluate("n=>n.scrollTop>0"))
    shot("extra-studio-scroll.png")
    close.click()
    expect(page.get_by_role("button", name="Abrir CatHorizon Studio", exact=True)).to_be_focused()
    check("studio_close_restores_opener", True)

    page.get_by_role("button", name="Abrir CatHorizon Studio", exact=True).click()
    studio.get_by_role("tab", name="Uso & Handoff", exact=True).click()
    studio.get_by_role("button", name="Reabrir guia", exact=True).click()
    welcome = page.get_by_role("dialog", name="Bem-vindo ao CatHorizon", exact=True)
    expect(welcome).to_be_visible()
    expect(studio).to_be_hidden()
    check("studio_hidden_while_guide_targets_app", True)
    expect(welcome.get_by_role("button", name="Começar guia", exact=True)).to_be_focused()
    ends = focus_ends(welcome)
    check("guide_welcome_tab_and_shift_tab_wrap", all(ends.values()), ends)
    font = font_value(welcome)
    check("guide_respects_custom_font_variables", "Georgia" in font, font)
    welcome.get_by_role("button", name="Começar guia", exact=True).click()
    tour = page.locator(".ch-onboarding-tour")
    expect(tour).to_be_visible()
    tour.get_by_role("button", name="Próximo", exact=True).press("Enter")
    expect(tour.locator(".ch-onboarding-step")).to_have_text("Etapa 2 de 3")
    check("guide_enter_activates_next_exactly_once", True)
    ends = focus_ends(tour)
    check("guide_tour_tab_and_shift_tab_wrap", all(ends.values()), ends)
    tour.get_by_role("button", name="Anterior", exact=True).press("Enter")
    expect(tour.locator(".ch-onboarding-step")).to_have_text("Etapa 1 de 3")
    check("guide_enter_activates_previous_without_advancing", True)
    shot("extra-onboarding-focus.png")
    tour.get_by_role("button", name="Fechar", exact=True).press("Enter")
    expect(tour).to_be_hidden()
    expect(page.get_by_role("button", name="Abrir CatHorizon Studio", exact=True)).to_be_focused()
    check("guide_enter_closes_and_restores_studio_opener", True)

    page.set_viewport_size({"width": 390, "height": 844})
    usage.click()
    panel = page.locator("dialog.ch-usage-dialog[open]")
    expect(panel).to_be_visible()
    data = panel.evaluate("""n=>({height:n.clientHeight,scrollHeight:n.scrollHeight,overflow:getComputedStyle(n).overflowY,overscroll:getComputedStyle(n).overscrollBehaviorY,gutter:getComputedStyle(n).scrollbarGutter,left:n.getBoundingClientRect().left,right:n.getBoundingClientRect().right,viewport:innerWidth})""")
    check("usage_scrolls_real_dialog_in_small_viewport", data["scrollHeight"] > data["height"] and data["overscroll"] == "contain" and data["gutter"] == "stable" and data["left"] >= 0 and data["right"] <= data["viewport"], data)
    rect = panel.bounding_box()
    page.mouse.move(rect["x"] + rect["width"] - 24, rect["y"] + rect["height"] / 2)
    page.mouse.wheel(0, 480)
    page.wait_for_function("document.querySelector('.ch-usage-dialog').scrollTop>0")
    check("usage_real_wheel_scrolls_dialog", panel.evaluate("n=>n.scrollTop>0"))
    shot("extra-mobile-usage-scrolled.png")
    panel.get_by_role("button", name="Fechar", exact=True).click()
    page.set_viewport_size({"width": 1440, "height": 1000})

    dock = page.locator(".ch-pr-mascot-dock")
    expect(dock).to_be_hidden()
    check("pets_off_preserved_on_fixture_start", service.studio_state["mascot"]["enabled"] is False)
    for label, kinds in [("Gato", ["cat"]), ("Cachorro", ["dog"]), ("Gato + cachorro", ["cat", "dog"])]:
        page.get_by_role("button", name="Abrir controles de pets", exact=True).click()
        expect(studio).to_be_visible()
        studio.get_by_role("button", name=label, exact=True).click()
        expect(studio.get_by_role("button", name=label, exact=True)).to_have_attribute("aria-pressed", "true")
        studio.get_by_role("button", name="Fechar Studio", exact=True).click()
        canvases = dock.locator("canvas[data-cathorizon-pet]:visible")
        expect(canvases).to_have_count(len(kinds))
        painted = canvases.evaluate_all("""nodes=>nodes.map(n=>({kind:n.dataset.cathorizonPet,width:n.width,height:n.height,alpha:n.getContext('2d').getImageData(0,0,n.width,n.height).data.some((v,i)=>i%4===3&&v>0)}))""")
        check("pets_" + "_".join(kinds) + "_painted", sorted(x["kind"] for x in painted) == sorted(kinds) and all(x["alpha"] for x in painted), painted)
    shot("extra-composer-cat-dog.png")
    page.reload(wait_until="domcontentloaded")
    expect(usage).to_have_attribute("data-session-id", SESSION_ID)
    expect(dock.locator("canvas[data-cathorizon-pet]:visible")).to_have_count(2)
    check("pets_pair_persists_in_isolated_fixture_after_reload", service.studio_state["mascot"]["enabled"] is True and service.studio_state["mascot"]["duo"] is True)
    page.get_by_role("button", name="Abrir controles de pets", exact=True).click()
    studio.get_by_role("button", name="Desativar pets", exact=True).click()
    expect(studio.get_by_role("button", name="Desativar pets", exact=True)).to_have_attribute("aria-pressed", "true")
    studio.get_by_role("button", name="Fechar Studio", exact=True).click()
    expect(dock).to_be_hidden()
    check("pets_off_hides_pair_without_unrelated_mutations", service.studio_state["mascot"]["enabled"] is False and all(set(patch) == {"mascot"} for patch in service.studio_writes), {"writes": service.studio_writes})
    shot("extra-composer-pets-off.png")
    page.evaluate("""old=>{const s=document.documentElement.style;for(const [key,value] of Object.entries(old)){const name=key==='text'?'--font-family-text':'--font-family-sans';if(value)s.setProperty(name,value);else s.removeProperty(name)}}""", previous_fonts)


def empty_range_checks(page, service, output, report):
    """Reject invalid API ranges and exercise a new session through real routing."""
    from playwright.sync_api import expect

    def check(name, passed, evidence=None):
        report["regression_checks"].append({"name": name, "passed": bool(passed), "evidence": evidence})
        if not passed:
            raise AssertionError(name)

    origin = f"http://127.0.0.1:{service.server_port}"
    stamp = datetime.fromisoformat(service.sessions[EMPTY_SESSION_ID]["time"]["created"].replace("Z", "+00:00"))
    start = int(stamp.timestamp() * 1000)
    rejections = []
    for begin, end in ((start, start), (start + 1, start)):
        query = urllib.parse.urlencode({"from": begin, "to": end, "timezone": "UTC", "tools": "none"})
        response = page.context.request.get(origin + "/api/experimental/session/stats?" + query)
        try:
            rejections.append({"from": begin, "to": end, "status": response.status, "body": response.json()})
        finally:
            response.dispose()
    check("fixture_rejects_equal_and_reversed_stats_ranges", all(
        row["status"] == 400 and row["body"].get("error", {}).get("message") == "Stats range must end after it starts"
        for row in rejections
    ), rejections)

    before = len(service.stats_requests)
    open_session(page, EMPTY_SESSION_ID)
    usage = page.locator('[data-slot="composer-usage"]')
    expect(usage).to_have_attribute("title", "Uso da sessão: 0 tokens")
    usage.click()
    panel = page.locator("dialog.ch-usage-dialog[open]")
    expect(panel.locator(".ch-usage-meta")).to_contain_text(EMPTY_SESSION_ID)
    expect(panel.locator(".ch-usage-status .ch-usage-badge")).to_have_attribute("data-state", "online")
    values = panel.locator(".ch-usage-session .ch-usage-stat-value")
    expect(values.nth(0)).to_have_text("0 (inclui cache)")
    expect(values.nth(6)).to_have_text(re.compile(r"0,0000$"))
    expect(panel.locator(".ch-usage-session .ch-usage-section-detail").first).to_have_text("fixture/fixture-model")
    expect(panel.locator(".ch-usage-analytics .ch-usage-stat-value").first).to_have_text(re.compile(r"17[,.]5\s*mil"))
    detail = panel.locator(".ch-usage-session .ch-usage-detail-line").inner_text()
    snapshot = values.all_text_contents()
    page.screenshot(path=str(output / "new-session-equal-times.png"))
    report["screenshots"].append("new-session-equal-times.png")
    panel.get_by_role("button", name="Fechar", exact=True).click()
    # Observe the next automatic refresh as well; never call refresh/setSession.
    with page.expect_response(lambda response: urllib.parse.urlsplit(response.url).path == f"/api/session/{EMPTY_SESSION_ID}/context", timeout=10000):
        pass
    requests = service.stats_requests[before:]
    invalid = [row for row in requests if row["status"] == 400]
    check("new_session_equal_timestamps_skips_stats", not invalid and "Período local (não sessão)" not in detail,
          {"sessionID": EMPTY_SESSION_ID, "created": stamp.isoformat(), "updated": stamp.isoformat(), "stats_requests_during_scenario": requests})
    check("new_session_keeps_tokens_cost_model_and_profile_analytics", snapshot[:6] == ["0 (inclui cache)"] + ["0"] * 5
          and usage.get_attribute("data-session-id") == EMPTY_SESSION_ID,
          {"session_values": snapshot, "model": "fixture/fixture-model", "profile_total": 17500})

    before = len(service.stats_requests)
    open_session(page, SESSION_ID)
    usage.click()
    expect(panel.locator(".ch-usage-session .ch-usage-detail-line")).to_contain_text("Período local (não sessão)")
    requests = service.stats_requests[before:]
    check("valid_session_still_loads_period_stats", any(
        row["status"] == 200 and row["from"] is not None and row["to"] is not None and int(row["from"]) < int(row["to"])
        for row in requests
    ), requests)
    panel.get_by_role("button", name="Fechar", exact=True).click()


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT,
                        help="Relatório JSON novo; criado com modo exclusivo.")
    parser.add_argument("--output", type=Path, help="Diretório novo para capturas e evidências; padrão: Temp/opencode.")
    args = parser.parse_args()

    from playwright.sync_api import expect, sync_playwright

    temp_root = Path(os.environ.get("LOCALAPPDATA", tempfile.gettempdir())) / "Temp/opencode"
    temp_root.mkdir(parents=True, exist_ok=True)
    if args.report.exists():
        parser.error("--report must be new; refusing to overwrite evidence")
    if args.output:
        output = args.output.resolve()
        output.mkdir(parents=True, exist_ok=False)
    else:
        output = Path(tempfile.mkdtemp(prefix="cathorizon-050-frontend-", dir=temp_root))
    inputs = [ASSETS / "_assets" / name for name in (
        "cathorizon-usage.js", "cathorizon-usage.css", "logo-_3Tz97HL.js", "cathorizon-studio.js",
        "cathorizon-studio.css", "cathorizon-onboarding.js", "cathorizon-onboarding.css",
    )] + [Path(__file__)]
    identities = lambda: {str(path.relative_to(ROOT)).replace("\\", "/"): {"sha256": hashlib.sha256(path.read_bytes()).hexdigest(), "bytes": path.stat().st_size} for path in inputs}
    before = identities()
    service = FrontendFixture()
    worker = threading.Thread(target=service.serve_forever, daemon=True)
    worker.start()
    report = {
        "version": "0.5.0",
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
        "scope": "Current source frontend, disposable HTTP fixtures, no product profile/model/build/install",
        "output": "isolated_temporary_directory",
        "screenshots": [],
        "additional_checks": [],
        "regression_checks": [],
        "source_inputs_before": before,
        "fixture_adaptations": [
            "Persisted HTTP fixture implements current /api/session list/get and empty message/inbox/permission responses. Session model remains model.provider.id + model.id.",
            "All session transitions select the real app session-search option and await /server/:serverKey/session/:id plus the composer's data-session-id. No URL-only mutation, replaced Session provider, public setSession override or minimal component page is used.",
            "Automatic counter checks change backend token data and await the built-in refresh; recovery injects HTTP 503 only after mounting a healthy real session, then retries through the panel button.",
            "Pets use in-memory backend state mutated by real UI controls. Fonts use temporary CSS variables in the isolated browser.",
            "Stats fixture rejects explicit from>=to ranges with HTTP 400. A newly routed session has identical created/updated timestamps, zero tokens/cost and no context; its Usage panel must skip period stats while preserving session and profile data.",
        ],
        "checks": [],
        "page_errors": [],
        "console_errors": [],
        "external_requests": [],
        "failed_checks": [],
        "expected_transport_console_errors": [],
        "wire_contract": {
            "session_model": "model.provider.id + model.id",
            "session_time": ["created", "updated", "busy", "idle"],
            "session_location": "location.directory",
            "unknown_values": "must remain unknown/indisponível, never coerced to 0",
        },
        "status": "running",
    }

    def check(name: str, passed: bool, evidence=None, *, fatal: bool = True) -> None:
        item = {"name": name, "passed": bool(passed), "evidence": evidence}
        report["checks"].append(item)
        if not passed:
            report["failed_checks"].append(name)
        if not passed and fatal:
            raise AssertionError(name)

    browser = context = page = None
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])
            context = browser.new_context(locale="pt-BR", viewport={"width": 1440, "height": 1000}, service_workers="block")
            context.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state', 'skipped')")

            def guard(route):
                if route.request.url.startswith(f"http://127.0.0.1:{service.server_port}/"):
                    return route.continue_()
                report["external_requests"].append(route.request.url.split("/", 3)[2])
                route.abort("blockedbyclient")

            context.route("**/*", guard)
            context.route_web_socket("**/*", lambda socket: socket.close(code=1008, reason="offline fixture"))
            page = context.new_page()
            page.set_default_timeout(8000)
            page.on("pageerror", lambda error: report["page_errors"].append(
                f"{error.message}\n{error.stack or ''}".strip()
            ))
            def console_error(message):
                if message.type != "error":
                    return
                if ("503" in message.text and urllib.parse.urlsplit(message.location.get("url", "")).path == "/api/session/" + RECOVERY_SESSION_ID):
                    report["expected_transport_console_errors"].append(message.text[:600])
                else:
                    report["console_errors"].append(message.text[:600])
            page.on("console", console_error)
            page.goto(f"http://127.0.0.1:{service.server_port}/", wait_until="domcontentloaded")
            page.get_by_role("button", name=re.compile(r"^(Nova sessão|New session)$")).first.click()

            enhancer = page.locator('[data-slot="gambiarra-prompt-enhancer-toggle"]')
            access = page.locator('[data-slot="composer-access"]')
            usage = page.locator('[data-slot="composer-usage"]')
            expect(enhancer).to_be_visible()
            expect(access).to_be_visible()
            expect(usage).to_be_visible()
            order = page.evaluate("""() => {
              const nodes = [...document.querySelectorAll('[data-slot="gambiarra-prompt-enhancer-toggle"], [data-slot="composer-access"], [data-slot="composer-usage"]')];
              const controls = nodes[0]?.closest('[data-slot="composer-controls"]');
              return {slots:nodes.map(node => node.dataset.slot), inComposer:nodes.every(node => controls?.contains(node))};
            }""")
            check("composer_controls_adjacent_in_requested_order", order["slots"] == ["gambiarra-prompt-enhancer-toggle", "composer-access", "composer-usage"] and order["inComposer"], order)
            check("legacy_floating_access_and_library_launchers_removed", page.locator(".cathorizon-access-launcher, .ch-jb-library-launcher").count() == 0)

            open_session(page, SESSION_ID)
            usage.click()
            panel = page.locator(".ch-usage-dialog[open]")
            expect(panel).to_be_visible()
            expect(panel).to_contain_text("1.910")
            expect(panel).to_contain_text(re.compile(r"125|185"))
            expect(panel).to_contain_text("fixture/fixture-model")
            wire = page.evaluate(f"""async () => (await fetch('/api/session/{SESSION_ID}')).json()""")
            check("session_wire_model_time_and_location", wire.get("data", {}).get("model", {}).get("provider", {}).get("id") == "fixture"
                  and wire.get("data", {}).get("model", {}).get("id") == "fixture-model"
                  and all(wire.get("data", {}).get("time", {}).get(key) for key in ("created", "updated", "busy", "idle"))
                  and wire.get("data", {}).get("location", {}).get("directory") == "C:/fixture/usage", wire)
            check("session_total_differs_from_last_step_context", "1.910" in panel.inner_text() and bool(re.search(r"125|185", panel.inner_text())), {
                "session_total": token_total(SESSION_TOKENS),
                "last_step_total": token_total(LAST_STEP_TOKENS),
                "last_prompt_total": LAST_STEP_TOKENS["input"] + LAST_STEP_TOKENS["cache"]["read"] + LAST_STEP_TOKENS["cache"]["write"],
            })
            check("session_wire_busy_idle_and_location_preserved", True, {
                "busy": True, "idle": True, "location_directory": "C:/fixture/usage",
            })
            page.screenshot(path=str(output / "session-usage.png"))
            report["screenshots"].append("session-usage.png")

            panel.get_by_role("button", name="Fechar", exact=True).click()
            expect(usage).to_be_focused()
            check("usage_dialog_restores_composer_focus", True)
            editor = page.locator('[data-component="composer-editor"][contenteditable="true"]')
            editor.click()

            # Live composer counter must update without opening the panel.
            service.live_mode = True
            expect(usage).to_have_text(re.compile(r"2[,.]5\s*mil|2[,.]510"), timeout=10000)
            live_label = usage.inner_text()
            live_counter_visible = bool(re.search(r"2[,.]510|2[,.]5\s*mil|tokens", live_label, re.I))
            check("live_counter_updates_without_modal", page.locator(".ch-usage-dialog[open]").count() == 0 and live_counter_visible, {
                "button_text": live_label,
                "expected_total": token_total(LIVE_TOKENS),
            }, fatal=False)
            check("live_refresh_does_not_steal_focus", page.evaluate("document.activeElement?.matches('[data-component=\\\"composer-editor\\\"]')") is True)
            page.screenshot(path=str(output / "composer-live-counter.png"))
            report["screenshots"].append("composer-live-counter.png")

            # Compact is an explicit fixture-only click; it must not infer a model call.
            usage.click()
            expect(panel).to_be_visible()
            compact = panel.get_by_role("button", name=re.compile(r"Compactar contexto"))
            with page.expect_response(lambda response: response.request.method == "POST" and urllib.parse.urlsplit(response.url).path.endswith("/compact")):
                compact.click()
            check("compact_only_on_explicit_click", service.compact_posts == 1, {"compact_posts": service.compact_posts, "model_called": False})
            panel.get_by_role("button", name="Fechar", exact=True).click()

            # Busy and idle are distinct server states.
            open_session(page, BUSY_SESSION_ID)
            usage.click()
            expect(panel).to_be_visible()
            expect(panel).to_contain_text(re.compile(r"Executando|busy"))
            check("busy_state_is_not_reported_idle", bool(re.search(r"Executando|busy", panel.inner_text(), re.I)))
            panel.get_by_role("button", name="Fechar", exact=True).click()

            # Fail only after the app mounted a healthy active-session adapter.
            open_session(page, RECOVERY_SESSION_ID)
            usage.click()
            expect(panel).to_be_visible()
            expect(panel).to_contain_text("Sessão recuperada")
            service.recovery_failures = 1
            panel.get_by_role("button", name="Atualizar", exact=True).click()
            expect(panel).to_contain_text(re.compile(r"indisponível|HTTP 503|erro", re.I))
            service.recovery_failures = 0
            panel.get_by_role("button", name="Atualizar", exact=True).click()
            expect(panel.locator(".ch-usage-notice")).to_be_hidden()
            expect(panel).to_contain_text("Sessão recuperada")
            check("error_recovery_renders_new_session", "Sessão recuperada" in panel.inner_text())
            panel.get_by_role("button", name="Fechar", exact=True).click()

            # Stale response from the old session must not replace the new one.
            open_session(page, SLOW_SESSION_ID)
            open_session(page, OTHER_SESSION_ID)
            usage.click()
            expect(panel).to_be_visible()
            expect(panel).to_contain_text("Outra sessão")
            check("stale_session_response_ignored", "Resposta antiga" not in panel.inner_text() and "Outra sessão" in panel.inner_text())
            panel.get_by_role("button", name="Fechar", exact=True).click()

            # Unknown wire values must remain visibly unknown, not become zero.
            open_session(page, UNKNOWN_SESSION_ID)
            usage.click()
            expect(panel).to_be_visible()
            expect(panel).to_contain_text("Dados desconhecidos")
            unknown_text = panel.inner_text()
            check("unknown_values_are_not_coerced_to_zero", bool(re.search(r"Modelo .*informado", unknown_text, re.I))
                  and "desconhecida" in unknown_text
                  and not re.search(r"\b0\s*\(inclui cache\)|\b0\s*\n(?:total registrado|total de tokens)", unknown_text, re.I), unknown_text[:1000], fatal=False)
            panel.get_by_role("button", name="Fechar", exact=True).click()

            # Home/no session must still expose global analytics.
            page.get_by_role("button", name=re.compile(r"^(Nova sessão|New session)$")).first.click()
            expect(usage).not_to_have_attribute("data-session-id", re.compile(".+"))
            usage.click()
            expect(panel).to_be_visible()
            expect(panel).to_be_visible()
            analytics_text = panel.inner_text()
            analytics_requirements = {
                "total": r"17(?:[,.]5|\.500)\s*(?:mil)?",
                "today": r"3(?:\.000|\s*mil)",
                "cache": r"20%",
                "speed": r"42(?:[,.]5)",
                "heatmap": r"84",
                "streak": r"3",
                "model": r"fixture/fixture-model",
            }
            for name, pattern in analytics_requirements.items():
                check(f"analytics_contains_{name}", bool(re.search(pattern, analytics_text, re.I)), analytics_text[:1200])
            check("home_without_session_shows_analytics", service.analytics_calls > 0 and bool(re.search(r"17(?:[,.]5|\.500)\s*(?:mil)?", analytics_text)), {"analytics_calls": service.analytics_calls})
            page.screenshot(path=str(output / "home-usage-analytics.png"))
            report["screenshots"].append("home-usage-analytics.png")
            panel.get_by_role("button", name="Fechar", exact=True).click()

            # Existing 0.5.0 controls remain part of this regression harness.
            open_session(page, SESSION_ID)
            usage.click()
            expect(panel).to_be_visible()
            expect(panel).to_be_visible()
            panel.get_by_role("button", name="Fechar", exact=True).click()
            access.click()
            access_panel = page.locator("dialog.cathorizon-access")
            expect(access_panel).to_be_visible()
            expect(access_panel.get_by_role("heading", name="Acesso e permissões")).to_be_visible()
            check("access_opens_from_composer_button", True)
            access_panel.get_by_role("button", name="Fechar", exact=True).click()

            jb_trigger = page.locator('button[aria-label^="Selecionar perfil Auto JB ("]')
            expect(jb_trigger).to_be_visible()
            jb_trigger.click()
            jb_menu = page.locator('.gb-rich-menu[role="menu"]')
            expect(jb_menu.get_by_role("menuitem", name="Perfis JB", exact=True)).to_be_visible()
            check("profiles_jb_lives_inside_autojb_menu", True)
            jb_menu.get_by_role("menuitem", name="Perfis JB", exact=True).click()
            library = page.locator("dialog.ch-jb-library")
            expect(library).to_be_visible()
            expect(library.get_by_role("heading", name="Biblioteca de perfis Auto JB")).to_be_visible()
            library.get_by_role("button", name="Fechar biblioteca", exact=True).click()

            page.get_by_role("button", name="Abrir CatHorizon Studio", exact=True).click()
            page.get_by_role("tab", name="Uso & Handoff").click()
            page.get_by_role("button", name="Reabrir guia", exact=True).click()
            guide = page.get_by_role("dialog", name="Bem-vindo ao CatHorizon")
            expect(guide).to_be_visible()
            check("onboarding_can_be_reopened_from_studio", True)
            guide.get_by_role("button", name="Agora não", exact=True).click()

            # Mobile layout must remain usable without horizontal overflow.
            page.set_viewport_size({"width": 390, "height": 844})
            usage.click()
            expect(panel).to_be_visible()
            mobile = page.evaluate("""() => {
              const dialog = document.querySelector('.ch-usage-dialog');
              const card = document.querySelector('.ch-usage-card');
              return {
                viewport: innerWidth,
                documentWidth: document.documentElement.scrollWidth,
                bodyWidth: document.body.scrollWidth,
                dialogWidth: dialog?.getBoundingClientRect().width || 0,
                cardWidth: card?.getBoundingClientRect().width || 0,
              };
            }""")
            check("viewport_390_has_no_horizontal_overflow", mobile["viewport"] == 390
                  and mobile["documentWidth"] <= 390
                  and mobile["bodyWidth"] <= 390
                  and mobile["dialogWidth"] <= 390
                  and mobile["cardWidth"] <= 390, mobile)
            page.screenshot(path=str(output / "mobile-usage.png"))
            report["screenshots"].append("mobile-usage.png")
            panel.get_by_role("button", name="Fechar", exact=True).click()

            content_types = page.evaluate("""async () => {
              const json = await fetch('/api/location');
              const text = await fetch('/_larpcode/jb-repository/panel');
              return {json: json.headers.get('content-type'), text: text.headers.get('content-type')};
            }""")
            check("fixture_replies_declare_utf8", "charset=utf-8" in (content_types["json"] or "").lower()
                  and "charset=utf-8" in (content_types["text"] or "").lower(), content_types)

            extended_checks(page, service, output, report)
            empty_range_checks(page, service, output, report)
            unexpected_routes = [item for item in service.unhandled if item[1] not in {
                "/_larpcode/claude/status", "/_larpcode/claude/usage", "/_larpcode/sessions/recent",
            }]
            if report["page_errors"] or report["external_requests"] or unexpected_routes:
                raise AssertionError("Unexpected browser error, external request or unhandled fixture route")
            check("browser_has_zero_page_console_external_errors", not report["page_errors"]
                  and not report["console_errors"] and not report["external_requests"], {
                      "page_errors": report["page_errors"],
                      "console_errors": report["console_errors"],
                      "external_requests": report["external_requests"],
                  })
            report["requests"] = {f"{method} {path}": count for (method, path), count in Counter(service.requests).items()}
            report["status"] = "passed_source_frontend_fixture" if not report["failed_checks"] and all(row["passed"] for row in report["additional_checks"] + report["regression_checks"]) else "failed_source_frontend_fixture"
            report["browser"] = browser.version
    except Exception as error:
        report["error"] = f"{type(error).__name__}: {error}"
        report["status"] = "failed_source_frontend_fixture"
        report["unhandled_fixture_routes"] = sorted(set(service.unhandled))
        report["requests"] = {f"{method} {path}": count for (method, path), count in Counter(service.requests).items()}
        if page is not None and not page.is_closed():
            try:
                page.screenshot(path=str(output / "failure.png"))
                report["screenshots"].append("failure.png")
            except Exception:
                pass
    finally:
        # sync_playwright closes browser/context when its context manager exits;
        # do not call them again after that event loop is closed.
        service.shutdown()
        service.server_close()
        worker.join(timeout=2)
        report["page_errors"] = report["page_errors"][:20]
        report["console_errors"] = report["console_errors"][:20]
        report["source_inputs_after"] = identities()
        report["source_inputs_unchanged"] = before == report["source_inputs_after"]
        if not report["source_inputs_unchanged"]:
            report["status"] = "failed_source_frontend_fixture"
        report["additional_failed_checks"] = [row["name"] for row in report["additional_checks"] if not row["passed"]]
        report["regression_failed_checks"] = [row["name"] for row in report["regression_checks"] if not row["passed"]]
        report["stats_requests"] = service.stats_requests
        report["capture_directory"] = "<Temp/opencode>/" + output.name
        report["capture_identities"] = [{"name": name, "sha256": hashlib.sha256((output / name).read_bytes()).hexdigest(), "bytes": (output / name).stat().st_size} for name in report["screenshots"]]
        report["finished_at_utc"] = datetime.now(timezone.utc).isoformat()
        report["limits"] = ["Source frontend and local API fixtures only; no compiled engine, installation, model, external service or personal profile was used.", "Session search, router, Session provider, composer adapter and all seven assets are the production implementation; the backend is an isolated HTTP fixture.", "Failure attempts and previous reports remain separate; no runtime source patching or fallback component page is used."]
        path = args.report if args.report.is_absolute() else ROOT / args.report
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            with path.open("x", encoding="utf-8") as stream:
                stream.write(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
            report["report_written"] = True
        except FileExistsError:
            report["report_written"] = False
            report["report_write_error"] = f"Refusing to overwrite existing report: {path}"
        print(json.dumps({
            "status": report["status"],
            "checks": len(report["checks"]),
            "error": report.get("error"),
            "report": str(path),
            "report_written": report["report_written"],
        }, ensure_ascii=False))
    return int(report["status"] != "passed_source_frontend_fixture")


if __name__ == "__main__":
    raise SystemExit(main())
