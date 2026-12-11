#!/usr/bin/env python3
"""Validate new 0.7.0 routes in a contained, disposable compiled-engine profile.

No personal accounts, client configurations, browser logins or remote inference
are used. The request fixtures and owned Windows Job helpers are preserved tools.
"""
from __future__ import annotations

import argparse
import base64
from contextlib import ExitStack
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import secrets
import threading
import time
import tomllib

import check_050_installed_ui as qa
import check_050_infinite as owned
import check_050_session_runtime as sessions
import check_060_product as baseline
import check_070_session_runtime as lifecycle
import check_070_compiled_panels as panels
import check_studio_020 as infra

VERSION = "0.7.0"


class RelayHandler(baseline.RelayHandler):
    def setup(self):
        super().setup()
        self.connection.settimeout(5)
        with self.server.lock:
            self.server.connections.add(self.connection)

    def finish(self):
        try:
            super().finish()
        finally:
            with self.server.lock:
                self.server.connections.discard(self.connection)


class RelayFixture(baseline.RelayFixture):
    block_on_close = False

    def __init__(self):
        self.lock, self.connections = threading.Lock(), set()
        super().__init__()
        self.RequestHandlerClass = RelayHandler


def check_ui_storage(api, data, origin, check):
    route = "/_larpcode/ui-state"
    studio = data / "cathorizon-studio.json"
    studio.write_bytes(b'{"schemaVersion":1,"wallpaper":{"enabled":false},"fixture":"keep"}\n')
    before_studio = studio.read_bytes()
    first = baseline.api_json(api, route)
    check("ui_state_initial_empty", first == {"ok": True, "state": {}})
    saved = baseline.api_json(api, route, "POST", {"state": {
        "theme": '{"palette":"violet","enabled":false}', "glass": "false",
        "temporary": "remove", "apiKey": "local-rejected-secret", "constructor": "refused"}})
    state = baseline.api_json(api, route)
    check("ui_strings_opaque_and_sensitive_keys_excluded", saved.get("ok") is True
          and state.get("state") == {"theme": '{"palette":"violet","enabled":false}',
                                     "glass": "false", "temporary": "remove"})
    baseline.api_json(api, route, "POST", {"state": {"temporary": None, "glass": True}})
    expected = {"theme": '{"palette":"violet","enabled":false}', "glass": "false"}
    check("ui_null_removes_and_nonstring_does_not_coerce", baseline.api_json(api, route).get("state") == expected)
    check("ui_state_durable_bytes", json.loads((data / "ui-state.json").read_bytes()) == expected)
    code, _, _ = api.json_req(route, method="POST", data={"state": {"glass": "changed"}},
                              extra_headers={"Origin": "https://foreign.invalid"})
    check("ui_cross_origin_mutation_refused", code == 403 and baseline.api_json(api, route).get("state") == expected)
    wallpaper = "/_larpcode/ui-wallpaper"
    check("wallpaper_initial_missing", baseline.http(origin + wallpaper,
          headers={"authorization": api.auth_header})[0] == 404)
    image = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+nmR0AAAAASUVORK5CYII=")
    headers = {"authorization": api.auth_header, "content-type": "image/png"}
    code, _, body = baseline.http(origin + wallpaper, method="POST", body=image, headers=headers)
    check("wallpaper_binary_upload", code == 200 and json.loads(body).get("size") == len(image))
    code, returned_headers, body = baseline.http(origin + wallpaper, headers={"authorization": api.auth_header})
    check("wallpaper_binary_roundtrip", code == 200 and body == image
          and returned_headers.get("content-type", "").startswith("image/png")
          and returned_headers.get("cache-control") == "no-store")
    code, _, _ = baseline.http(origin + wallpaper, method="POST", body=b"not an image", headers=headers)
    check("wallpaper_bad_magic_preserves_previous", code == 400
          and (data / "custom-wallpaper.bin").read_bytes() == image)
    baseline.api_json(api, wallpaper, "DELETE")
    check("wallpaper_explicit_delete", not (data / "custom-wallpaper.bin").exists()
          and baseline.http(origin + wallpaper, headers={"authorization": api.auth_header})[0] == 404)
    check("studio_off_and_bytes_independent", studio.read_bytes() == before_studio)


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for key, item in value.items():
            yield from strings(key)
            yield from strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from strings(item)


