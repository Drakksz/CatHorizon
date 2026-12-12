#!/usr/bin/env python3
"""Provider-key UI against a caller-owned, isolated CatHorizon 0.8.0 engine.

Call exercise(origin, password, output, assets, check) after the engine starts.
The caller owns its engine/profile lifecycle and supplies the verified compiled
web-input map. This module starts nothing at import and never builds a product.
All backend replies are real: no route is fulfilled with mock data. One synthetic
provider is created, changed through the actual UI, restored and removed.
"""
from __future__ import annotations

import base64
from collections.abc import Mapping
import hashlib
import json
import os
from pathlib import Path
import re
import urllib.parse

ASSET_PATHS = ("index.html", "_assets/index-DwT3m3xH.js", "_assets/shell-LvijhyD3.js",
    "_assets/cathorizon-provider-key.js", "_assets/cathorizon-provider-feedback.js",
    "_assets/cathorizon-local-management.js")
KEY_PATH = "/_cathorizon/provider-proxy/provider/key"
PROVIDER_ID = "qa-080-provider-key"


def ui_request_guard(origin: str, authorization: str, network: dict, replacement: str):
    """Require original UI authentication for management; never repair those headers."""
    own = urllib.parse.urlsplit(origin)
    def guard(route):
        request = route.request
        target = urllib.parse.urlsplit(request.url)
        if target.scheme != own.scheme or target.netloc != own.netloc:
            network["blocked_external"] += 1
            return route.abort("blockedbyclient")
        management = target.path.startswith(("/_larpcode/", "/_cathorizon/"))
        if management:
            header = next((value for name, value in request.headers.items() if name.lower() == "authorization"), None)
            if header != authorization:
                network["refused_original_auth"].append({"method": request.method, "path": target.path})
                return route.abort("blockedbyclient")
            network["verified_original_auth"] += 1
        if request.method not in ("GET", "HEAD"):
            valid = False
            if request.method == "POST" and target.path == KEY_PATH:
                try:
                    value = json.loads(request.post_data or "")
                    valid = value in ({"id": PROVIDER_ID, "apiKey": replacement}, {"id": PROVIDER_ID, "restore": True})
                except ValueError:
                    pass
            if not valid:
                network["blocked_mutations"].append({"method": request.method, "path": target.path})
                return route.abort("blockedbyclient")
            network["key_posts"] += 1
        if management:
            return route.continue_()
        return route.continue_(headers={**request.headers, "authorization": authorization})
    return guard


