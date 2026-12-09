#!/usr/bin/env python3
"""Check the real installed WebView2 UI and explicitly enable the requested pets.

No prompt or model call is submitted. Existing Auto JB and permission choices
are read without changing them. Only the requested cat/dog display is enabled.
The created host and its descendants belong to a private Windows Job.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import socket
import time
import urllib.parse

import smoke_installer_ui as gui


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host-sha256", required=True)
    parser.add_argument("--engine-sha256", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--version", default="0.4.0")
    parser.add_argument("--enable-requested-pets", action="store_true", required=True)
    args = parser.parse_args()
    from playwright.sync_api import expect, sync_playwright

    root = Path(os.environ["LOCALAPPDATA"]) / "Programs/CatHorizon"
    host, engine = root / "CatHorizon.exe", root / "engine/opencode-cli.exe"
    gui.require(sha(host) == args.host_sha256.lower(), "Installed host hash differs")
    gui.require(sha(engine) == args.engine_sha256.lower(), "Installed engine hash differs")
    output = args.output.absolute()
    output.mkdir(parents=True, exist_ok=False)
    profile = Path(os.environ["LOCALAPPDATA"]) / "CatHorizon/data/opencode"
    jb = profile / "larpcode-abliterated.json"
    jb_before = jb.read_bytes() if jb.is_file() else None
    system_keys = {"SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "PROGRAMFILES", "PROGRAMW6432",
                   "PROGRAMFILES(X86)", "USERPROFILE", "HOME", "HOMEDRIVE", "HOMEPATH", "APPDATA",
                   "LOCALAPPDATA", "TEMP", "TMP", "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS"}
    env = {key: value for key, value in os.environ.items() if key.upper() in system_keys}
    env["PATH"] = str(Path(os.environ["SystemRoot"]) / "System32")
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0)); port = reservation.getsockname()[1]
    env.update(WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=f"--remote-debugging-port={port} --remote-debugging-address=127.0.0.1",
               OPENCODE_DISABLE_MODELS_FETCH="1", OPENCODE_DISABLE_AUTOUPDATE="1", LARPCODE_RICH_PRESENCE="0")
    report = {"schema_version": 1, "version": args.version, "status": "failed",
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "real_installed_webview2": True,
              "host_sha256": args.host_sha256, "engine_sha256": args.engine_sha256,
              "personal_profile_used": True, "model_request": False, "checks": [], "page_errors": [],
              "screenshots": [], "explicit_pet_activation_requested_by_user": True,
              "limits": ["The test enables only the requested cat/dog overlay. Existing permission and Auto JB selections stay unchanged.",
                         "Window geometry, caches and databases can change during normal startup.",
                         "No remote inference or desktop-wide PC control is tested by this UI check."]}
    owned = None
    page = None

    def check(name, passed):
        report["checks"].append({"check": name, "passed": bool(passed)})
        gui.require(passed, name)

    def shot(page, name):
        path = output / name
        page.screenshot(path=str(path), full_page=False)
        report["screenshots"].append({"name": name, "bytes": path.stat().st_size, "sha256": sha(path)})

    try:
        api = gui.Windows()
        with gui.LockedImage(api, host), gui.LockedImage(api, engine):
            owned = gui.OwnedGui(api, host, env); owned.resume()
            endpoint, _ = gui.await_cdp(api, owned, port, time.monotonic() + 60)
            with gui.driver_environment(env), sync_playwright() as playwright:
                browser = playwright.chromium.connect_over_cdp(endpoint, timeout=15000)
                deadline = time.monotonic() + 80
                page = None
                while time.monotonic() < deadline:
                    pages = [item for context in browser.contexts for item in context.pages if not item.is_closed()]
                    for candidate in pages:
                        if urllib.parse.urlsplit(candidate.url).hostname == "127.0.0.1" and candidate.locator("#root").count():
                            if candidate.locator("#root").evaluate("node => node.children.length > 0"):
                                page = candidate; break
                    if page: break
                    if pages: pages[0].wait_for_timeout(150)
                    else: time.sleep(.15)
                gui.require(page is not None, "Installed WebView2 frontend did not load")
                page.set_default_timeout(15000)
                page.on("pageerror", lambda error: report["page_errors"].append(str(error)[:600]))
                info = page.evaluate("async () => (await fetch('/api/info')).json()")
                check("version_and_owned_engine", info["version"].split("+")[0] == args.version and info["pid"] in owned.pids())
                check("real_native_bridge", page.evaluate("!!window.__GAMBIARRA_RUST__"))
                origin = urllib.parse.urlunsplit((*urllib.parse.urlsplit(page.url)[:2], "", "", ""))
                for index in range(3):
                    # Settings reload resets route history. Begin each cycle
                    # from the real Home route instead of relying on that history.
                    page.goto(origin + "/", wait_until="domcontentloaded")
                    page.locator(".gb-titlebar-avatar-trigger").click()
                    page.locator(".gb-desktop-avatar-menu").get_by_role("menuitem", name="Arquivo", exact=True).hover()
                    page.get_by_role("menuitem", name=re.compile(r"^Configurações")).click()
                    page.wait_for_url("**/settings**")
                    page.reload(wait_until="domcontentloaded")
                    back = page.get_by_role("button", name="Voltar ao aplicativo", exact=True)
                    expect(back).to_be_visible()
                    check("settings_open_and_reload_" + str(index + 1), not report["page_errors"] and
                          page.get_by_role("textbox", name="Detalhes do erro", exact=True).count() == 0)
                    if index == 2: shot(page, "installed-settings.png")
                    page.get_by_role("button", name="Voltar ao aplicativo", exact=True).click()
                page.goto(origin + "/", wait_until="domcontentloaded")
                page.get_by_role("button", name=re.compile(r"^(Nova sessão|New session)$")).first.click()
                editor = page.locator('[data-component="composer-editor"][contenteditable="true"]:visible')
                expect(editor).to_be_visible()
                caret = page.locator('button[aria-label^="Selecionar perfil Auto JB ("]')
                menu = page.locator('.gb-rich-menu[role="menu"]')
                for index in range(10):
                    caret.click(); expect(caret).to_have_attribute("aria-expanded", "true")
                    expect(menu).to_be_visible(); page.wait_for_timeout(180)
                    geometry = menu.evaluate("node => {const r=node.getBoundingClientRect();return r.top>=-1&&r.bottom<=innerHeight+1}")
                    check("autojb_stable_open_" + str(index + 1), geometry and caret.get_attribute("aria-expanded") == "true")
                    if index == 9: shot(page, "installed-autojb-menu.png")
                    page.keyboard.press("Escape"); expect(caret).to_have_attribute("aria-expanded", "false")
                access_before = page.evaluate("async () => (await fetch('/api/permission/access')).json()")
                page.get_by_role("button", name="Acesso", exact=True).click()
                page.locator("#cathorizon-access-status").filter(has_text="Atual:").wait_for()
                check("access_choices_visible", all(page.get_by_text(name, exact=True).is_visible() for name in
                     ("Acesso total", "Parcial", "Perguntar sempre", "Bloqueado")))
                check("access_confirmation_required", page.get_by_role("button", name="Salvar acesso", exact=True).is_disabled())
                shot(page, "installed-access.png")
                page.locator("#cathorizon-access-dialog").get_by_role("button", name="Fechar", exact=True).click()
                access_after = page.evaluate("async () => (await fetch('/api/permission/access')).json()")
                check("permission_selection_preserved", access_after == access_before)
                # Explicit activation is the only preference mutation authorized by this check.
                pet_result = page.evaluate("""async () => {
                  const before = await (await fetch('/_larpcode/studio/state')).json();
                  const patch = {mascot:{enabled:true,primary:'cat',secondary:'dog',duo:true}};
                  const response = await fetch('/_larpcode/studio/state', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)});
                  const after = await response.json();return {ok:response.ok,before:before.state??before,after:after.state??after};
                }""")
                previous, current = pet_result["before"], pet_result["after"]
                check("only_requested_pet_fields_changed", pet_result["ok"] and
                      {k: v for k, v in previous.items() if k != "mascot"} == {k: v for k, v in current.items() if k != "mascot"} and
                      {k: v for k, v in previous["mascot"].items() if k not in {"enabled", "primary", "secondary", "duo"}} ==
                      {k: v for k, v in current["mascot"].items() if k not in {"enabled", "primary", "secondary", "duo"}})
                page.reload(wait_until="domcontentloaded")
                if not page.locator('[data-component="composer"]:visible').count():
                    page.get_by_role("button", name=re.compile(r"^(Nova sessão|New session)$")).first.click()
                page.locator('.ch-pr-mascot-dock [data-cathorizon-pet="cat"]:visible').wait_for()
                page.locator('.ch-pr-mascot-dock [data-cathorizon-pet="dog"]:visible').wait_for()
                check("requested_cat_and_dog_visible_after_reload", current["mascot"]["enabled"] and current["mascot"]["duo"])
                report["pet_selection_after"] = current["mascot"]
                shot(page, "installed-cat-dog.png")
                check("autojb_saved_bytes_preserved", (jb.read_bytes() if jb.is_file() else None) == jb_before)
                check("zero_page_errors", not report["page_errors"])
                report["status"] = "passed"
    except Exception as error:
        report["error"] = type(error).__name__ + ": " + str(error)[:700]
        if page is not None and not page.is_closed():
            report["failure_route"] = urllib.parse.urlsplit(page.url).path
            try:
                shot(page, "failure.png")
            except Exception:
                pass
    finally:
        if owned is not None:
            report["cleanup"] = owned.close()
            if not report["cleanup"].get("root_stopped"):
                report["status"] = "failed"
        (output / "result.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]), "error": report.get("error"), "model_request": False}, ensure_ascii=False))
    return 0 if report["status"] == "passed" else 1


if __name__ == "__main__":
    raise SystemExit(main())
