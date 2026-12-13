#!/usr/bin/env python3
"""Check the pt-BR follow-up composer against local V5 assets, without sending a prompt."""
import argparse
import json
import os
from pathlib import Path
import tempfile
import threading
from unittest.mock import patch
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

import check_060_stability_ui as ui


DESKTOP = {"width": 1280, "height": 800}
SESSION = ui.base.BUSY_SESSION_ID
PROVIDER = {"id": "agentrouter", "name": "AgentRouter"}
MODEL = {
    "id": "gemini-4-ultra-max", "modelID": "gemini-4-ultra-max", "name": "Gemini 4 Ultra Max",
    "providerID": PROVIDER["id"], "provider": PROVIDER, "status": "active", "cost": [],
    "time": {"released": 0}, "limit": {"context": 128000, "output": 8192},
    "capabilities": {"input": ["text"], "output": ["text"], "tools": True},
    "variants": [{"id": "auto"}, {"id": "high"}],
}


class ChatHandler(ui.Handler):
    data = {
        "/api/session/active": {SESSION: "running"},
        "/api/agent": [{"name": "build", "mode": "primary"}],
        "/api/provider": [PROVIDER], "/api/model": [MODEL], "/api/model/default": MODEL,
    }

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/_larpcode/ui-state":
            return self.reply({"ok": True, "state": {}})
        if path in self.data:
            return self.reply({"location": {"directory": ui.DIRECTORY}, "data": self.data[path]})
        return super().do_GET()

    def do_POST(self):
        if urlsplit(self.path).path == "/_larpcode/ui-state":
            self.rfile.read(int(self.headers.get("Content-Length", "0")))
            return self.reply({"ok": True})
        return super().do_POST()


# Playwright's is_visible() alone also counts buttons clipped by a scroll container.
MEASURE = """bar => {
    const form = bar.closest('form').getBoundingClientRect();
    const clip = bar.getBoundingClientRect();
    const chat = bar.closest('[data-slot=session-chat-panel]').getBoundingClientRect();
    const panel = document.querySelector('#review-panel')?.getBoundingClientRect();
    const groups = [...bar.firstElementChild.children];
    function visible(node) {
        const r = node.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && node.checkVisibility({opacityProperty:true, visibilityProperty:true})
            && r.left >= Math.max(0, clip.left) - 1 && r.right <= Math.min(innerWidth, clip.right) + 1
            && r.top >= Math.max(0, clip.top) - 1 && r.bottom <= Math.min(innerHeight, clip.bottom) + 1
            && node.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
    }
    const model = bar.querySelector('[data-action=composer-model]');
    return {viewport:[innerWidth,innerHeight], form:form.width, pane:chat.width, review:panel?.width ?? 0,
        fits:form.left >= chat.left && form.right <= chat.right && form.bottom <= innerHeight,
        controls:groups.map(g => g.innerText.trim()), visible:groups.filter(visible).length,
        model:model?.getBoundingClientRect().width ?? 0, usage:visible(bar.querySelector('[data-slot=composer-usage]')),
        available:bar.clientWidth, needed:bar.scrollWidth, left:bar.scrollLeft,
        overflow:bar.scrollWidth-bar.clientWidth, end:bar.dataset.overflowEnd};
}"""


