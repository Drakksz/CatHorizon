#!/usr/bin/env python3
"""Passive UI checks for an already-running, disposable CatHorizon 0.7.0 engine.

Call exercise(origin, password, output, assets, check) before the product runner
stops its engine. ``assets`` is expected_assets(...) from its verified compiled
manifest; ``check`` accepts (name, condition). The return value contains checks,
screenshots, asset hashes, errors, network decisions and owned-browser cleanup.

No listener, engine, model or browser starts at import. Runtime needs Python 3.13,
Playwright and its installed Chromium. Three PNGs contain synthetic harness data;
profile paths and the gateway key are masked. This helper never reads profile
files. It permits only bounded UI-state POSTs after validating the engine's TEMP
scope; every other mutation and every external browser request is blocked.
"""
from __future__ import annotations

import base64
from collections import Counter
from collections.abc import Callable, Mapping
from datetime import datetime, timezone
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import re
import sys
import urllib.parse


ASSET_PATHS = (
    "index.html", "_assets/index-DwT3m3xH.js", "_assets/index-DQ8o4doe.js",
    "_assets/cathorizon-ui-bootstrap.js", "_assets/cathorizon-client-integrations.js",
    "_assets/cathorizon-client-integrations.css", "_assets/shell-LvijhyD3.js",
    "_assets/shell-CmccDd-N.js", "_assets/cathorizon-studio.js", "_assets/cathorizon-studio.css",
    "_assets/logo-_3Tz97HL.js", "docs/index.html", "docs/docs.js", "docs/docs.css",
    "docs/cathorizon-icon.png", "docs/favicon.png",
)
PREFERENCE_KEYS = frozenset((
    "gambiarra.lite_mode", "gambiarra:effort-tier", "gambiarracode:custom-theme",
    "opencode.global.dat:language", "opencode-theme-id", "opencode-color-scheme",
    "opencode-theme-css-dark", "opencode-theme-css-light", "locale", "theme",
))
CLIENT_IDS = frozenset(("claude-code", "codex", "cursor", "antigravity"))


def _inside(path: Path, root: Path) -> bool:
    return path.is_absolute() and path != root and path.is_relative_to(root)


def _regular_directory_chain(path: Path) -> None:
    for node in (path, *path.parents):
        if node.exists():
            stat = node.lstat()
            if node.is_symlink() or getattr(stat, "st_file_attributes", 0) & 0x400:
                raise ValueError("Linked output path refused")


def _preference_body(request) -> bool:
    if len(request.post_data_buffer or b"") > 3 * 1024 * 1024:
        return False
    try:
        body = json.loads(request.post_data or "")
        state = body["state"]
        return (isinstance(body, dict) and set(body) == {"state"}
            and isinstance(state, dict) and set(state) <= PREFERENCE_KEYS
            and all(value is None or isinstance(value, str) and len(value) <= 262144
                    for value in state.values())
            and sum(len(key) + len(value or "") for key, value in state.items()) <= 2097152)
    except (KeyError, TypeError, ValueError):
        return False


def _web_projection(value: dict) -> dict:
    return {"browser": value.get("selectedBrowserPath"), "providers": [{
        "id": row.get("id"), "active": row.get("activeAccountId"),
        "accounts": [{key: slot.get(key) for key in
            ("id", "connected", "isActive", "loginWindowOpen", "headlessWarm", "cooldownUntil", "quota")}
            for slot in row.get("accounts", row.get("slots", []))],
    } for row in value.get("providers", [])]}


def _client_projection(value: dict) -> list:
    return [{key: row.get(key) for key in ("id", "configured", "enabled", "selectedModel", "capabilities")}
        for row in value.get("clients", [])]