def exercise(origin: str, password: str, output, assets: Mapping, check) -> dict:
    """Only the synthetic provider may be mutated; screenshots contain fixture data."""
    result = {"schema_version": 1, "version": "0.8.0", "private": True, "success": False,
        "scope": "Real compiled-engine provider-key panel; caller-owned TEMP profile; synthetic credentials only",
        "checks": [], "asset_gets": [], "screenshots": [], "error": None,
        "network": {"blocked_external": 0, "blocked_mutations": [], "key_posts": 0, "websockets_blocked": 0,
            "refused_original_auth": [], "verified_original_auth": 0},
        "page_errors": [], "cleanup": {"fixture_removed": False, "context_closed": False, "browser_closed": False},
        "limits": ["No engine, build, install, original JSONC or personal account is opened by this helper.",
            "No probe, model call or remote inference is requested. Browser egress is blocked; engine isolation belongs to the caller.",
            "The caller must bind this result to the engine SHA-256 and compiled manifest it verified."]}
    browser = context = None
    fixture_created = False
    stage = "arguments"
    original = "cathorizon-fixture-key-original-080"
    replacement = "cathorizon-fixture-key-replaced-080"

    def record(name, condition):
        nonlocal stage
        stage = name
        result["checks"].append({"name": name, "passed": bool(condition)})
        check(name, bool(condition))
        if not condition:
            raise AssertionError(name)

    try:
        from playwright.sync_api import expect, sync_playwright

        parsed = urllib.parse.urlsplit(origin)
        if (parsed.scheme != "http" or parsed.hostname not in ("127.0.0.1", "localhost", "::1")
                or not parsed.port or parsed.username or parsed.password or parsed.path not in ("", "/")
                or parsed.query or parsed.fragment or not isinstance(password, str) or not password
                or not callable(check) or any(name not in assets for name in ASSET_PATHS)):
            raise ValueError("Authenticated loopback origin and compiled asset identities required")
        origin = urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, "", "", ""))
        authorization = "Basic " + base64.b64encode(("opencode:" + password).encode("utf-8")).decode("ascii")
        temp = (Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode").absolute()
        output = Path(output).absolute()
        if ".." in output.parts or output == temp or not output.is_relative_to(temp):
            raise ValueError("Private output must belong to Temp/opencode")
        for parent in (output, *output.parents):
            if parent.exists() and (parent.is_symlink() or getattr(parent.lstat(), "st_file_attributes", 0) & 0x400):
                raise ValueError("Linked output refused")
        output.mkdir(parents=True, exist_ok=True)

        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])
            try:
                context = browser.new_context(locale="pt-BR", viewport={"width": 1440, "height": 1000},
                    service_workers="block", reduced_motion="reduce", accept_downloads=False,
                    http_credentials={"username": "opencode", "password": password, "origin": origin})
                context.set_default_timeout(12000)
                context.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")

                def api(method, path, body=None):
                    allowed = {"/api/info", "/_larpcode/custom-providers", "/_larpcode/custom-providers/remove", KEY_PATH}
                    if urllib.parse.urlsplit(path).path not in allowed:
                        raise ValueError("Unknown API path")
                    response = context.request.fetch(origin + path, method=method, headers={"authorization": authorization,
                        **({"content-type": "application/json"} if body is not None else {})},
                        data=json.dumps(body) if body is not None else None, timeout=15000, max_redirects=0)
                    try:
                        if response.status != 200:
                            raise AssertionError("compiled_api_request_failed")
                        value = response.json()
                        if not isinstance(value, dict) or value.get("ok") is False:
                            raise AssertionError("compiled_api_reply_invalid")
                        return value
                    finally:
                        response.dispose()

                info = api("GET", "/api/info")
                engine_tmp = Path(info.get("paths", {}).get("tmp", ""))
                profile = next((parent for parent in engine_tmp.parents if parent.name == "profile"), None)
                isolated = bool(profile and engine_tmp.is_absolute() and engine_tmp.is_relative_to(profile / "tmp")
                    and profile != temp and profile.is_relative_to(temp)
                    and (output == profile.parent or output.is_relative_to(profile.parent)))
                record("compiled_key_authenticated_isolated_080_engine", isolated and str(info.get("version", "")).split("+")[0] == "0.8.0")
                for parent in (engine_tmp, *engine_tmp.parents):
                    if parent.exists() and (parent.is_symlink() or getattr(parent.lstat(), "st_file_attributes", 0) & 0x400):
                        raise ValueError("Linked engine profile refused")
                for name in ASSET_PATHS:
                    expected = assets[name]
                    if not isinstance(expected, Mapping) or not re.fullmatch(r"[a-fA-F0-9]{64}", str(expected.get("sha256", ""))):
                        raise ValueError("Invalid compiled asset identity")
                    response = context.request.get(origin + "/" + name, headers={"authorization": authorization}, timeout=10000, max_redirects=0)
                    try:
                        raw = response.body()
                        valid = response.status == 200 and hashlib.sha256(raw).hexdigest() == expected["sha256"].lower() and len(raw) == expected["bytes"]
                        result["asset_gets"].append({"path": name, "matches_compiled_manifest": valid})
                    finally:
                        response.dispose()
                record("compiled_key_asset_identity", all(row["matches_compiled_manifest"] for row in result["asset_gets"]))
                providers = api("GET", "/_larpcode/custom-providers")["providers"]
                record("compiled_key_fixture_id_unused", not any(row.get("id") == PROVIDER_ID for row in providers))
                api("POST", "/_larpcode/custom-providers", {"id": PROVIDER_ID, "name": "QA 0.8 chave sintética",
                    "baseURL": "http://127.0.0.1:9/v1", "apiKey": original, "package": "@opencode/ai/providers/openai-compatible",
                    "models": [{"id": "qa-model", "name": "Modelo de fixture", "tools": False, "context": 8192, "output": 1024}]})
                fixture_created = True
                before = next(row for row in api("GET", "/_larpcode/custom-providers")["providers"] if row["id"] == PROVIDER_ID)
                record("compiled_key_legacy_reply_redacted", "apiKey" not in before and "apiKeys" not in before and "headers" not in before
                    and original not in json.dumps(before))

                context.route("**/*", ui_request_guard(origin, authorization, result["network"], replacement))
                def close_socket(socket):
                    result["network"]["websockets_blocked"] += 1
                    socket.close(code=1008, reason="isolated provider key test")
                context.route_web_socket("**/*", close_socket)
                page = context.new_page()
                page.on("pageerror", lambda error: result["page_errors"].append({"stage": stage, "class": type(error).__name__}))
                token = base64.urlsafe_b64encode(("opencode:" + password).encode("utf-8")).decode("ascii").rstrip("=")
                page.goto(origin + "/settings?tab=providers&auth_token=" + token, wait_until="domcontentloaded", timeout=20000)
                row = page.locator('[data-cathorizon-provider-row="' + PROVIDER_ID + '"]')
                row.locator('[data-cathorizon-provider-action="key"]').click()
                panel = page.locator("[data-cathorizon-provider-key]")
                field = panel.locator("[data-cathorizon-key-value]")
                choice = panel.locator("[data-cathorizon-key-replace]")
                save = panel.locator('[data-cathorizon-key-action="save"]')
                status = panel.locator("[data-cathorizon-key-status]")
                expect(status).to_contain_text("Chave configurada")
                record("compiled_key_empty_masked_explicit_choice", field.get_attribute("type") == "password" and field.input_value() == ""
                    and field.is_disabled() and save.is_disabled() and result["network"]["key_posts"] == 0)
                choice.check()
                field.fill(replacement)
                with page.expect_response(lambda reply: urllib.parse.urlsplit(reply.url).path == KEY_PATH and reply.request.method == "POST") as pending:
                    save.click()
                changed = pending.value.json()
                expect(status).to_contain_text("Chave atualizada com sucesso")
                record("compiled_key_actual_post_redacted", changed.get("ok") is True and changed.get("provider", {}).get("keyOverridden") is True
                    and all(secret not in json.dumps(changed) for secret in (original, replacement))
                    and field.input_value() == "" and not choice.is_checked())
                after = next(row for row in api("GET", "/_larpcode/custom-providers")["providers"] if row["id"] == PROVIDER_ID)
                record("compiled_key_models_protocol_configuration_preserved", before == after)
                public_status = api("GET", KEY_PATH + "?id=" + PROVIDER_ID)
                record("compiled_key_status_contains_flags_only", set(public_status["provider"]) == {"id", "apiKeyPresent", "keyOverridden", "canRestore", "keyPoolConfigured"}
                    and all(secret not in json.dumps(public_status) for secret in (original, replacement)))
                panel.locator('[data-cathorizon-key-action="restore"]').click()
                record("compiled_key_restore_requires_confirmation", result["network"]["key_posts"] == 1)
                with page.expect_response(lambda reply: urllib.parse.urlsplit(reply.url).path == KEY_PATH and reply.request.method == "POST") as pending:
                    panel.locator('[data-cathorizon-key-action="confirm-restore"]').click()
                restored = pending.value.json()
                expect(status).to_contain_text("Credencial anterior restaurada")
                record("compiled_key_actual_restore_redacted", restored.get("restored") is True and restored.get("provider", {}).get("keyOverridden") is False
                    and all(secret not in json.dumps(restored) for secret in (original, replacement)))
                record("compiled_key_no_page_errors_or_extra_key_posts", not result["page_errors"] and result["network"]["key_posts"] == 2)
                record("compiled_key_management_auth_is_original_utf8", not result["network"]["refused_original_auth"]
                    and result["network"]["verified_original_auth"] >= 3)
                if "auth_token=" in page.url:
                    raise AssertionError("pairing_token_still_in_url")
                payload = page.screenshot(mask=[page.locator('[data-component="custom-providers-section"]'),
                    page.locator('[data-component="local-gateway-section"]'), field], mask_color="#242433")
                with (output / "compiled-080-provider-key.png").open("xb") as stream:
                    stream.write(payload)
                result["screenshots"].append({"name": "compiled-080-provider-key.png", "sha256": hashlib.sha256(payload).hexdigest(), "bytes": len(payload)})
                result["success"] = True
            finally:
                if context and fixture_created:
                    try:
                        # A failed assertion may interrupt the UI before its restore step.
                        api("POST", KEY_PATH, {"id": PROVIDER_ID, "restore": True})
                        api("POST", "/_larpcode/custom-providers/remove", {"id": PROVIDER_ID})
                        result["cleanup"]["fixture_removed"] = not any(row.get("id") == PROVIDER_ID
                            for row in api("GET", "/_larpcode/custom-providers")["providers"])
                    except Exception:
                        result["success"] = False
                if context:
                    context.close()
                    result["cleanup"]["context_closed"] = True
                if browser:
                    browser.close()
                    result["cleanup"]["browser_closed"] = True
    except Exception as error:
        result["success"] = False
        result["error"] = {"stage": stage, "class": type(error).__name__}
    result["success"] = result["success"] and all(result["cleanup"].values())
    return result