def exercise(page, origin, output, failures):
    page.goto(origin + "/", wait_until="domcontentloaded")
    page.get_by_role("button", name="Nova sessão", exact=True).first.click()
    ui.base.open_session(page, SESSION)
    expect(page.get_by_text("Adicione uma mensagem de acompanhamento")).to_be_visible()
    expect(page.get_by_role("button", name="Parar", exact=True)).to_be_visible()
    bar = page.locator('[data-slot="composer-controls"]')
    editor = page.locator('[data-component="composer-editor"][contenteditable=true]')
    toggle = page.get_by_role("button", name="Alternar revisão")
    panel = page.locator("#review-panel")
    expect(bar.locator(':scope > div > *')).to_have_count(7)
    expect(bar.locator('[data-action=composer-model]')).to_have_text("AgentRouter / Gemini 4 Ultra Max")
    expect(bar.get_by_role("button", name="Escolher agente")).to_have_text("Build", use_inner_text=True)
    expect(bar.get_by_role("button", name="Selecionar perfil Auto JB (Auto · Universal)")).to_be_visible()

    def capture(name):
        # The review pane animates via JS. Measure only after its geometry settles.
        page.evaluate("""async () => {
            await document.fonts.ready;
            const geometry = () => {
                const bar = document.querySelector('[data-slot=composer-controls]');
                if (!bar) return null;
                const chat = bar.closest('[data-slot=session-chat-panel]');
                const nodes = [chat, document.querySelector('#review-panel'), bar.closest('form'), bar,
                               ...bar.firstElementChild.children];
                return JSON.stringify([chat.style.width, bar.scrollLeft, bar.scrollWidth, bar.dataset.overflowEnd,
                                       ...nodes.map(n => n?.getBoundingClientRect())]);
            };
            const deadline = performance.now() + 8000;
            let previous, since, frames;
            while (performance.now() < deadline) {
                const now = await new Promise(requestAnimationFrame);
                const current = geometry();
                if (!current || current !== previous) {
                    previous = current;
                    since = now;
                    frames = 0;
                } else if (++frames >= 8 && now - since >= 250) return;
            }
            throw Error('Composer geometry did not stabilize');
        }""")
        result = bar.evaluate(MEASURE)
        print(name, json.dumps(result))
        page.screenshot(path=output / f"{name}.png")
        if len(result["controls"]) != 7 or not result["fits"] or result["model"] <= 0:
            failures.append(f"{name}: invalid composer or missing control")
        return result

    def desktop(name):
        state = capture(name)
        if state["form"] < 880 or state["visible"] != 7 or state["overflow"] > 1 or state["end"] != "false":
            failures.append(f"{name}: expected form >= 880 and all seven controls visible")

    toggle.click()
    expect(panel).to_be_visible()
    split = capture("split")
    if split["pane"] < 590 or not split["review"]:
        failures.append("split: expected chat pane >= 590")
    toggle.click()
    expect(panel).to_be_hidden()
    desktop("wide")
    page.set_viewport_size({"width": 626, "height": 481})
    narrow = capture("narrow")
    if narrow["overflow"] <= 1 or narrow["end"] != "true" or narrow["usage"]:
        failures.append("narrow: expected overflow-end before Uso")
    bar.hover()
    page.mouse.wheel(1500, 0)
    expect(bar).to_have_attribute("data-overflow-end", "false")
    end = capture("usage")
    if end["left"] <= narrow["left"] or not end["usage"]:
        failures.append("narrow: horizontal scrolling did not expose Uso")
    editor.click()
    editor.press_sequentially("Acompanhar")
    expect(editor).to_have_text("Acompanhar")
    page.set_viewport_size(DESKTOP)
    desktop("restored")
    expect(editor).to_have_text("Acompanhar")
    editor.press_sequentially(" agora")
    expect(editor).to_have_text("Acompanhar agora")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--assets", type=Path, default=ui.base.ASSETS)
    assets = parser.parse_args().assets.resolve()
    if not (assets / "index.html").is_file():
        parser.error("--assets must contain index.html")
    temp = Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"
    output = Path(tempfile.mkdtemp(prefix="cathorizon-082-chat-", dir=temp))
    print("Private screenshots:", output)
    failures = []
    with patch.object(ui.base.menus, "ASSETS", assets), ui.Fixture() as server, sync_playwright() as pw:
        server.RequestHandlerClass = ChatHandler
        server.sessions[SESSION].update(status="running", agent="build", model={
            "provider": PROVIDER, "providerID": PROVIDER["id"], "id": MODEL["id"], "variant": "auto"})
        origin = f"http://127.0.0.1:{server.server_port}"

        def guard(route):
            if route.request.url.startswith(origin + "/"):
                return route.continue_()
            failures.append("Blocked non-fixture request")
            route.abort()

        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            browser = pw.chromium.launch(args=["--disable-background-networking", "--disable-sync"])
            context = browser.new_context(locale="pt-BR", viewport=DESKTOP, service_workers="block")
            context.route("**/*", guard)
            context.route_web_socket("**/*", lambda socket: socket.close())
            context.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")
            page = context.new_page()
            page.set_default_timeout(8000)
            page.on("pageerror", lambda error: failures.append(str(error)))
            page.on("console", lambda msg: failures.append(msg.text) if msg.type == "error" else None)
            exercise(page, origin, output, failures)
            context.close()
            browser.close()
        finally:
            server.shutdown()
            worker.join()
    if failures:
        raise SystemExit("FAIL: " + "\n".join(failures))
    print("PASS: pt-BR follow-up, review, controls, scroll, resize and typing")


if __name__ == "__main__":
    main()