def check_clients(api, home, appdata, gateway_key, gateway_port, workspace, process, check):
    route = "/_cathorizon/client-integrations"
    alias = "/_larpcode/unlimited"
    store = home / ".cathorizon/client-integrations"
    claude, codex = home / ".claude/settings.json", home / ".codex/config.toml"
    claude.parent.mkdir()
    codex.parent.mkdir()
    original = {
        "claude-code": b'// Preserve this comment.\r\n{"model":"personal","env":{"KEEP":"local"},"permissions":{"allow":[]}}\r\n',
        "codex": b'# Preserve default and reasoning.\nmodel = "personal"\nmodel_reasoning_effort = "high"\n',
    }
    claude.write_bytes(original["claude-code"])
    codex.write_bytes(original["codex"])
    manual_files = [appdata / "Cursor/User/settings.json", home / ".cursor/settings.json",
                    home / ".gemini/antigravity/gambiarra-unlimited.json", home / ".gemini/settings.json"]
    for file in manual_files:
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(b'{"synthetic_manual_client":"preserve"}\n')
    manual_before = {file: file.read_bytes() for file in manual_files}
    status = baseline.api_json(api, route)
    check("client_status_passive_redacted_four_targets", status.get("ok") is True
          and {row.get("id") for row in status.get("clients", [])} == {"claude-code", "codex", "cursor", "antigravity"}
          and all(row.get("available") is None and row.get("enabled") is False for row in status["clients"])
          and status.get("inspection") == "not_requested" and status.get("quotaEmulation") is False
          and status.get("clientsLaunched") is False and gateway_key not in json.dumps(status)
          and not any(str(home).replace("\\", "/").casefold() in value.replace("\\", "/").casefold()
                      for value in strings(status)) and not store.exists())
    sessions.wait_fixture_catalog(api, process, workspace)
    status = baseline.api_json(api, alias)
    model = sessions.PROVIDER + "/" + sessions.MODEL
    check("client_gateway_model_catalog_exact", model in {row.get("id") for row in status.get("models", [])}
          and status.get("gateway", {}).get("baseURL") == f"http://127.0.0.1:{gateway_port}/v1")
    code, _, _ = api.json_req(route + "/plan", method="POST", data={"client": "claude-code", "model": "xingchi/private"})
    check("client_excluded_model_refused", code == 400 and claude.read_bytes() == original["claude-code"])
    gateway = baseline.api_json(api, "/_larpcode/gateway", "POST", {"enabled": True})
    check("owned_gateway_enabled_for_client_confirmation", gateway.get("status", {}).get("running") is True
          and gateway["status"].get("port") == gateway_port)
    for client, file in (("claude-code", claude), ("codex", codex)):
        planned = baseline.api_json(api, route + "/plan", "POST", {"client": client, "model": model})
        plan = planned.get("plan", {})
        check("client_plan_no_mutation_" + client, plan.get("canSync") is True and plan.get("dryRun") is True
              and plan.get("requiresConsent") is True and plan.get("target", "").startswith("~/")
              and isinstance(plan.get("expiresAt"), (int, float))
              and time.time() * 1000 < plan["expiresAt"] <= time.time() * 1000 + 601000
              and gateway_key not in json.dumps(planned) and file.read_bytes() == original[client])
        confirmed = {"client": client, "planId": plan["planId"], "planHash": plan["planHash"], "confirm": True}
        code, _, _ = api.json_req(alias + "/sync", method="POST", data={**confirmed, "confirm": False})
        check("client_confirmation_required_" + client, code == 409 and file.read_bytes() == original[client])
        edited = original[client] + (b"// Concurrent edit\n" if client == "claude-code" else b"# Concurrent edit\n")
        file.write_bytes(edited)
        code, _, _ = api.json_req(route + "/sync", method="POST", data=confirmed)
        check("client_stale_fingerprint_refused_" + client, code == 409 and file.read_bytes() == edited)
        file.write_bytes(original[client])
        applied = baseline.api_json(api, alias + "/sync", "POST", confirmed)
        saved = file.read_bytes()
        check("client_configured_without_launch_" + client, applied.get("applied") is True
              and applied.get("clientsLaunched") is False and applied.get("client", {}).get("enabled") is True
              and gateway_key not in json.dumps(applied))
        if client == "claude-code":
            document = json.loads("\n".join(line for line in saved.decode().splitlines() if not line.startswith("//")))
            check("claude_preserves_comments_and_environment", saved.startswith(b"// Preserve this comment.\r\n")
                  and document["env"]["KEEP"] == "local" and document["permissions"] == {"allow": []}
                  and document["model"] == model and document["env"]["ANTHROPIC_AUTH_TOKEN"] == gateway_key
                  and document["env"]["ANTHROPIC_BASE_URL"] == f"http://127.0.0.1:{gateway_port}")
        else:
            document = tomllib.loads(saved.decode())
            check("codex_additive_profile_preserves_default_reasoning", saved.startswith(original[client])
                  and document["model"] == "personal" and document["model_reasoning_effort"] == "high"
                  and document["profiles"]["cathorizon"]["model"] == model
                  and document["model_providers"]["cathorizon"]["wire_api"] == "responses"
                  and document["model_providers"]["cathorizon"]["experimental_bearer_token"] == gateway_key)
        bindings = json.loads((store / "state.json").read_bytes())["clients"][client]
        backup = store / "backups" / (bindings["backupID"] + ".json")
        backup_bytes = backup.read_bytes()
        check("client_original_backup_bound_" + client,
              hashlib.sha256(backup_bytes).hexdigest() == bindings["backupHash"]
              and base64.b64decode(json.loads(backup_bytes)["before"]) == original[client])
        restore = baseline.api_json(api, route + "/restore", "POST", {"client": client})["plan"]
        check("client_restore_is_preview_" + client, restore.get("operation") == "restore" and file.read_bytes() == saved)
        restored = baseline.api_json(api, route + "/sync", "POST", {
            "client": client, "planId": restore["planId"], "planHash": restore["planHash"], "confirm": True})
        check("client_restore_exact_and_backup_kept_" + client, restored.get("restored") is True
              and file.read_bytes() == original[client] and backup.read_bytes() == backup_bytes)
    for client in ("cursor", "antigravity"):
        plan = baseline.api_json(api, route + "/plan", "POST", {"client": client, "model": model})["plan"]
        confirmed = {"client": client, "planId": plan["planId"], "planHash": plan["planHash"], "confirm": True}
        code, _, _ = api.json_req(route + "/sync", method="POST", data=confirmed)
        exported = baseline.api_json(api, alias + "/export", "POST", confirmed)
        document = json.loads(exported["content"])
        check("manual_client_export_redacted_" + client, plan.get("canSync") is False and code == 409
              and exported.get("containsGatewayCredential") is False and document["apiKey"] == "<CATHORIZON_GATEWAY_KEY>"
              and gateway_key not in json.dumps(exported) and document["model"] == model
              and document["baseURL"] == f"http://127.0.0.1:{gateway_port}/v1")
        exported = baseline.api_json(api, route + "/export", "POST", {**confirmed, "includeCredential": True})
        check("manual_export_credential_explicit_" + client, exported.get("containsGatewayCredential") is True
              and json.loads(exported["content"])["apiKey"] == gateway_key
              and all(file.read_bytes() == content for file, content in manual_before.items()))
    code, _, _ = api.json_req(route + "/plan", method="POST", data={"client": "codex", "model": model},
                              extra_headers={"Origin": "https://foreign.invalid"})
    check("client_foreign_origin_refused", code == 403)
    final = baseline.api_json(api, alias)
    check("client_final_status_restored_without_claimed_quota", final.get("quotaEmulation") is False
          and all(row.get("configured") is False for row in final["clients"])
          and claude.read_bytes() == original["claude-code"] and codex.read_bytes() == original["codex"])
    baseline.api_json(api, "/_larpcode/gateway", "POST", {"enabled": False})
    check("owned_gateway_disabled_after_client_checks", baseline.api_json(api, "/_larpcode/gateway")["status"]["running"] is False)