def exercise(origin: str, password: str, output, assets: Mapping, check: Callable) -> dict:
    """Navigate real panels and Docs; the caller retains all engine lifecycle ownership."""
    result = {"schema_version": 1, "version": "0.7.0", "success": False,
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
        "scope": "Passive compiled-engine UI; disposable browser context and caller-owned TEMP engine profile",
        "checks": [], "screenshots": [], "asset_gets": [], "error": None,
        "errors": {"page": [], "console": [], "http": [], "request": []},
        "network": {"blocked_external": [], "blocked_mutations": [], "blocked_websockets": 0,
            "allowed_ui_state_posts": 0, "forwarded_other_mutations": 0,
            "same_origin_basic_requests": 0,
            "expected_blocked_console": 0, "same_origin_gets": {}},
        "authentication": {"mode": "explicit_utf8_basic_same_origin", "pairing_cookie_present": None,
            "pairing_cookie_http_only": None},
        "cleanup": {"context_closed": False, "browser_closed": False, "playwright_stopped": False},
        "limits": ["No inference, provider login, client configuration, update check/download or installation is requested.",
            "Browser egress is blocked; this is not OS isolation of the engine.",
            "Screenshots and UI observations do not establish universal client or provider compatibility."]}
    network = result["network"]
    gets = Counter()
    blocked = set()
    stage = "arguments"
    playwright = browser = context = None
    temp_scope_confirmed = False

    def record(name: str, condition: bool, evidence=None) -> None:
        nonlocal stage
        stage = name
        row = {"name": name, "passed": bool(condition)}
        if evidence is not None:
            row["evidence"] = evidence
        result["checks"].append(row)
        check(name, bool(condition))
        if not condition:
            raise AssertionError(name)

    try:
        from playwright.sync_api import expect, sync_playwright

        parsed = urllib.parse.urlsplit(origin)
        if (parsed.scheme != "http" or parsed.hostname not in ("127.0.0.1", "localhost", "::1")
                or not parsed.port or parsed.username or parsed.password or parsed.path not in ("", "/")
                or parsed.query or parsed.fragment or not isinstance(password, str) or not password):
            raise ValueError("Explicit authenticated loopback origin required")
        origin = urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, "", "", ""))
        authorization = "Basic " + base64.b64encode(("opencode:" + password).encode("utf-8")).decode("ascii")
        temp_root = (Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode").absolute()
        output = Path(output).absolute()
        if ".." in output.parts or not _inside(output, temp_root):
            raise ValueError("Output must belong to the approved TEMP harness")
        _regular_directory_chain(output)
        output.mkdir(parents=True, exist_ok=True)
        if not callable(check) or any(name not in assets for name in ASSET_PATHS):
            raise ValueError("Callback and complete compiled asset map required")
        result["environment"] = {"python": sys.version.split()[0],
            "playwright": importlib.metadata.version("playwright"), "browser": "bundled Chromium headless"}

        stage = "browser_setup"
        playwright = sync_playwright().start()
        browser = playwright.chromium.launch(headless=True,
            args=["--disable-background-networking", "--disable-sync"])
        context = browser.new_context(locale="pt-BR", viewport={"width": 1440, "height": 1000},
            service_workers="block", reduced_motion="reduce", accept_downloads=False,
            http_credentials={"username": "opencode", "password": password, "origin": origin})
        context.set_default_timeout(10000)
        context.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")

        def read(path: str) -> dict:
            # APIRequestContext bypasses browser routing. Only these fixed same-origin GETs
            # reach it, and max_redirects=0 prevents a response from choosing another host.
            if path not in ("/api/info", "/_larpcode/web-models/status", "/_cathorizon/client-integrations", "/_larpcode/gateway"):
                raise ValueError("Unknown passive API read")
            response = context.request.get(origin + path, headers={"authorization": authorization},
                timeout=10000, max_redirects=0)
            try:
                if response.status != 200:
                    raise AssertionError("Passive API read failed")
                value = response.json()
                if not isinstance(value, dict) or value.get("ok") is False:
                    raise AssertionError("Invalid passive API response")
                return value
            finally:
                response.dispose()

        info = read("/api/info")
        engine_tmp = Path(info.get("paths", {}).get("tmp", ""))
        profile = next((parent for parent in engine_tmp.parents if parent.name == "profile"), None)
        temp_scope_confirmed = bool(profile and _inside(engine_tmp, profile / "tmp")
            and _inside(profile, temp_root) and (output == profile.parent or _inside(output, profile.parent)))
        if temp_scope_confirmed:
            _regular_directory_chain(engine_tmp)
        record("compiled_panels_authenticated_temp_engine", temp_scope_confirmed
            and str(info.get("version", "")).split("+")[0] == "0.7.0",
            {"loopback": True, "credentials_scoped_to_origin": True, "engine_tmp_inside_harness": temp_scope_confirmed})

        web_before = read("/_larpcode/web-models/status")
        clients_before = read("/_cathorizon/client-integrations")
        gateway_before = read("/_larpcode/gateway")

        stage = "compiled_panels_asset_sha256"
        for name in ASSET_PATHS:
            expected = assets[name]
            if not isinstance(expected, Mapping) or not re.fullmatch(r"[a-fA-F0-9]{64}", str(expected.get("sha256", ""))):
                raise ValueError("Invalid compiled asset identity")
            response = context.request.get(origin + "/" + name, headers={"authorization": authorization},
                timeout=10000, max_redirects=0)
            try:
                body = response.body() if response.status == 200 else b""
                digest = hashlib.sha256(body).hexdigest()
                match = response.status == 200 and digest == expected["sha256"].lower() and len(body) == expected["bytes"]
                result["asset_gets"].append({"path": name, "status": response.status,
                    "sha256": digest, "bytes": len(body), "matches_compiled_manifest": match})
            finally:
                response.dispose()
        record("compiled_panels_asset_sha256", all(row["matches_compiled_manifest"] for row in result["asset_gets"]),
            {"verified_gets": len(result["asset_gets"]), "expected_source": "caller-verified compiled manifest"})

        def forward_authenticated(route) -> None:
            # Chromium http_credentials waits for a challenge. The engine omits
            # WWW-Authenticate on fetch errors, so pass this harness credential
            # explicitly only after guard has accepted the exact loopback origin.
            network["same_origin_basic_requests"] += 1
            route.continue_(headers={**route.request.headers, "authorization": authorization})

        def guard(route) -> None:
            request = route.request
            url = urllib.parse.urlsplit(request.url)
            own = url.scheme == parsed.scheme and url.netloc == parsed.netloc
            path = url.path
            if not own:
                network["blocked_external"].append({"host": url.hostname or "unknown", "resource": request.resource_type})
                blocked.add(request.url)
                route.abort("blockedbyclient")
                return
            inspect = path in ("/_cathorizon/client-integrations", "/_larpcode/unlimited") and "inspect" in urllib.parse.parse_qs(url.query)
            if request.method not in ("GET", "HEAD") or inspect:
                if (not inspect and request.method == "POST" and path == "/_larpcode/ui-state"
                        and temp_scope_confirmed and _preference_body(request)):
                    network["allowed_ui_state_posts"] += 1
                    forward_authenticated(route)
                    return
                network["blocked_mutations"].append({"method": request.method, "path": path})
                blocked.add(request.url)
                route.abort("blockedbyclient")
                return
            gets[path] += 1
            forward_authenticated(route)

        context.route("**/*", guard)
        def close_socket(socket) -> None:
            network["blocked_websockets"] += 1
            socket.close(code=1008, reason="passive compiled UI check")
        context.route_web_socket("**/*", close_socket)
        page = context.new_page()
        page.on("pageerror", lambda error: result["errors"]["page"].append({"stage": stage, "type": type(error).__name__}))
        def console(message) -> None:
            if message.type != "error":
                return
            location = message.location.get("url", "")
            if location in blocked:
                network["expected_blocked_console"] += 1
            else:
                result["errors"]["console"].append({"stage": stage, "path": urllib.parse.urlsplit(location).path,
                    "kind": "resource" if "Failed to load resource" in message.text else "javascript"})
        page.on("console", console)
        def response_status(response) -> None:
            if response.status >= 400 and urllib.parse.urlsplit(response.url).netloc == parsed.netloc:
                result["errors"]["http"].append({"path": urllib.parse.urlsplit(response.url).path, "status": response.status,
                    "method": response.request.method, "authentication_challenge": "www-authenticate" in response.headers})
        page.on("response", response_status)
        def request_failed(request) -> None:
            if request.url not in blocked and "ERR_ABORTED" not in str(request.failure or ""):
                result["errors"]["request"].append({"path": urllib.parse.urlsplit(request.url).path, "stage": stage})
        page.on("requestfailed", request_failed)

        def capture(name: str, masks=()) -> None:
            if "auth_token=" in page.url:
                raise AssertionError("Pairing credential remains in the page URL")
            payload = page.screenshot(mask=list(masks), mask_color="#242433")
            with (output / name).open("xb") as stream:
                stream.write(payload)
            result["screenshots"].append({"name": name, "sha256": hashlib.sha256(payload).hexdigest(),
                "bytes": len(payload), "synthetic_harness_data": True, "local_paths_masked": True})

        stage = "compiled_web_models_pool"
        token = base64.urlsafe_b64encode(("opencode:" + password).encode()).decode().rstrip("=")
        page.goto(origin + "/settings?tab=web-models&auth_token=" + token, wait_until="domcontentloaded", timeout=20000)
        cookie = next((item for item in context.cookies(origin)
            if item["name"] == f"opencode_session_{parsed.port}"), None)
        result["authentication"].update(pairing_cookie_present=cookie is not None,
            pairing_cookie_http_only=bool(cookie and cookie.get("httpOnly")))
        web = page.locator('[data-cathorizon-update-panel="web-models"]')
        expect(web.locator('[data-account-id="default"]')).to_be_visible()
        expect(web.locator('[data-account-id="qa-second"]')).to_be_visible()
        provider = web.locator('[data-web-provider="chatgpt"]')
        rows = provider.locator("[data-account-id]")
        record("compiled_web_models_pool", rows.count() == 2
            and web.locator("[data-web-provider]").count() == 4
            and provider.locator('[data-account-id][data-active="true"]').count() == 1,
            {"chatgpt_accounts": 2, "providers": 4, "identity": "synthetic account IDs only"})

        stage = "compiled_web_models_exhaustion_and_controls"
        chat = next((row for row in web_before.get("providers", []) if row.get("id") == "chatgpt"), {})
        slots = chat.get("accounts", chat.get("slots", []))
        labels_hidden = all(not slot.get("accountLabel") or slot["accountLabel"] not in provider.inner_text() for slot in slots)
        record("compiled_web_models_exhaustion_and_controls", chat.get("poolExhausted") is True
            and chat.get("readyAccountsCount") == 0 and all(slot.get("quota", {}).get("status") == "exhausted" for slot in slots)
            and provider.locator('.ch-update-warning').count() == 1
            and rows.locator('[data-tone="exhausted"]').count() == 2 and labels_hidden
            and web.locator('[data-web-browser], .ch-update-card').count() > 0
            and web.locator('[data-update-message][data-error="true"]').count() == 0,
            {"remote_exhaustion_visible": True, "account_labels_hidden": labels_hidden, "actions_invoked": []})
        capture("compiled-web-models-pool.png", (web.locator(".ch-update-path"),))

        stage = "compiled_client_panels_passive"
        page.get_by_role("tab", name=re.compile(r"^(Integrações de clientes|Client integrations)$")).click()
        clients = page.locator('[data-cathorizon-update-panel="clients"]')
        expect(clients.locator('[data-client-id="codex"]')).to_be_visible()
        expect(clients.locator('[data-client-id="antigravity"]')).to_be_visible()
        records = clients_before.get("clients", [])
        record("compiled_client_panels_passive", {row.get("id") for row in records} == CLIENT_IDS
            and all(row.get("configured") is False for row in records)
            and clients.locator("[data-client-id]").count() == 4
            and clients.locator("[data-client-plan], [data-action=sync], [data-action=export]").count() == 0
            and clients.locator('[data-update-message][data-error="true"]').count() == 0,
            {"clients": 4, "restored_before_ui": True, "plan_or_apply_requested": False})

        stage = "compiled_client_gateway_catalog_and_mask"
        model_ids = {row["id"] for row in clients_before.get("models", [])}
        selects = clients.locator("select[data-client-model]")
        options_match = selects.count() == 4 and all(
            set(selects.nth(index).locator('option:not([value=""])').evaluate_all("nodes=>nodes.map(node=>node.value)")) == model_ids
            for index in range(selects.count()))
        selection_checks = []
        for client in records:
            card = clients.locator(f'[data-client-id="{client["id"]}"]')
            select = card.locator("select[data-client-model]")
            plan = card.locator('[data-action="plan"]')
            # Restore keeps the integration's remembered model; the UI may
            # select it again only while that exact ID remains in the catalog.
            remembered = client.get("selectedModel")
            expected = remembered if remembered in model_ids else ""
            selection_checks.append({"client": client["id"], "remembered_selection": bool(expected),
                "selection_matches_status": select.count() == 1 and select.input_value() == expected,
                "plan_disabled_matches_selection": plan.count() == 1 and plan.is_disabled() == (expected == "")})
        selections_match = len(selection_checks) == 4 and all(
            row["selection_matches_status"] and row["plan_disabled_matches_selection"] for row in selection_checks)
        key = gateway_before.get("status", {}).get("apiKey", "")
        secret = clients.locator('input[type="password"]')
        masked = secret.count() == 1 and secret.get_attribute("readonly") is not None
        record("compiled_client_gateway_catalog_and_mask", bool(model_ids) and options_match and masked
            and clients_before.get("gateway", {}).get("enabled") is False
            and gateway_before.get("status", {}).get("running") is False
            and selections_match
            and (not key or key not in clients.inner_text()),
            {"catalog_models": len(model_ids), "gateway_disabled": True, "credential_masked": masked,
                "exact_models_from_compiled_status": options_match, "selection_checks": selection_checks})
        capture("compiled-client-integrations.png", (secret, clients.locator(".ch-update-path")))

        stage = "compiled_docs_new_guides"
        page.goto(origin + "/docs/#provedores-web-models", wait_until="domcontentloaded", timeout=15000)
        expect(page.locator("#provedores-web-models")).to_be_visible()
        expect(page.locator("#provedores")).to_contain_text("Limpar espera local")
        page.locator('#guide-nav a[href="#gateway"]').click()
        page.locator("#gateway-integracoes").scroll_into_view_if_needed()
        expect(page.locator("#gateway-integracoes")).to_be_visible()
        expect(page.locator("#gateway")).to_contain_text("codex --profile cathorizon")
        expect(page.locator("#gateway")).to_contain_text("Cursor e Antigravity")
        record("compiled_docs_new_guides", page.locator("#gateway").is_visible()
            and page.locator('#search-form:not([hidden])').count() == 1,
            {"guides": ["provedores-web-models", "gateway-integracoes"], "scripts_loaded_from_engine": True})
        page.locator("#gateway-integracoes").scroll_into_view_if_needed()
        capture("compiled-docs-client-guide.png")

        stage = "compiled_motion_reduced_when_available"
        page.goto(origin + "/new-session", wait_until="domcontentloaded", timeout=15000)
        motion = {"reduced_motion_requested": page.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"),
            "canvas_tested": False, "scope": "No prompt, account or session POST is allowed"}
        canvas = page.locator("canvas.gb-effort-capsule-canvas:visible").first
        # Some profiles cannot open a draft without a location. Do not create one
        # through a server mutation just to make this optional observation pass.
        try:
            canvas.wait_for(state="visible", timeout=2500)
        except Exception as error:
            if type(error).__name__ != "TimeoutError":
                raise
            motion["skip_reason"] = "Composer canvas unavailable through the passive draft route"
        if canvas.count() and canvas.is_visible():
            page.wait_for_timeout(250)
            first = canvas.evaluate("node=>node.toDataURL()")
            page.wait_for_timeout(200)
            motion.update(canvas_tested=True, stable_pixels=first == canvas.evaluate("node=>node.toDataURL()"), sample_ms=200)
        record("compiled_motion_reduced_when_available", motion["reduced_motion_requested"]
            and (not motion["canvas_tested"] or motion["stable_pixels"]), motion)

        stage = "compiled_panels_state_preserved"
        web_after = read("/_larpcode/web-models/status")
        clients_after = read("/_cathorizon/client-integrations")
        gateway_after = read("/_larpcode/gateway")
        record("compiled_panels_state_preserved", _web_projection(web_before) == _web_projection(web_after)
            and _client_projection(clients_before) == _client_projection(clients_after)
            and gateway_after.get("status", {}).get("enabled") is False
            and gateway_after.get("status", {}).get("running") is False
            and not any(row.get("loginWindowOpen") or row.get("headlessWarm") for row in web_after.get("providers", [])),
            {"web_accounts_unchanged": True, "client_bindings_unchanged": True, "gateway_still_disabled": True})
    except Exception as error:
        # Playwright exception text can contain full pairing URLs and DOM values.
        # A bounded stage/type gives the caller useful diagnostics without copying them.
        result["error"] = f"{type(error).__name__} at {stage}"
    finally:
        for name, instance, method in (("context_closed", context, "close"),
                ("browser_closed", browser, "close"), ("playwright_stopped", playwright, "stop")):
            if instance is not None:
                try:
                    getattr(instance, method)()
                    result["cleanup"][name] = True
                except Exception as error:
                    result["error"] = result["error"] or f"{type(error).__name__} during {name}"
        network["same_origin_gets"] = dict(sorted(gets.items()))

    restricted = ("/_cathorizon/client-integrations", "/_larpcode/unlimited", "/_larpcode/web-models", "/_larpcode/updates")
    # Blocked background read-RPC or warmup attempts stay explicit in network.
    # Any attempt to use account/client/update actions fails passive acceptance.
    prohibited_attempt = any(row["path"].startswith(restricted) for row in network["blocked_mutations"])
    acceptable = (result["error"] is None and len(result["checks"]) == 9
        and not any(result["errors"].values()) and not prohibited_attempt
        and all(result["cleanup"].values()) and len(result["screenshots"]) == 3)
    try:
        record("compiled_panels_network_and_cleanup", acceptable,
            {"external_browser_requests_forwarded": 0, "external_attempts_blocked": len(network["blocked_external"]),
                "unauthorized_mutations_forwarded": network["forwarded_other_mutations"],
                "ui_state_posts_inside_confirmed_temp": network["allowed_ui_state_posts"],
                "cleanup": result["cleanup"]})
    except Exception as error:
        result["error"] = result["error"] or f"{type(error).__name__} at compiled_panels_network_and_cleanup"
    result["success"] = acceptable and result["error"] is None
    return result
