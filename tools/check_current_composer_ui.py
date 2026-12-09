#!/usr/bin/env python3
"""Verifica o composer servido por um engine CatHorizon 0.3.0 compilado.

Execute com ``py -3.13 -B`` somente depois do build final. Reutiliza os helpers
de check_studio_020 para hash, perfil XDG isolado, pairing, HTTP e encerramento
do processo criado. Não executa a suíte Studio nem usa perfis pessoais.

O frontend, os controles e a API de preferências são reais. Somente o POST de
aprimoramento recebe uma fixture local e openExternal recebe um mock headless.
Nenhum modelo é chamado e o YouTube não é aberto no sistema operacional.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse


VERSION = "0.3.0"
SETTINGS = "/_larpcode/prompt-enhancer"
ENHANCE = SETTINGS + "/enhance"
EDITOR = '[data-component="composer-editor"][contenteditable="true"]:visible'
COMPOSER = '[data-component="composer"]:visible'
TOGGLE = '[data-slot="gambiarra-prompt-enhancer-toggle"]:visible'
MODE_MENU = 'button[aria-label^="Modo do Prompt Enhancer ("]:visible'
MODES = (
    ("auto", "Auto (Inteligente)"),
    ("architect", "Arquiteto / Build Pro"),
    ("surgical", "Cirúrgico / Debug"),
    ("ultra", "Ultra / God Mode"),
)
EXPECTED_CHECKS = (
    "engine_sha256", "engine_owned_pid_and_version", "compiled_frontend_identity",
    "temporary_workspace_resolved", "real_client_draft_and_composer",
    "temporary_workspace_visible", "discord_controls_absent", "enhancer_toggle",
    *("enhancer_mode_" + mode for mode, _ in MODES),
    "custom_rules_api_round_trip", "custom_rules_ui_after_reload",
    "shortcut_original_preserved_and_result_applied", "youtube_mock_bridge_only",
    "no_inference_requests", "no_unexpected_enhancer_calls", "zero_page_errors",
    "browser_closed", "owned_engine_stopped",
)

# This is a deliberate browser-only fixture. No host IPC, shell or OS opener is
# exposed. A YouTube popup or navigation would be a different path and fails QA.
BRIDGE_FIXTURE = r"""() => {
  const evidence = {calls: [], windowOpen: []};
  Object.defineProperty(window, '__COMPOSER_UI_QA__', {value: evidence});
  Object.defineProperty(window, '__CATHORIZON_NATIVE__', {value: Object.freeze({
    implementation: 'playwright-headless-openExternal-fixture',
    openExternal: async value => {
      evidence.calls.push({method:'openExternal', url:String(value),
        userActivation:navigator.userActivation?.isActive === true});
      if (value !== 'https://www.youtube.com/') throw new Error('Unexpected fixture URL');
    }
  })});
  window.open = (...args) => { evidence.windowOpen.push(args.map(String)); return null; };
}"""


class Deadline:
    def __init__(self, seconds: float) -> None:
        self.end = time.monotonic() + seconds

    def seconds(self, cap: float = 15) -> float:
        remaining = self.end - time.monotonic()
        if remaining <= 0:
            raise TimeoutError("Prazo total do harness encerrado.")
        return min(cap, remaining)

    def ms(self, cap: float = 15) -> float:
        return max(1, self.seconds(cap) * 1000)


def same_path(left: str, right: Path) -> bool:
    return os.path.normcase(os.path.normpath(left)) == os.path.normcase(os.path.normpath(str(right)))


def safe_request_info(request) -> dict:
    parsed = urllib.parse.urlsplit(request.url)
    # Do not retain headers, pairing codes, query strings or unrelated bodies.
    return {"method": request.method, "origin": f"{parsed.scheme}://{parsed.netloc}", "path": parsed.path}


def run_ui(infra, client, origin: str, workspace: Path, env: dict, args, deadline, report, check) -> None:
    from playwright.sync_api import expect, sync_playwright

    ui = report["ui"]
    guard = ui["guard"]
    phase = {"value": "boot", "fixture": None}
    parsed_origin = urllib.parse.urlsplit(origin)
    same_origin = lambda url: urllib.parse.urlsplit(url)[:2] == parsed_origin[:2]

    def json_api(route: str) -> dict:
        code, _, body = client.json_req(route, timeout=deadline.seconds(8))
        if code != 200 or not isinstance(body, dict):
            raise AssertionError(f"API local indisponível: {route}, HTTP {code}")
        return body

    def route_guard(route) -> None:
        request = route.request
        parsed = urllib.parse.urlsplit(request.url)
        info = {**safe_request_info(request), "phase": phase["value"], "forwarded": False}

        def deny(bucket: str, reason: str) -> None:
            guard[bucket].append({**info, "reason": reason, "status": "not_executed"})
            route.fulfill(status=403, content_type="application/json", body=json.dumps({
                "ok": False, "error": {"code": "qa_not_executed", "message": reason},
            }))

        if parsed.scheme in ("data", "blob", "about"):
            route.continue_()
            return
        if not same_origin(request.url):
            guard["external"].append(info)
            route.abort("blockedbyclient")
            return
        if time.monotonic() >= deadline.end:
            deny("other_mutations", "Prazo encerrado")
            return
        path = urllib.parse.unquote(parsed.path).rstrip("/") or "/"
        if path == ENHANCE:
            try:
                body = json.loads(request.post_data or "{}")
            except (TypeError, ValueError):
                body = {}
            fixture = phase["fixture"]
            accepted = (request.method == "POST" and isinstance(body, dict) and
                        phase["value"] == "shortcut" and fixture is not None and
                        body.get("text") == fixture["original"] and
                        body.get("mode") == fixture["mode"] and body.get("force") is True)
            observation = {**info, "fixture": True, "accepted": accepted,
                           "original": body.get("text") if isinstance(body, dict) else None,
                           "mode": body.get("mode") if isinstance(body, dict) else None,
                           "force": body.get("force") if isinstance(body, dict) else None}
            guard["enhancer"].append(observation)
            if not accepted:
                route.fulfill(status=403, content_type="application/json", body=json.dumps({
                    "ok": False, "error": "Aprimoramento não armado; inferência não executada.",
                }))
                return
            route.fulfill(status=200, content_type="application/json", body=json.dumps({
                "ok": True, "fixture": True, "original": body["text"],
                "enhanced": fixture["enhanced"], "skipped": False, "mode": body["mode"],
                "intent": "feature", "language": "pt", "engine": "fixture-local",
                "durationMs": 0, "contextSummary": "Fixture local; nenhuma inferência.",
            }, ensure_ascii=False))
            return
        mutation = request.method not in ("GET", "HEAD", "OPTIONS")
        session_mutation = mutation and re.match(r"/api/(?:experimental/)?session(?:/|$)", path)
        generation = (session_mutation or re.search(
            r"/(?:generate|prompt_async|chat/completions|completions|responses)(?:/|$)", path) or
            (mutation and re.search(r"/(?:message|messages|prompt|command|synthetic)(?:/|$)", path)) or
            path.startswith("/v1/") or path.startswith("/rpc"))
        if generation:
            deny("inference", "Geração/sessão interceptada antes do engine; não executada")
        elif path.startswith("/_larpcode/auth/"):
            deny("discord", "Login Discord não faz parte deste percurso")
        elif mutation and not (path == SETTINGS and request.method == "POST"):
            deny("other_mutations", "Efeito lateral fora das preferências autorizadas")
        else:
            if path == SETTINGS and mutation:
                guard["real_settings_posts"].append(info)
            route.continue_()

    def socket_guard(route) -> None:
        parsed = urllib.parse.urlsplit(route.url)
        guard["websockets"].append({"origin": f"{parsed.scheme}://{parsed.netloc}",
                                    "path": parsed.path, "forwarded": False})
        route.close(code=1008, reason="Harness offline: WebSocket não encaminhado")

    code, _, pair = client.json_req("/api/pair", method="POST", timeout=deadline.seconds(8))
    pair_code = pair.get("code") if isinstance(pair, dict) else None
    if code != 200 or not isinstance(pair_code, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,512}", pair_code):
        raise AssertionError(f"Pairing local não emitiu código: HTTP {code}")
    client.sensitive.add(pair_code)
    browser = None
    with sync_playwright() as pw:
        try:
            browser = pw.chromium.launch(headless=True, env=env, timeout=deadline.ms(30), args=[
                "--disable-background-networking", "--disable-component-update", "--disable-sync",
                "--no-default-browser-check",
            ])
            context = browser.new_context(viewport={"width": 1440, "height": 1000},
                                          locale="pt-BR", service_workers="block")
            context.clear_permissions()
            context.route("**/*", route_guard)
            # Route HTTP and WebSocket traffic before any application script runs.
            context.route_web_socket("**/*", socket_guard)
            context.add_init_script(script="(" + BRIDGE_FIXTURE + ")();")
            page = context.new_page()
            page.set_default_timeout(15000)
            page.set_default_navigation_timeout(30000)
            page.on("pageerror", lambda error: ui["page_errors"].append(str(error)[:800]))
            page.on("console", lambda msg: ui["console_errors"].append(msg.text[:500]) if msg.type == "error" else None)
            page.on("popup", lambda popup: ui["popups"].append({"url": urllib.parse.urlsplit(popup.url).path}))
            page.on("response", lambda response: ui["loaded_scripts"].append({
                "path": urllib.parse.urlsplit(response.url).path, "status": response.status,
            }) if response.request.resource_type == "script" and same_origin(response.url) else None)

            def shot(name: str) -> None:
                if not same_origin(page.url) or "/auth/connect/" in page.url:
                    raise AssertionError("Captura recusada fora do frontend autenticado do engine")
                page.set_default_timeout(deadline.ms())
                infra._save_shot(page, args.screenshots_dir.resolve(), name, ui["screenshots"])

            def editor():
                control = page.locator(EDITOR)
                expect(control).to_have_count(1, timeout=deadline.ms())
                expect(control).to_be_visible(timeout=deadline.ms())
                return control

            def restore_real_draft_after_reload() -> None:
                observation = {
                    "path_after_reload": urllib.parse.urlsplit(page.url).path,
                    "reopened": False, "dom_injected": False,
                    "backend_session_created": False,
                }
                ui.setdefault("draft_reload_observations", []).append(observation)
                # The draft belongs to a client tab. Reload can return Home when
                # that tab was not persisted; this is separate from preferences
                # saved through the real enhancer API. Never create a route or
                # store entry by hand to make the composer appear.
                try:
                    expect(page.locator(EDITOR)).to_have_count(1, timeout=deadline.ms(5))
                except AssertionError:
                    if page.locator(EDITOR).count() != 0:
                        raise
                    observation["reason"] = "composer_absent_after_reload"
                    location = json_api("/api/location?" + urllib.parse.urlencode({
                        "location[directory]": str(workspace),
                    }))
                    if not same_path(location.get("directory", ""), workspace):
                        raise AssertionError("Workspace isolado não foi resolvido após reload")
                    page.goto(origin + "/", wait_until="domcontentloaded", timeout=deadline.ms(30))
                    page.get_by_role("button", name=re.compile(
                        r"^(Nova sess[aã]o|New session)$", re.I,
                    )).first.click(timeout=deadline.ms())
                    observation["reopened"] = True
                    observation["action"] = "GET /api/location, Home e clique real em Nova sessão"
                editor()
                url = urllib.parse.urlsplit(page.url)
                observation["path_after_restore"] = url.path
                observation["draft_id_present"] = bool(urllib.parse.parse_qs(url.query).get("draftId"))
                if url.path != "/new-session" or not observation["draft_id_present"]:
                    raise AssertionError("Composer após reload não pertence a um rascunho cliente real")
                badge = page.locator('[data-slot="new-session-location-path"]:visible')
                expect(badge).to_contain_text(workspace.name, timeout=deadline.ms())
                observation["workspace_visible"] = badge.inner_text()

            def open_menu() -> None:
                page.locator(MODE_MENU).click(timeout=deadline.ms())
                expect(page.locator(".gb-rich-menu-item:visible")).to_have_count(4, timeout=deadline.ms())

            def open_rules():
                open_menu()
                page.locator(".gb-rich-menu-action:visible").filter(
                    has_text=re.compile(r"Adicionar regras customizadas|Regras customizadas \(ativo\)")
                ).click(timeout=deadline.ms())
                dialog = page.get_by_role("dialog").filter(has=page.get_by_text(
                    "Prompt Enhancer · Regras customizadas", exact=True))
                expect(dialog).to_be_visible(timeout=deadline.ms())
                return dialog

            def settings_response(response) -> bool:
                return (same_origin(response.url) and urllib.parse.urlsplit(response.url).path == SETTINGS
                        and response.request.method == "POST")

            try:
                page.goto(f"{origin}/auth/connect/{pair_code}", wait_until="domcontentloaded", timeout=deadline.ms(30))
                page.goto(origin + "/", wait_until="domcontentloaded", timeout=deadline.ms(30))
                page.wait_for_function("() => document.querySelector('#root')?.children.length > 0", timeout=deadline.ms(30))
                expect(page).to_have_title(re.compile("CatHorizon"), timeout=deadline.ms())
                shot("00-composer-home-0.3.0.png")

                location = json_api("/api/location?" + urllib.parse.urlencode({"location[directory]": str(workspace)}))
                check("temporary_workspace_resolved", same_path(location.get("directory", ""), workspace), {
                    "requested": str(workspace), "observed": location.get("directory"),
                })
                page.get_by_role("button", name=re.compile(r"^(Nova sess[aã]o|New session)$", re.I)).first.click(timeout=deadline.ms())
                expect(page.locator(COMPOSER)).to_have_count(1, timeout=deadline.ms(30))
                editor()
                url = urllib.parse.urlsplit(page.url)
                check("real_client_draft_and_composer", url.path == "/new-session" and bool(
                    urllib.parse.parse_qs(url.query).get("draftId")), {
                        "path": url.path, "draft_id_present": "draftId" in urllib.parse.parse_qs(url.query),
                        "dom_injected": False, "backend_session_created": False,
                })
                badge = page.locator('[data-slot="new-session-location-path"]:visible')
                expect(badge).to_contain_text(workspace.name, timeout=deadline.ms())
                check("temporary_workspace_visible", True, {"selector": '[data-slot="new-session-location-path"]',
                                                            "text": badge.inner_text()})
                absent = {selector: page.locator(selector).count() for selector in (
                    "[data-testid=gambiarra-login-gate]", ".gb-login-discord-btn",
                    "[data-slot=gambiarra-discord-pill]", "[data-slot=larpcode-website-pill]",
                )}
                check("discord_controls_absent", not any(absent.values()), absent)
                shot("01-real-workspace-composer-0.3.0.png")

                phase["value"] = "settings"
                toggle = page.locator(TOGGLE)
                expect(toggle).to_be_enabled(timeout=deadline.ms())
                initial = json_api(SETTINGS)
                ui["initial_enhancer"] = {key: initial.get(key) for key in ("enabled", "mode", "customInstructions")}
                target = not bool(initial.get("enabled"))
                with page.expect_response(settings_response, timeout=deadline.ms()) as changed:
                    toggle.click(timeout=deadline.ms())
                saved = json_api(SETTINGS)
                expect(toggle).to_have_attribute("aria-pressed", str(target).lower(), timeout=deadline.ms())
                check("enhancer_toggle", changed.value.status == 200 and saved.get("enabled") is target and
                      toggle.get_attribute("aria-pressed") == str(target).lower(), {"http": changed.value.status, "enabled": saved.get("enabled")})
                # Fresh profiles start OFF. If a future isolated default starts ON,
                # exercise the real toggle a second time so the shortcut/local-action
                # checks still run with automatic enhancement enabled.
                if not target:
                    with page.expect_response(settings_response, timeout=deadline.ms()):
                        toggle.click(timeout=deadline.ms())
                expect(toggle).to_have_attribute("aria-pressed", "true", timeout=deadline.ms())

                ui["mode_observations"] = []
                for mode, label in MODES:
                    open_menu()
                    item = page.locator(".gb-rich-menu-item:visible").filter(has_text=label)
                    expect(item).to_have_count(1, timeout=deadline.ms())
                    shot(f"02-mode-{mode}-0.3.0.png")
                    with page.expect_response(settings_response, timeout=deadline.ms()) as changed:
                        item.click(timeout=deadline.ms())
                    current = json_api(SETTINGS)
                    expect(page.locator(MODE_MENU)).to_have_attribute("aria-label", f"Modo do Prompt Enhancer ({label})", timeout=deadline.ms())
                    observed = {"mode": mode, "label": label, "http": changed.value.status, "api_mode": current.get("mode")}
                    ui["mode_observations"].append(observed)
                    check("enhancer_mode_" + mode, changed.value.status == 200 and current.get("mode") == mode, observed)

                rule = "Preserve os requisitos do pedido. Regra local de QA " + secrets.token_hex(6) + "."
                dialog = open_rules()
                dialog.locator('textarea[rows="10"]').fill(rule, timeout=deadline.ms())
                shot("03-custom-rules-before-save-0.3.0.png")
                with page.expect_response(settings_response, timeout=deadline.ms()) as changed:
                    dialog.get_by_role("button", name="Salvar", exact=True).click(timeout=deadline.ms())
                expect(dialog).to_be_hidden(timeout=deadline.ms())
                saved = json_api(SETTINGS)
                check("custom_rules_api_round_trip", changed.value.status == 200 and
                      saved.get("customInstructions") == rule and saved.get("mode") == "ultra", {
                          "http": changed.value.status, "saved_exactly": saved.get("customInstructions") == rule,
                          "rule_sha256": hashlib.sha256(rule.encode()).hexdigest(), "mode": saved.get("mode"),
                })
                page.reload(wait_until="domcontentloaded", timeout=deadline.ms(30))
                restore_real_draft_after_reload()
                expect(page.locator(TOGGLE)).to_be_enabled(timeout=deadline.ms())
                expect(page.locator(TOGGLE)).to_have_attribute("aria-pressed", "true", timeout=deadline.ms())
                dialog = open_rules()
                expect(dialog.locator('textarea[rows="10"]')).to_have_value(rule, timeout=deadline.ms())
                check("custom_rules_ui_after_reload", json_api(SETTINGS).get("customInstructions") == rule,
                      {"ui_reopened": True, "persisted_api": True})
                shot("04-custom-rules-reloaded-0.3.0.png")
                dialog.get_by_role("button", name="Cancelar", exact=True).click(timeout=deadline.ms())
                expect(dialog).to_be_hidden(timeout=deadline.ms())

                phase["value"] = "shortcut"
                original = "Crie uma tela de cadastro com nome e e-mail. QA original " + secrets.token_hex(6) + "."
                enhanced = original + "\n\n[Fixture local: incluir estados de validação e preservar todos os requisitos.]"
                phase["fixture"] = {"original": original, "enhanced": enhanced, "mode": "ultra"}
                editor().fill(original, timeout=deadline.ms())
                expect(editor()).to_have_text(original, timeout=deadline.ms())
                shot("05-original-draft-0.3.0.png")
                with page.expect_response(lambda response: same_origin(response.url) and
                                          urllib.parse.urlsplit(response.url).path == ENHANCE,
                                          timeout=deadline.ms()) as improved:
                    editor().press("Control+Shift+E", timeout=deadline.ms())
                expect(editor()).to_have_text(enhanced, timeout=deadline.ms())
                accepted = [item for item in guard["enhancer"] if item["accepted"]]
                check("shortcut_original_preserved_and_result_applied", improved.value.status == 200 and
                      len(accepted) == 1 and accepted[0]["original"] == original, {
                          "original": original, "enhanced": enhanced, "original_preserved_in_request": len(accepted) == 1,
                          "result_applied_in_editor": True, "fixture": True, "inference": "not_executed",
                })
                phase["fixture"] = None
                shot("06-shortcut-applied-fixture-0.3.0.png")

                phase["value"] = "youtube"
                before_enhancer, before_inference = len(guard["enhancer"]), len(guard["inference"])
                editor().fill("abrir YouTube", timeout=deadline.ms())
                expect(editor()).to_have_text("abrir YouTube", timeout=deadline.ms())
                shot("07-youtube-local-draft-0.3.0.png")
                # Leave the enhancer ON to protect the local-command bypass.
                expect(page.locator(TOGGLE)).to_have_attribute("aria-pressed", "true", timeout=deadline.ms())
                submit = page.locator(COMPOSER).locator('button[data-action="composer-submit"]:visible')
                expect(submit).to_have_count(1, timeout=deadline.ms())
                expect(submit).to_be_enabled(timeout=deadline.ms())
                current_url = page.url
                submit.click(timeout=deadline.ms())
                page.wait_for_function("() => window.__COMPOSER_UI_QA__?.calls.length === 1", timeout=deadline.ms())
                expect(editor()).to_have_text("", timeout=deadline.ms())
                # Exceed the enhancer's 1150 ms auto-submit delay before concluding
                # that no delayed generation escaped the local-action branch.
                remaining = deadline.seconds(2)
                if remaining < 1.5:
                    raise TimeoutError("Prazo insuficiente para observar ausência de envio tardio")
                page.wait_for_timeout(1500)
                bridge = page.evaluate("() => structuredClone(window.__COMPOSER_UI_QA__)")
                ui["bridge_fixture"] = bridge
                check("youtube_mock_bridge_only", bridge["calls"] == [{
                    "method": "openExternal", "url": "https://www.youtube.com/", "userActivation": True,
                }] and not bridge["windowOpen"] and not ui["popups"] and page.url == current_url and
                      len(guard["enhancer"]) == before_enhancer and len(guard["inference"]) == before_inference, {
                          "bridge": bridge, "enhancer_requests_during_action": len(guard["enhancer"]) - before_enhancer,
                          "model_requests_during_action": len(guard["inference"]) - before_inference,
                          "os_opener_called": False, "youtube_opened_real": False,
                })
                shot("08-youtube-bridge-fixture-complete-0.3.0.png")
                check("no_inference_requests", not guard["inference"], {
                    "forwarded": 0, "intercepted": guard["inference"], "execution": "not_executed",
                })
                check("no_unexpected_enhancer_calls", len(guard["enhancer"]) == 1 and
                      guard["enhancer"][0]["accepted"], {"requests": len(guard["enhancer"]), "forwarded": 0})
                check("zero_page_errors", not ui["page_errors"], {"page_errors": ui["page_errors"]})
            except Exception:
                try:
                    if deadline.end > time.monotonic():
                        shot("99-composer-failure-0.3.0.png")
                except Exception as exc:
                    ui["failure_screenshot_error"] = type(exc).__name__
                raise
            finally:
                context.close()
        finally:
            if browser is not None:
                browser.close()
                check("browser_closed", not browser.is_connected(), {"created_by_this_run": True})


def run_harness(args) -> dict:
    # Importing the helper does not run its main/Studio suite or create a profile.
    sys.dont_write_bytecode = True
    import check_studio_020 as infra

    deadline = Deadline(args.timeout)
    sensitive: set[str] = set()
    report = {
        "schema_version": 1, "tool": "tools/check_current_composer_ui.py",
        "script_sha256": infra.sha256_file(Path(__file__)),
        "timestamp_utc": datetime.now(timezone.utc).isoformat(), "success": False,
        "engine": str(args.engine.resolve()), "expected_sha256": args.sha256.lower(),
        "required_version": VERSION, "timeout_seconds": args.timeout, "checks": [],
        "isolated_profile": True, "personal_profile_used": False,
        "inference": {"execution": "not_executed", "remote_inference_verified": False},
        "ui": {"screenshots": [], "page_errors": [], "console_errors": [], "popups": [], "loaded_scripts": [],
               "guard": {"external": [], "inference": [], "enhancer": [], "discord": [],
                         "other_mutations": [], "websockets": [], "real_settings_posts": []}},
        "limits": [
            "Frontend e preferências vêm do engine identificado pelo hash; aprimoramento usa fixture HTTP local.",
            "openExternal é exclusivamente mock no Chromium headless. YouTube não é aberto no Windows.",
            "Interceptação de sessão/mensagem/geração significa não executado e falha do percurso, nunca inferência bem-sucedida.",
            "O route guard cobre tráfego do navegador; não é sandbox de rede do sistema operacional.",
            "Pet dog/cat pertence ao check_studio_020 --check-current-ui; não é repetido neste harness.",
        ],
    }

    def check(name: str, passed: bool, detail: dict | None = None) -> None:
        report["checks"].append({"check": name, "passed": bool(passed), "detail": detail or {}})
        if not passed:
            raise AssertionError(name)

    temp_root = None
    process = None
    watchdog = None
    cleanup_lock = threading.Lock()
    timed_out = threading.Event()

    def expire_owned_engine() -> None:
        timed_out.set()
        with cleanup_lock:
            if process is not None:
                infra.stop_owned_process(process)

    try:
        engine = args.engine.resolve(strict=True)
        if not engine.is_file() or any(part.casefold() in {"recovered", "gambiarra source", "gambiarrainfinite"} for part in engine.parts):
            raise ValueError("Forneça somente o engine CatHorizon compilado, fora das árvores de referência")
        digest = infra.sha256_file(engine)
        report["engine_sha256"] = digest
        check("engine_sha256", digest == args.sha256.lower() and digest != infra.REFERENCE_SHA256, {"matches": digest == args.sha256.lower()})
        temp_base = Path(os.environ.get("LOCALAPPDATA", tempfile.gettempdir())) / "Temp" / "opencode"
        temp_base.mkdir(parents=True, exist_ok=True)
        temp_root = Path(tempfile.mkdtemp(prefix="cathorizon-composer-030-", dir=temp_base))
        profile_root = temp_root / "profile"
        workspace = temp_root / "workspace composer QA"
        workspace.mkdir()
        password = secrets.token_urlsafe(32)
        sensitive.add(password)
        env = infra.build_isolated_env(profile_root, password)
        server_port = infra.reserve_loopback_port({4199, 8787})
        origin = f"http://127.0.0.1:{server_port}"
        report.update(origin=origin, workspace=str(workspace), cwd=str(workspace))
        client = infra.LoopbackClient(origin, password, sensitive)
        sensitive.add(client.auth_header)
        stdout_path, stderr_path = temp_root / "engine-stdout.log", temp_root / "engine-stderr.log"
        with stdout_path.open("wb") as out, stderr_path.open("wb") as err:
            process = subprocess.Popen([str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(server_port)],
                                       cwd=workspace, env=env, stdin=subprocess.DEVNULL, stdout=out, stderr=err,
                                       creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
            report["owned_pid"] = process.pid
            watchdog = threading.Timer(deadline.seconds(args.timeout), expire_owned_engine)
            watchdog.daemon = True
            watchdog.start()
            ready_end = min(deadline.end, time.monotonic() + 90)
            info = {}
            while time.monotonic() < ready_end:
                if process.poll() is not None:
                    raise RuntimeError(f"Engine criado encerrou antes de pronto: {process.returncode}")
                try:
                    status, _, body = client.json_req("/api/info", timeout=deadline.seconds(3))
                    if status == 200 and isinstance(body, dict) and body.get("pid") == process.pid:
                        info = body
                        break
                except (OSError, urllib.error.URLError):
                    pass
                time.sleep(min(.2, deadline.seconds()))
            report["observed_version"] = info.get("version")
            check("engine_owned_pid_and_version", info.get("pid") == process.pid and
                  str(info.get("version", "")).split("+")[0] == VERSION,
                  {"pid": info.get("pid"), "version": info.get("version")})
            status, headers, html = client.request("/", accept="text/html", timeout=deadline.seconds(8))
            decoded = html.decode("utf-8", errors="replace")
            report["compiled_frontend"] = {"http": status, "html_sha256": hashlib.sha256(html).hexdigest(),
                                          "csp": headers.get("content-security-policy"), "origin": origin}
            check("compiled_frontend_identity", status == 200 and "CatHorizon" in decoded and
                  "/_assets/index-DwT3m3xH.js" in decoded and "/_assets/cathorizon-studio.js" in decoded,
                  report["compiled_frontend"])
            run_ui(infra, client, origin, workspace, env, args, deadline, report, check)
    except Exception as exc:
        report["error"] = infra.redact_text(f"{type(exc).__name__}: {exc}", sensitive)
    finally:
        if watchdog is not None:
            watchdog.cancel()
        if process is not None:
            with cleanup_lock:
                cleanup = infra.stop_owned_process(process)
            report["cleanup"] = {**cleanup, "pid": process.pid, "only_created_process": True}
            report["checks"].append({"check": "owned_engine_stopped", "passed": bool(
                cleanup.get("exited") and cleanup.get("tree_termination_confirmed")), "detail": report["cleanup"]})
        report["deadline_exceeded"] = timed_out.is_set()
        if temp_root is not None:
            for stream in ("stdout", "stderr"):
                log = temp_root / f"engine-{stream}.log"
                if log.exists():
                    with log.open("rb") as handle:
                        handle.seek(max(0, log.stat().st_size - 65536))
                        report[f"engine_{stream}_tail"] = infra.redact_text(handle.read().decode("utf-8", errors="replace"), sensitive)
            shutil.rmtree(temp_root, ignore_errors=True)
            report["temporary_profile_removed"] = not temp_root.exists()
    for item in report["ui"]["screenshots"]:
        file = Path(item)
        report.setdefault("screenshot_artifacts", []).append({"path": str(file), "bytes": file.stat().st_size,
                                                               "sha256": infra.sha256_file(file)})
    completed = {item["check"] for item in report["checks"]}
    report["not_executed_checks"] = [name for name in EXPECTED_CHECKS if name not in completed]
    failed = [item["check"] for item in report["checks"] if not item["passed"]]
    report["summary"] = {"passed": sum(item["passed"] for item in report["checks"]),
                         "failed": failed, "not_executed": len(report["not_executed_checks"])}
    report["success"] = (not failed and not report["not_executed_checks"] and "error" not in report and
                         not timed_out.is_set() and report.get("temporary_profile_removed", False))
    return json.loads(infra.redact_text(json.dumps(report, ensure_ascii=False), sensitive))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True, help="Engine CatHorizon final compilado.")
    parser.add_argument("--sha256", required=True, help="SHA-256 esperado do engine (64 hexadecimais).")
    parser.add_argument("--report", type=Path, required=True, help="Novo relatório JSON; recusa sobrescrita.")
    parser.add_argument("--screenshots-dir", type=Path, required=True, help="Diretório vazio para PNGs do frontend real.")
    parser.add_argument("--timeout", type=float, default=240, help="Prazo total em segundos, incluindo prontidão (padrão: 240).")
    args = parser.parse_args(argv)
    if not re.fullmatch(r"[0-9a-fA-F]{64}", args.sha256):
        parser.error("--sha256 exige exatamente 64 caracteres hexadecimais")
    if not math.isfinite(args.timeout) or not 30 <= args.timeout <= 900:
        parser.error("--timeout deve ficar entre 30 e 900 segundos")
    if args.report.exists():
        parser.error("--report já existe; escolha um novo arquivo")
    if args.screenshots_dir.exists() and (not args.screenshots_dir.is_dir() or any(args.screenshots_dir.iterdir())):
        parser.error("--screenshots-dir deve ser um diretório vazio ou novo")
    args.screenshots_dir.mkdir(parents=True, exist_ok=True)
    try:
        report = run_harness(args)
    except Exception as exc:
        report = {"success": False, "error": f"{type(exc).__name__}: {exc}", "harness_completed": False}
    args.report.parent.mkdir(parents=True, exist_ok=True)
    with args.report.open("x", encoding="utf-8") as output:
        output.write(json.dumps(report, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"success": report["success"], "report": str(args.report),
                      "summary": report.get("summary"), "error": report.get("error")}, ensure_ascii=False))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    raise SystemExit(main())