def seed_web_accounts(data):
    root = data / "web-models"
    root.mkdir()
    seed = {provider: {"activeAccountId": "default", "slots": []} for provider in ("chatgpt", "claude", "gemini", "grok")}
    seed["chatgpt"]["slots"] = [
        {"id": "default", "connected": True, "accountLabel": "Synthetic QA 1",
         "quota": {"status": "exhausted", "remaining": 0, "resetAt": "2030-01-01T00:00:00Z", "source": "live_api"},
         "opaqueField": "preserve-local", "userAgent": "synthetic-private-ua"},
        {"id": "qa-second", "connected": True, "accountLabel": "Synthetic QA 2", "cooldownUntil": "2030-01-01T00:00:00Z",
         "quota": {"status": "exhausted", "remaining": 0, "resetAt": "2030-01-01T00:00:00Z", "source": "live_api"}},
    ]
    (root / "accounts.json").write_text(json.dumps(seed), encoding="utf-8")


def check_web_accounts(api, data, check):
    route = "/_larpcode/web-models"
    root = data / "web-models"
    accounts = root / "accounts.json"
    before = accounts.read_bytes()
    status = baseline.api_json(api, route + "/status")
    providers = status.get("providers", [])
    chat = next((row for row in providers if row.get("id") == "chatgpt"), {})
    check("web_four_provider_status_passive", status.get("ok") is True
          and {row.get("id") for row in providers} == {"chatgpt", "claude", "gemini", "grok"}
          and chat.get("activeAccountId") == "default" and chat.get("accounts") == chat.get("slots")
          and len(chat.get("accounts", [])) == 2 and accounts.read_bytes() == before
          and all(not row.get("loginWindowOpen") and not row.get("headlessWarm") for row in providers)
          and not (root / "profiles").exists())
    check("web_private_metadata_excluded", "synthetic-private-ua" not in json.dumps(status)
          and "preserve-local" not in json.dumps(status))
    for action in ("browser", "login", "verify", "close-browser", "disconnect", "test", "select-account", "reset-cooldown", "refresh-quota"):
        code, _, _ = api.json_req(route + "/" + action, method="POST", data={"provider": "chatgpt", "path": "auto"}, authenticated=False)
        check("web_action_auth_" + action, code == 401 and accounts.read_bytes() == before)
    changed = baseline.api_json(api, route + "/select-account", "POST", {"provider": "chatgpt", "accountId": "qa-second"})
    chat = next(row for row in changed["providers"] if row["id"] == "chatgpt")
    check("web_account_selected_without_browser", chat.get("activeAccountId") == "qa-second"
          and not chat.get("headlessWarm") and not chat.get("loginWindowOpen") and not (root / "profiles").exists())
    result = baseline.api_json(api, route + "/reset-cooldown", "POST", {"provider": "chatgpt", "accountId": "qa-second"})
    chat = next(row for row in result["providers"] if row["id"] == "chatgpt")
    second = next(row for row in chat["accounts"] if row["id"] == "qa-second")
    check("web_cooldown_reset_preserves_remote_exhaustion", result.get("localOnly") is True
          and "cooldownUntil" not in second and second.get("quota", {}).get("status") == "exhausted"
          and second["quota"].get("remaining") == 0 and second["quota"].get("resetAt") == "2030-01-01T00:00:00Z"
          and chat.get("poolExhausted") is True and chat.get("readyAccountsCount") == 0)
    code, _, response = api.json_req(route + "/refresh-quota", method="POST", data={"provider": "claude"})
    check("web_empty_pool_quota_refresh_is_error", code == 400 and response.get("ok") is False
          and not (root / "profiles").exists())
    result = baseline.api_json(api, route + "/browser", "POST", {"path": "auto"})
    check("web_browser_auto_explicit_without_launch", "selectedBrowserPath" not in result and not (root / "profiles").exists())
    code, _, response = api.json_req(route + "/browser", method="POST", data={"installChromium": True})
    check("web_unsupported_browser_install_refused", code == 400 and response.get("ok") is False)
    preserved = accounts.read_bytes()
    code, _, _ = api.json_req(route + "/select-account", method="POST", data={"provider": "chatgpt", "accountId": "../escape"})
    check("web_account_traversal_refused", code == 400 and accounts.read_bytes() == preserved)
    code, _, _ = api.json_req(route + "/reset-cooldown", method="POST", data={"provider": "chatgpt"},
                              extra_headers={"Origin": "https://foreign.invalid"})
    check("web_foreign_origin_refused", code == 403 and accounts.read_bytes() == preserved)
    document = json.loads(preserved)
    first = next(row for row in document["chatgpt"]["slots"] if row["id"] == "default")
    check("web_unknown_local_metadata_preserved", first.get("opaqueField") == "preserve-local"
          and first.get("userAgent") == "synthetic-private-ua")
    try:
        accounts.write_bytes(b"{broken synthetic accounts")
        code, _, response = api.json_req(route + "/status")
        check("web_corrupt_accounts_error_preserves_bytes", code == 500 and response.get("ok") is False
              and accounts.read_bytes() == b"{broken synthetic accounts")
    finally:
        accounts.write_bytes(preserved)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute", action="store_true", required=True)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--engine-sha256", required=True)
    parser.add_argument("--compiled-inputs", type=Path, required=True)
    parser.add_argument("--compiled-inputs-sha256", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    engine, manifest = qa.regular(args.engine), qa.regular(args.compiled_inputs)
    qa.require(qa.digest(engine) == args.engine_sha256, "Engine hash differs")
    content = manifest.read_bytes()
    qa.require(hashlib.sha256(content).hexdigest() == args.compiled_inputs_sha256, "Compiled manifest differs")
    assets = qa.expected_assets(json.loads(content), args.engine_sha256, engine.stat().st_size, VERSION)
    output = qa.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    report = {"schema_version": 1, "version": VERSION, "status": "failed", "checks": [],
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
              "engine_sha256": args.engine_sha256, "compiled_inputs_sha256": args.compiled_inputs_sha256,
              "harnesses": [{"path": "tools/" + name, "sha256": qa.digest(Path(__file__).parent / name)}
                            for name in ("check_070_product.py", "check_070_compiled_panels.py", "check_070_session_runtime.py")],
              "personal_profile_used": False, "external_model_called": False,
              "external_client_configuration_changed": False}
    process = job = fixture = worker = None
    files = ExitStack()
    sensitive = set()

    def check(name, condition):
        report["checks"].append({"name": name, "passed": bool(condition)})
        qa.require(condition, name)

    try:
        fixture = RelayFixture()
        worker = threading.Thread(target=fixture.serve_forever, daemon=True)
        worker.start()
        password = secrets.token_urlsafe(32)
        sensitive.add(password)
        profile = output / "profile"
        env = infra.build_isolated_env(profile, password)
        config = sessions.fixture_config(f"http://127.0.0.1:{fixture.server_port}/v1")
        config_file = Path(env["OPENCODE_CONFIG_DIR"]) / "opencode.json"
        config_file.write_text(json.dumps(config), encoding="utf-8")
        env.update(OPENCODE_CONFIG=str(config_file), OPENCODE_CONFIG_CONTENT=json.dumps(config),
                   CATHORIZON_IMPORT_OPENCODE="0", GAMBIARRA_NATIVE_RUST="0")
        data = Path(env["XDG_DATA_HOME"]) / "opencode"
        (data / "larpcode-settings.json").write_text(json.dumps({
            "localGatewayEnabled": False, "autoRotate": False, "freeFallback": False,
            "marketplaceApiKey": "", "egress": "warp"}), encoding="utf-8")
        (data / "larpcode-abliterated.json").write_text('{"enabled":false,"profile":"auto","autoGenerate":false}', encoding="utf-8")
        before_autojb = (data / "larpcode-abliterated.json").read_bytes()
        seed_web_accounts(data)
        workspace = profile / "workspace"
        workspace.mkdir()
        origin = f"http://127.0.0.1:{infra.reserve_loopback_port({4198, 4199, 8787, fixture.server_port})}"
        gateway_port = infra.reserve_loopback_port({4198, 4199, 8787, fixture.server_port, int(origin.rsplit(":", 1)[1])})
        gateway_key = "cathorizon-" + secrets.token_urlsafe(24)
        sensitive.add(gateway_key)
        settings = json.loads((data / "larpcode-settings.json").read_bytes())
        settings.update(localGatewayPort=gateway_port, localGatewayApiKey=gateway_key)
        (data / "larpcode-settings.json").write_text(json.dumps(settings), encoding="utf-8")
        api = infra.LoopbackClient(origin, password, sensitive)
        sensitive.add(api.auth_header)
        import smoke_installer_ui as gui
        try:
            lock = files.enter_context(gui.LockedImage(gui.Windows(), engine))
            check("locked_engine_identity", lock.fingerprint() == args.engine_sha256)
            stdout = files.enter_context((output / "stdout.private.log").open("xb"))
            stderr = files.enter_context((output / "stderr.private.log").open("xb"))
            process, job, ready = owned.start_owned_engine([str(engine), "serve", "--hostname", "127.0.0.1", "--port",
                origin.rsplit(":", 1)[1]], workspace, env, output, stdout, stderr)
            info = lifecycle.wait_owned_ready(api, process, job, engine, ready)
            check("owned_engine_ready_before_contracts", True)
            check("owned_pid_version", str(info.get("version", "")).split("+")[0] == VERSION
                  and info.get("pid") in job.pids() and job.image(info["pid"]) == str(engine))
            for name in ("index.html", "_assets/index-DwT3m3xH.js", "_assets/index-DQ8o4doe.js",
                         "_assets/cathorizon-ui-bootstrap.js",
                         "_assets/cathorizon-client-integrations.js", "_assets/cathorizon-client-integrations.css",
                         "_assets/shell-LvijhyD3.js", "_assets/shell-CmccDd-N.js", "_assets/cathorizon-studio.js",
                         "_assets/logo-_3Tz97HL.js", "docs/index.html", "docs/docs.js", "docs/docs.css",
                         "docs/cathorizon-icon.png", "docs/favicon.png"):
                code, _, body = baseline.http(origin + "/" + name, headers={"authorization": api.auth_header})
                check("compiled_asset_" + name, code == 200 and hashlib.sha256(body).hexdigest() == assets[name]["sha256"])
            relay_port = infra.reserve_loopback_port({4198, 4199, 8787, fixture.server_port,
                                                      gateway_port, int(origin.rsplit(":", 1)[1])})
            baseline.api_json(api, baseline.PREFIX, "POST", {"enabled": True, "port": relay_port})
            for name, package, version, suffix in (
                ("responses", "@opencode/ai/providers/openai/responses", "/v1", "/responses"),
                ("chat", "@opencode/ai/providers/openai-compatible", "/v1", "/chat/completions"),
                ("gemini", "@opencode/ai/providers/google", "/v1beta", "/models/fixture-model:streamGenerateContent?alt=sse"),
            ):
                provider = "fixture-" + name
                saved = baseline.api_json(api, baseline.PREFIX + "/provider", "POST", {
                    "id": provider, "name": provider, "package": package, "baseURL": f"http://127.0.0.1:{fixture.server_port}" + version,
                    "models": ["fixture-model"], "apiKey": "local-fixture-provider-key", "proxy": True})
                check("save_provider_" + name, saved.get("ok") is True
                      and "local-fixture-provider-key" not in json.dumps(saved))
                proxy = json.loads((data / "cathorizon-provider-proxy.json").read_bytes())
                sensitive.add(proxy["token"])
                request, authentication, response = baseline.relay_contract(name)
                code, headers, received = baseline.http(f"http://127.0.0.1:{relay_port}/providers/{provider}" + suffix,
                    method="POST", body=request, headers={baseline.AUTH_HEADER: proxy["token"],
                    "content-type": "application/json", "x-native-header": "preserved", **authentication})
                check("relay_fixture_received_" + name, len(fixture.calls) == {"responses": 1, "chat": 2, "gemini": 3}[name])
                observed = fixture.calls[-1]
                check("native_relay_preserved_" + name, code == 200 and received == response
                      and headers.get("content-type", "").startswith("text/event-stream")
                      and observed["path"] == version + suffix
                      and observed["headers"].get("x-native-header") == "preserved"
                      and baseline.valid_fixture_request(name, observed["body"], observed["headers"]))
            check("three_explicit_local_relay_requests", len(fixture.calls) == 3)
            baseline.api_json(api, baseline.PREFIX, "POST", {"enabled": False})
            check("relay_off_preserved", baseline.api_json(api, baseline.PREFIX)["status"]["running"] is False
                  and json.loads((data / "cathorizon-provider-proxy.json").read_bytes())["enabled"] is False)
            for route in ("/_larpcode/ui-state", "/_larpcode/web-models/status", "/_larpcode/unlimited"):
                check("management_auth_" + route, baseline.http(origin + route)[0] == 401)
            check_ui_storage(api, data, origin, check)
            check_web_accounts(api, data, check)
            check_clients(api, Path(env["USERPROFILE"]), Path(env["APPDATA"]), gateway_key, gateway_port, workspace, process, check)
            report["browser"] = panels.exercise(origin, password, output, assets, check)
            check("compiled_panels_passed", report["browser"]["success"] is True)
            check("autojb_off_bytes_preserved", (data / "larpcode-abliterated.json").read_bytes() == before_autojb)
            check("no_additional_upstream_requests", len(fixture.calls) == 3)
            report["status"] = "passed_compiled_update_contracts"
        finally:
            # The engine image and logs remain open until the private Job is stopped below.
            pass
    except Exception as error:
        report["error"] = infra.redact_text(type(error).__name__ + ": " + str(error)[:900], sensitive)
    finally:
        if process is not None:
            try:
                report["cleanup"] = owned.stop_owned_engine(process, job)
                if not report["cleanup"].get("exited") or not report["cleanup"].get("tree_termination_confirmed"):
                    report["status"] = "failed"
            except Exception as error:
                report.update(status="failed", cleanup_error_class=type(error).__name__)
        if fixture is not None:
            try:
                report["fixture_cleanup"] = lifecycle.close_fixture(fixture, worker)
            except Exception as error:
                report.update(status="failed", fixture_cleanup_error_class=type(error).__name__)
            if len(fixture.calls) != 3:
                report.update(status="failed", late_fixture_calls_detected=True)
        try:
            files.close()
        except Exception as error:
            report.update(status="failed", resource_cleanup_error_class=type(error).__name__)
        report["limits"] = ["Disposable profile and local fixtures; no remote model, personal account or external client launch.",
                            "Source unit tests and browser proofs cover further behavior separately; route presence alone is not full functionality."]
        def sanitized(value):
            if isinstance(value, dict):
                return {key: sanitized(item) for key, item in value.items()}
            if isinstance(value, list):
                return [sanitized(item) for item in value]
            if isinstance(value, str):
                return infra.redact_text(value, sensitive)
            return value
        (output / "result.json").write_text(json.dumps(sanitized(report), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]), "report": str(output / "result.json"), "error": report.get("error")}))
    return int(report["status"] != "passed_compiled_update_contracts")


if __name__ == "__main__":
    raise SystemExit(main())
