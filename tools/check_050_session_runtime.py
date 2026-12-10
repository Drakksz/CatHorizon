#!/usr/bin/env python3
"""Verify session usage on an exact compiled engine and local SSE fixture.

Runtime requires --execute. All sessions/configuration live in a disposable
Temp/opencode profile. Browser navigation uses canonical session URLs; no
history replacement, test setSession, UI response substitution or remote model.
--self-test exercises only pure fixture/guard helpers and opens no listener.
"""
from __future__ import annotations

import argparse
import base64
from contextlib import ExitStack
from datetime import datetime, timezone
import json
import math
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import unittest
from unittest import mock
import urllib.parse

import check_050_installed_ui as qa
import check_studio_020 as infra
from run_050_installed_ui import dismiss_onboarding


PROVIDER, MODEL = "verifier", "usage-fixture"
PRICING = {"input": 1, "output": 2, "cache": {"read": 0.25, "write": 0.5}}
TURNS = {
    "USAGE_FIXTURE_FIRST_050": {"input": 1200, "output": 350, "reasoning": 80, "cache": {"read": 240, "write": 40}},
    "USAGE_FIXTURE_SECOND_050": {"input": 2000, "output": 550, "reasoning": 90, "cache": {"read": 310, "write": 70}},
    "USAGE_FIXTURE_OTHER_050": {"input": 13, "output": 7, "reasoning": 0, "cache": {"read": 0, "write": 0}},
}
DISABLED_PLUGINS = (
    "opencode.models.dev", "opencode.warming", "larpcode.auto-rotate", "larpcode.spoof.user-agent",
    "larpcode.provider.keyless", "larpcode.provider.public-chat-bridge", "larpcode.provider.web-models",
    "larpcode.provider.puter", "larpcode.provider.pollinations", "gambiarra.provider.beaverai",
    "larpcode.provider.custom-key-rotation", "opencode.provider.ollama", "opencode.provider.lmstudio",
    "opencode.provider.vllm", "opencode.provider.amazon.bedrock", "opencode.provider.azure",
    "opencode.provider.cerebras", "opencode.provider.chatgpt", "opencode.provider.cloudflare.ai.gateway",
    "opencode.provider.cloudflare.workers.ai", "opencode.provider.databricks", "opencode.provider.digitalocean",
    "opencode.provider.github.copilot", "opencode.provider.gitlab", "opencode.provider.google.vertex",
    "opencode.provider.kilo", "opencode.provider.llmgateway", "opencode.provider.modal", "opencode.provider.neon",
    "opencode.provider.nvidia", "opencode.provider.openai", "opencode.provider.openrouter", "opencode.provider.poe",
    "opencode.provider.sap.ai.core", "opencode.provider.snowflake.cortex", "opencode.provider.xai", "opencode.provider.zenmux",
)


def cumulative(*turns):
    result = {"input": 0, "output": 0, "reasoning": 0, "cache": {"read": 0, "write": 0}}
    for turn in turns:
        for name in ("input", "output", "reasoning"):
            result[name] += turn[name]
        for name in ("read", "write"):
            result["cache"][name] += turn["cache"][name]
    return result


def expected_cost(tokens):
    return (tokens["input"] + 2 * (tokens["output"] + tokens["reasoning"])
            + 0.25 * tokens["cache"]["read"] + 0.5 * tokens["cache"]["write"]) / 1_000_000


def fixture_frames(marker):
    tokens = TURNS[marker]
    prompt = tokens["input"] + tokens["cache"]["read"] + tokens["cache"]["write"]
    completion = tokens["output"] + tokens["reasoning"]
    shared = {"id": "chatcmpl-usage-fixture", "object": "chat.completion.chunk", "created": 1, "model": MODEL}
    events = [
        {**shared, "choices": [{"index": 0, "delta": {"role": "assistant", "content": "Confirmação local "}, "finish_reason": None}]},
        {**shared, "choices": [{"index": 0, "delta": {"content": marker}, "finish_reason": None}]},
        {**shared, "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]},
        {**shared, "choices": [], "usage": {
            "prompt_tokens": prompt, "completion_tokens": completion, "total_tokens": prompt + completion,
            "prompt_tokens_details": {"cached_tokens": tokens["cache"]["read"], "cache_write_tokens": tokens["cache"]["write"]},
            "completion_tokens_details": {"reasoning_tokens": tokens["reasoning"]},
        }},
    ]
    return [*(f"data: {json.dumps(event, ensure_ascii=False)}\n\n".encode("utf-8") for event in events), b"data: [DONE]\n\n"]


def request_marker(payload):
    qa.require(isinstance(payload, dict) and payload.get("model") == MODEL, "Unexpected fixture model")
    qa.require(payload.get("stream") is True and not payload.get("tools"), "Fixture requires SSE with no tools")
    users = [message for message in payload.get("messages", []) if isinstance(message, dict) and message.get("role") == "user"]
    qa.require(bool(users), "Fixture request has no user message")
    content = users[-1].get("content")
    if isinstance(content, list):
        content = "".join(part.get("text", "") for part in content if isinstance(part, dict) and part.get("type") == "text")
    markers = [marker for marker in TURNS if isinstance(content, str) and marker in content]
    qa.require(len(markers) == 1, "Unexpected model call outside the three admitted fixture prompts")
    return markers[0]


class UsageFixture(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self):
        self.calls, self.errors = [], []
        self.lock = threading.Lock()
        super().__init__(("127.0.0.1", 0), UsageHandler)


class UsageHandler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        try:
            qa.require(urllib.parse.urlsplit(self.path).path == "/v1/chat/completions", "Unexpected local provider route")
            size = int(self.headers.get("Content-Length", "0"))
            qa.require(0 < size <= 2 * 1024 * 1024, "Fixture request body outside limit")
            marker = request_marker(json.loads(self.rfile.read(size)))
            with self.server.lock:
                self.server.calls.append(marker)
            frames = fixture_frames(marker)
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Content-Length", str(sum(map(len, frames))))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            for frame in frames:
                self.wfile.write(frame)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            self.server.errors.append("Product closed the local SSE fixture connection")
        except Exception as error:
            self.server.errors.append(str(error)[:500])
            self.send_error(400, "Invalid usage fixture request")


def fixture_config(base_url):
    uri = urllib.parse.urlsplit(base_url)
    qa.require(uri.scheme == "http" and uri.hostname == "127.0.0.1" and uri.port
               and uri.path == "/v1" and not uri.username and not uri.password
               and not uri.query and not uri.fragment, "Fixture provider must be explicit loopback /v1")
    return {
        "update": "disable", "model": f"{PROVIDER}/{MODEL}",
        "plugins": ["-" + plugin for plugin in DISABLED_PLUGINS],
        "providers": {PROVIDER: {
            "name": "Local usage verifier", "package": "@opencode/ai/providers/openai-compatible",
            "settings": {"baseURL": base_url, "apiKey": "local-fixture-only"},
            "models": {MODEL: {"name": "Usage fixture", "modelID": MODEL,
                               "capabilities": {"tools": False, "input": ["text"], "output": ["text"]},
                               "limit": {"context": 8192, "output": 2048}, "cost": PRICING}},
        }},
    }


def session_payload(title, workspace):
    # The API uses Model.Ref with providerID; browser projections may use provider.id.
    return {"title": title, "agent": "build", "location": {"directory": str(workspace)},
            "model": {"providerID": PROVIDER, "id": MODEL},
            "permissions": [{"action": "*", "resource": "*", "effect": "deny"}]}


def canonical_session_path(origin, session_id):
    qa.loopback_url(origin)
    qa.require(re.fullmatch(r"ses_[A-Za-z0-9_-]+", session_id), "Invalid session route ID")
    key = base64.urlsafe_b64encode(origin.encode("utf-8")).decode("ascii").rstrip("=")
    return f"/server/{key}/session/{session_id}"


def api_data(client, path, method="GET", data=None, timeout=8):
    code, _, body = client.json_req(path, method=method, data=data, timeout=timeout)
    qa.require(code == 200 and isinstance(body, dict) and "data" in body, f"Product API failed: {method} {path} HTTP {code}")
    return body["data"]


def model_identity(value):
    if not isinstance(value, dict) or not isinstance(value.get("id"), str) or not value["id"]:
        return None
    provider = value.get("providerID")
    if "providerID" in value and (not isinstance(provider, str) or not provider):
        return None
    if "provider" in value:
        nested = value["provider"]
        if not isinstance(nested, dict) or not isinstance(nested.get("id"), str) or not nested["id"]:
            return None
        if provider is not None and provider != nested["id"]:
            return None
        provider = nested["id"]
    return (provider, value["id"]) if provider else None


def wait_fixture_catalog(client, process, workspace, timeout=12):
    # /api/model may expose an empty snapshot while a cold Location activates plugins.
    route = "/api/model?" + urllib.parse.urlencode({"location[directory]": str(workspace)})
    deadline = time.monotonic() + timeout
    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError("Product catalog did not expose the exact fixture model within the bounded readiness timeout")
        qa.require(process.poll() is None, "Owned engine exited during catalog readiness")
        catalog = api_data(client, route, timeout=min(2, remaining))
        qa.require(isinstance(catalog, list), "Product model catalog must be an array")
        if any(model_identity(row) == (PROVIDER, MODEL) for row in catalog):
            return catalog
        time.sleep(min(0.2, max(0, deadline - time.monotonic())))


def wait_completed(client, session_id, expected, process, page, timeout=35):
    deadline = time.monotonic() + timeout
    last = None
    while time.monotonic() < deadline:
        qa.require(process.poll() is None, "Owned engine exited during fixture turn")
        last = api_data(client, f"/api/session/{session_id}")
        active = api_data(client, "/api/session/active")
        if last.get("tokens") == expected and session_id not in active and last.get("time", {}).get("idle"):
            qa.require(math.isclose(last.get("cost", -1), expected_cost(expected), abs_tol=1e-10), "Session cost differs from fixture pricing")
            qa.require(model_identity(last.get("model")) == (PROVIDER, MODEL), "Public session model identity differs from the exact fixture model")
            return last
        page.wait_for_timeout(100)
    raise TimeoutError("Product session did not record the expected cumulative fixture tokens and idle state")


def analytics_matches(payload, tokens):
    if not isinstance(payload, dict) or payload.get("ok") is not True or payload.get("days") != 84:
        return False
    total = qa.token_total(tokens)
    expected = {"input": tokens["input"], "output": tokens["output"], "reasoning": tokens["reasoning"],
                "cacheRead": tokens["cache"]["read"], "cacheWrite": tokens["cache"]["write"],
                "total": total, "todayTokens": total}
    totals = payload.get("totals")
    if not isinstance(totals, dict) or any(totals.get(key) != value for key, value in expected.items()):
        return False
    models = payload.get("models")
    if not isinstance(models, list):
        return False
    selected = [row for row in models if isinstance(row, dict) and row.get("provider") == PROVIDER and row.get("id") == MODEL]
    return len(selected) == 1 and all(selected[0].get(key) == expected[key] for key in ("input", "output", "reasoning", "total"))


def wait_fixture_analytics(client, process, tokens, report, timeout=25):
    qa.require(0 < timeout <= 25, "Analytics readiness timeout must be at most 25 seconds")
    route = "/_larpcode/usage/analytics?days=84"
    started = time.monotonic()
    deadline = started + timeout
    evidence = {"path": route, "expected_total": qa.token_total(tokens), "backend_cache_ttl_seconds": 15,
                "timeout_seconds": timeout, "force_requested": False, "verified": False, "samples": [],
                "delay_measured_from": "first analytics GET after the three completed local fixture turns"}
    report["profile_analytics"] = evidence
    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            evidence["elapsed_seconds"] = round(time.monotonic() - started, 3)
            raise TimeoutError("Profile analytics did not expose the exact total, today and fixture model tokens within 25 seconds")
        qa.require(process.poll() is None, "Owned engine exited during analytics readiness")
        code, _, payload = client.json_req(route, timeout=min(2, remaining))
        elapsed = round(time.monotonic() - started, 3)
        totals = payload.get("totals", {}) if isinstance(payload, dict) else {}
        models = payload.get("models", []) if isinstance(payload, dict) else []
        evidence["samples"].append({"elapsed_seconds": elapsed, "http_status": code,
                                    "total": totals.get("total") if isinstance(totals, dict) else None,
                                    "todayTokens": totals.get("todayTokens") if isinstance(totals, dict) else None,
                                    "models": models})
        evidence["last_api_response"] = payload
        evidence["elapsed_seconds"] = elapsed
        qa.require(code == 200, f"Profile analytics returned HTTP {code}; API evidence retained")
        if analytics_matches(payload, tokens):
            evidence["verified"] = True
            return payload
        time.sleep(min(1, max(0, deadline - time.monotonic())))


def counter_matches(page, expected_total):
    page.wait_for_function("""expected => {
      const node = document.querySelector('[data-slot="composer-usage"]');
      const total = /^Uso da sessão: ([\\d.]+) tokens/.exec(node?.title || '');
      return node?.dataset.cathorizonUsageBound === 'true' && total && Number(total[1].replaceAll('.', '')) === expected;
    }""", arg=expected_total, timeout=15000)


def navigate_session(page, origin, session_id):
    # Drive the actual route, never override history or the usage controller state.
    href = canonical_session_path(origin, session_id)
    link = page.locator(f'a[href="{href}"]:visible').first
    if link.count():
        link.click()
    else:
        page.goto(origin + href, wait_until="domcontentloaded")
    page.wait_for_url("**" + href, timeout=15000)
    dismiss_onboarding(page)
    page.locator('[data-component="composer-editor"][contenteditable="true"]:visible').first.wait_for()


def panel_values(panel):
    return panel.locator(".ch-usage-session .ch-usage-stats .ch-usage-stat").evaluate_all("""nodes => nodes.map(node => ({
      label:node.querySelector('.ch-usage-stat-detail')?.textContent || '',
      value:node.querySelector('.ch-usage-stat-value')?.textContent || ''
    }))""")


def inspect_panel(page, session_id, tokens, check):
    from playwright.sync_api import expect
    button = page.locator('[data-slot="composer-usage"]:visible').first
    button.click()
    panel = page.locator("dialog.ch-usage-dialog")
    expect(panel).to_be_visible()
    expect(panel.locator(".ch-usage-meta")).to_contain_text(session_id)
    expect(panel.locator(".ch-usage-session")).to_contain_text(f"{PROVIDER}/{MODEL}")
    expect(panel.locator(".ch-usage-session")).to_contain_text("janela 8.192 tokens")
    expect(panel.locator(".ch-usage-status")).to_contain_text("Ociosa")
    expected = [qa.token_total(tokens), tokens["input"], tokens["output"], tokens["reasoning"], tokens["cache"]["read"], tokens["cache"]["write"]]
    rows = panel_values(panel)
    qa.require(len(rows) == 8, "Usage panel must expose the eight session metrics")
    values = [int(re.match(r"[\d.]+", row["value"])[0].replace(".", "")) for row in rows[:6]]
    check("panel_session_total_input_output_reasoning_cache", values == expected, {"observed": values, "expected": expected})
    cost = float(re.sub(r"[^\d,]", "", rows[6]["value"]).replace(",", "."))
    check("panel_cost_matches_recorded_session", abs(cost - round(expected_cost(tokens), 4)) < 0.00001,
          {"displayed": cost, "session_cost": expected_cost(tokens)})
    refresh = panel.get_by_role("button", name="Atualizar", exact=True)
    with page.expect_response(lambda response: urllib.parse.urlsplit(response.url).path == f"/api/session/{session_id}"):
        refresh.click()
    expect(refresh).to_be_focused()
    check("panel_refresh_keeps_button_focus", True)
    return panel, button


def runtime(args):
    from playwright.sync_api import expect, sync_playwright
    qa.require(os.name == "nt", "This compiled-engine verifier targets Windows")
    for value in (args.engine_sha256, args.compiled_inputs_sha256):
        qa.require(re.fullmatch(r"[a-fA-F0-9]{64}", value or ""), "Invalid explicit SHA-256")
    engine, manifest = qa.regular(args.engine), qa.regular(args.compiled_inputs)
    qa.require(qa.digest(engine) == args.engine_sha256.lower(), "Compiled engine SHA-256 differs")
    qa.require(qa.digest(manifest) == args.compiled_inputs_sha256.lower(), "Compiled manifest SHA-256 differs")
    expected_assets = qa.expected_assets(json.loads(manifest.read_bytes()), args.engine_sha256, engine.stat().st_size, args.version)
    output = qa.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    profile = output / "profile"
    report = {"version": args.version, "status": "failed", "private": True,
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "checks": [], "screenshots": [],
               "page_errors": [], "console_errors": [], "console_error_details": [], "http_error_responses": [],
               "external_requests": [], "unexpected_ui_mutations": [], "local_warmup_requests": [],
              "isolated_profile": True, "remote_model_called": False, "fixture_model_called": False,
              "personal_profile_used": False, "network_rotation_requested": False,
              "identity": {"engine_sha256": args.engine_sha256.lower(), "compiled_inputs_sha256": args.compiled_inputs_sha256.lower()},
              "limits": ["Local SSE exercises real product session persistence and UI, not upstream inference.",
                          "Backend catalogs/rotation/updates disabled; browser permits only this loopback origin.",
                          "Automatic local Whisper warmup is permitted; no audio is submitted and speech recognition is not validated.",
                          "Profile analytics is polled without force for at most 25 seconds; backend cache TTL is 15 seconds."]}
    def check(name, value, evidence=None):
        report["checks"].append({"check": name, "passed": bool(value), "evidence": evidence})
        qa.require(value, name)

    process = fixture = worker = None
    browser = page = None
    sensitive = set()
    try:
        fixture = UsageFixture()
        worker = threading.Thread(target=fixture.serve_forever, daemon=True)
        worker.start()
        password = secrets.token_urlsafe(32)
        sensitive.add(password)
        environment = infra.build_isolated_env(profile, password)
        config = fixture_config(f"http://127.0.0.1:{fixture.server_port}/v1")
        config_file = Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.json"
        config_file.write_text(json.dumps(config), encoding="utf-8")
        environment.update(OPENCODE_CONFIG_CONTENT=json.dumps(config), OPENCODE_CONFIG=str(config_file),
                           CATHORIZON_IMPORT_OPENCODE="0", GAMBIARRA_NATIVE_RUST="0")
        # Only this disposable profile is seeded. The installed operator profile is never read.
        (Path(environment["XDG_DATA_HOME"]) / "opencode/larpcode-settings.json").write_text(
            json.dumps({"localGatewayEnabled": False, "autoRotate": False, "egress": "warp", "freeFallback": False}), encoding="utf-8")
        workspace = profile / "workspace"
        workspace.mkdir()
        origin = f"http://127.0.0.1:{infra.reserve_loopback_port({4199, 8787})}"
        client = infra.LoopbackClient(origin, password, sensitive)
        sensitive.add(client.auth_header)
        import smoke_installer_ui as gui
        with ExitStack() as stack:
            lock = stack.enter_context(gui.LockedImage(gui.Windows(), engine))
            qa.require(lock.fingerprint() == args.engine_sha256.lower(), "Locked engine identity differs")
            stdout = stack.enter_context((output / "engine-stdout.private.log").open("xb"))
            stderr = stack.enter_context((output / "engine-stderr.private.log").open("xb"))
            process = subprocess.Popen([str(engine), "serve", "--hostname", "127.0.0.1", "--port", origin.rsplit(":", 1)[1]],
                                       cwd=workspace, env=environment, stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr,
                                       creationflags=subprocess.CREATE_NO_WINDOW)
            try:
                deadline = time.monotonic() + 45
                info = {}
                while time.monotonic() < deadline:
                    qa.require(process.poll() is None, "Owned engine exited before readiness")
                    try:
                        code, _, info = client.json_req("/api/info", timeout=1)
                        if code == 200 and isinstance(info, dict) and info.get("pid") == process.pid:
                            break
                    except (OSError, ValueError):
                        pass
                    time.sleep(0.1)
                check("authenticated_owned_engine_version", info.get("pid") == process.pid and str(info.get("version", "")).split("+")[0] == args.version)
                catalog = wait_fixture_catalog(client, process, workspace)
                check("public_model_catalog_provider_id", any(model_identity(row) == (PROVIDER, MODEL) for row in catalog))
                sid = api_data(client, "/api/session", "POST", session_payload("Usage runtime A", workspace))["id"]
                other_id = api_data(client, "/api/session", "POST", session_payload("Usage runtime B", workspace))["id"]
                with infra_driver_environment(environment), sync_playwright() as playwright:
                    browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])
                    try:
                        context = browser.new_context(locale="pt-BR", viewport={"width": 1440, "height": 1000},
                                                      extra_http_headers={"Authorization": client.auth_header}, service_workers="block")
                        def guard(route):
                            request = route.request
                            uri = urllib.parse.urlsplit(request.url)
                            if f"{uri.scheme}://{uri.netloc}" != origin:
                                report["external_requests"].append(uri.hostname)
                                return route.abort("blockedbyclient")
                            if request.method not in {"GET", "HEAD", "OPTIONS"} and not (
                                request.method == "POST" and (re.fullmatch(r"/api/session/ses_[\w-]+/view", uri.path)
                                or uri.path == "/api/worktree/refresh" or qa.is_local_warmup(request.method, uri.path)
                                or qa.is_read_only_rpc(request.method, uri.path))):
                                report["unexpected_ui_mutations"].append({"method": request.method, "path": uri.path})
                                return route.abort("blockedbyclient")
                            qa.record_local_warmup(request.method, uri.path, report)
                            return route.continue_()
                        context.route("**/*", guard)
                        def websocket_guard(socket):
                            uri = urllib.parse.urlsplit(socket.url)
                            if uri.scheme == "ws" and f"http://{uri.netloc}" == origin:
                                socket.connect_to_server()
                            else:
                                report["external_requests"].append(uri.hostname)
                                socket.close(code=1008, reason="offline fixture")
                        context.route_web_socket("**/*", websocket_guard)
                        page = context.new_page()
                        page.set_default_timeout(10000)
                        page.on("pageerror", lambda error: report["page_errors"].append(str(error)[:700]))
                        page.on("console", lambda message: qa.record_console_error(message, origin, report))
                        page.on("response", lambda response: qa.record_http_error(response, origin, report))
                        page.goto(origin, wait_until="domcontentloaded")
                        dismiss_onboarding(page)
                        qa.verify_http_assets(context, origin, expected_assets, qa.REQUIRED_ASSETS, report)
                        navigate_session(page, origin, sid)
                        first = TURNS["USAGE_FIXTURE_FIRST_050"]
                        api_data(client, f"/api/session/{sid}/prompt", "POST", {"text": "USAGE_FIXTURE_FIRST_050"})
                        report["fixture_model_called"] = True
                        wait_completed(client, sid, first, process, page)
                        counter_matches(page, qa.token_total(first))
                        check("first_turn_inline_counter_matches_real_get", True, {"total": qa.token_total(first)})
                        qa.shot(page, output, report, "session-first-inline.png")
                        panel, usage = inspect_panel(page, sid, first, check)
                        qa.shot(page, output, report, "session-first-panel.png")
                        panel.get_by_role("button", name="Fechar", exact=True).click()
                        expect(usage).to_be_focused()
                        editor = page.locator('[data-component="composer-editor"][contenteditable="true"]:visible').first
                        editor.click()
                        combined = cumulative(first, TURNS["USAGE_FIXTURE_SECOND_050"])
                        api_data(client, f"/api/session/{sid}/prompt", "POST", {"text": "USAGE_FIXTURE_SECOND_050"})
                        recorded = wait_completed(client, sid, combined, process, page)
                        counter_matches(page, qa.token_total(recorded["tokens"]))
                        expect(panel).to_be_hidden()
                        expect(editor).to_be_focused()
                        check("second_turn_accumulates_without_modal_or_manual_refresh", qa.token_total(combined) > qa.token_total(first),
                              {"before": qa.token_total(first), "after": qa.token_total(combined), "modal_opened": False})
                        qa.shot(page, output, report, "session-second-inline.png")
                        panel, _ = inspect_panel(page, sid, combined, check)
                        qa.shot(page, output, report, "session-second-panel.png")
                        panel.get_by_role("button", name="Fechar", exact=True).click()
                        other = TURNS["USAGE_FIXTURE_OTHER_050"]
                        api_data(client, f"/api/session/{other_id}/prompt", "POST", {"text": "USAGE_FIXTURE_OTHER_050"})
                        wait_completed(client, other_id, other, process, page)
                        navigate_session(page, origin, other_id)
                        counter_matches(page, qa.token_total(other))
                        navigate_session(page, origin, sid)
                        counter_matches(page, qa.token_total(combined))
                        check("canonical_two_session_switch_keeps_distinct_totals", True,
                              {"session_a_total": qa.token_total(combined), "session_b_total": qa.token_total(other)})
                        qa.shot(page, output, report, "canonical-session-return.png")
                        profile_tokens = cumulative(combined, other)
                        analytics = wait_fixture_analytics(client, process, profile_tokens, report)
                        check("profile_analytics_total_today_and_model_after_normal_cache", analytics_matches(analytics, profile_tokens),
                              {"total": analytics["totals"]["total"], "todayTokens": analytics["totals"]["todayTokens"],
                               "models": analytics["models"], "observed_delay_seconds": report["profile_analytics"]["elapsed_seconds"],
                               "backend_cache_ttl_seconds": 15, "force_requested": False})
                        usage = page.locator('[data-slot="composer-usage"]:visible').first
                        with page.expect_response(lambda response: urllib.parse.urlsplit(response.url).path == "/_larpcode/usage/analytics") as refreshed:
                            usage.click()
                        qa.require(refreshed.value.status == 200 and analytics_matches(refreshed.value.json(), profile_tokens),
                                   "Reopened usage panel did not receive the exact real profile analytics")
                        panel = page.locator("dialog.ch-usage-dialog")
                        expect(panel).to_be_visible()
                        history = panel.locator(".ch-usage-analytics")
                        compact_total = page.evaluate("value => new Intl.NumberFormat('pt-BR', {notation:'compact', maximumFractionDigits:1}).format(value)", qa.token_total(profile_tokens))
                        profile_values = history.locator(".ch-usage-stats .ch-usage-stat-value")
                        expect(profile_values.nth(0)).to_have_text(compact_total)
                        expect(profile_values.nth(1)).to_have_text(compact_total)
                        model_row = history.locator(".ch-usage-model").filter(has=page.get_by_text(f"{PROVIDER}/{MODEL}", exact=True))
                        expect(model_row.locator(".ch-usage-model-meta")).to_contain_text(compact_total)
                        check("reopened_usage_shows_real_profile_analytics", qa.token_total(profile_tokens) == 4950,
                              {"api_total": 4950, "displayed_total_and_today": compact_total, "model": f"{PROVIDER}/{MODEL}"})
                        qa.shot(page, output, report, "profile-analytics-real-4950.png")
                        panel.get_by_role("button", name="Fechar", exact=True).click()
                        check("exactly_three_local_fixture_calls", sorted(fixture.calls) == sorted(TURNS) and not fixture.errors,
                              {"calls": fixture.calls, "errors": fixture.errors})
                        check("zero_browser_errors_or_external_requests", not any(report[name] for name in
                              ("page_errors", "console_errors", "http_error_responses", "external_requests", "unexpected_ui_mutations")))
                        report["status"] = "passed_local_session_runtime"
                    except Exception:
                        if page is not None and not page.is_closed():
                            try:
                                qa.shot(page, output, report, "failure-private.png")
                            except Exception:
                                pass
                        raise
                    finally:
                        browser.close()  # Only the disposable Chromium created by this harness.
                        browser = None
            finally:
                stopping, process = process, None
                report["cleanup"] = infra.stop_owned_process(stopping)
    except Exception as error:
        report.update(status="failed", error=type(error).__name__ + ": " + str(error)[:1800])
    finally:
        if process is not None:
            try:
                report["cleanup"] = infra.stop_owned_process(process)
            except Exception as error:
                report.update(status="failed", cleanup_error=type(error).__name__ + ": " + str(error)[:500])
        if fixture is not None:
            fixture.shutdown()
            fixture.server_close()
            report["local_fixture"] = {"calls": fixture.calls, "errors": fixture.errors}
        if worker is not None:
            worker.join(timeout=2)
        cleanup = report.get("cleanup", {})
        if not cleanup.get("exited") or not cleanup.get("tree_termination_confirmed"):
            report["status"] = "failed"
        if profile.exists():
            try:
                shutil.rmtree(profile)  # Exactly the disposable profile created inside this new output.
                report["temporary_profile_removed"] = True
            except OSError as error:
                report.update(status="failed", cleanup_error=str(error)[:500], temporary_profile_removed=False)
        text = infra.redact_text(json.dumps(report, ensure_ascii=False, indent=2), sensitive)
        with (output / "result.json").open("x", encoding="utf-8") as stream:
            stream.write(text + "\n")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]), "report": str(output / "result.json"),
                      "error": infra.redact_text(report.get("error", ""), sensitive)}, ensure_ascii=True))
    return int(report["status"] != "passed_local_session_runtime")


def infra_driver_environment(environment):
    # Keep the Playwright driver alive even if the supplied runtime environment
    # has a restricted PATH. The existing helper restores only its own overrides.
    import smoke_installer_ui as gui
    # Capture the coordinator's installed binary cache before replacing os.environ.
    # Only the driver shares these executables; browser data stays disposable.
    cache = os.environ.get("PLAYWRIGHT_BROWSERS_PATH")
    if not cache:
        local = os.environ.get("LOCALAPPDATA")
        qa.require(local, "Coordinator LOCALAPPDATA is required to locate the installed Playwright browser cache")
        cache = str(Path(local) / "ms-playwright")
    browser_cache = str(Path(cache).expanduser().resolve())
    return gui.driver_environment({**environment, "PLAYWRIGHT_BROWSERS_PATH": browser_cache})


def self_test():
    class Helpers(unittest.TestCase):
        def test_sse_has_known_usage_and_terminal_event(self):
            for marker, tokens in TURNS.items():
                frames = fixture_frames(marker)
                self.assertEqual(frames[-1], b"data: [DONE]\n\n")
                usage = json.loads(frames[-2][6:].decode().strip())["usage"]
                self.assertEqual(usage["total_tokens"], qa.token_total(tokens))
                self.assertEqual(usage["prompt_tokens"] - sum(usage["prompt_tokens_details"].values()), tokens["input"])
                self.assertEqual(usage["completion_tokens"] - usage["completion_tokens_details"]["reasoning_tokens"], tokens["output"])

        def test_cumulative_total_is_not_last_step(self):
            a, b = TURNS["USAGE_FIXTURE_FIRST_050"], TURNS["USAGE_FIXTURE_SECOND_050"]
            self.assertEqual(qa.token_total(a), 1910)
            self.assertEqual(qa.token_total(cumulative(a, b)), 4930)
            self.assertAlmostEqual(expected_cost(a), 0.00214)

        def test_input_wire_and_canonical_route(self):
            payload = session_payload("fixture", Path("workspace"))
            self.assertEqual(payload["model"], {"providerID": PROVIDER, "id": MODEL})
            self.assertEqual(payload["permissions"][0]["effect"], "deny")
            origin = "http://127.0.0.1:12345"
            path = canonical_session_path(origin, "ses_fixture")
            key = path.split("/")[2]
            self.assertEqual(base64.urlsafe_b64decode(key + "=" * (-len(key) % 4)).decode(), origin)
            with self.assertRaises(AssertionError):
                canonical_session_path(origin, "../session")

        def test_provider_and_calls_cannot_escape_fixture(self):
            with self.assertRaises(AssertionError):
                fixture_config("https://example.com/v1")
            config = fixture_config("http://127.0.0.1:12345/v1")
            self.assertEqual(set(config["providers"]), {PROVIDER})
            self.assertIn("-larpcode.provider.keyless", config["plugins"])
            self.assertFalse(config["providers"][PROVIDER]["models"][MODEL]["capabilities"]["tools"])
            payload = {"model": MODEL, "stream": True, "messages": [{"role": "user", "content": "USAGE_FIXTURE_FIRST_050"}]}
            self.assertEqual(request_marker(payload), "USAGE_FIXTURE_FIRST_050")
            with self.assertRaises(AssertionError):
                request_marker({**payload, "tools": [{"type": "function"}]})
            with self.assertRaises(AssertionError):
                request_marker({**payload, "model": "other-model"})

        def test_model_identity_accepts_api_and_browser_shapes_without_conflicts(self):
            flat = {"providerID": PROVIDER, "id": MODEL}
            nested = {"provider": {"id": PROVIDER}, "id": MODEL}
            for value in (flat, nested, {**flat, **nested}):
                self.assertEqual(model_identity(value), (PROVIDER, MODEL))
            for value in ({**flat, "provider": {"id": "other"}}, {"id": MODEL},
                          {**nested, "providerID": None}, {**flat, "provider": {}}, None):
                self.assertIsNone(model_identity(value))

        def test_catalog_readiness_waits_for_exact_identity_and_remains_bounded(self):
            process = mock.Mock()
            process.poll.return_value = None
            client = mock.Mock()
            exact = {"providerID": PROVIDER, "id": MODEL}
            conflict = {**exact, "provider": {"id": "other"}}
            client.json_req.side_effect = [(200, {}, {"data": rows}) for rows in ([], [conflict], [exact])]
            clock = [0.0]
            def advance(seconds):
                clock[0] += seconds
            with mock.patch.object(time, "monotonic", side_effect=lambda: clock[0]), mock.patch.object(time, "sleep", side_effect=advance):
                self.assertEqual(wait_fixture_catalog(client, process, Path("workspace")), [exact])
                self.assertEqual(client.json_req.call_count, 3)
                client.json_req.side_effect = None
                client.json_req.return_value = (200, {}, {"data": [conflict]})
                with self.assertRaises(TimeoutError):
                    wait_fixture_catalog(client, process, Path("workspace"), timeout=1)
                self.assertLessEqual(clock[0], 1.4)

        def test_driver_keeps_installed_browser_cache_and_disposable_environment(self):
            isolated = {"LOCALAPPDATA": str(Path("disposable-local").resolve()),
                        "USERPROFILE": str(Path("disposable-home").resolve())}
            for explicit in (None, str(Path("explicit-browser-cache").resolve()), "relative-browser-cache"):
                coordinator = {"LOCALAPPDATA": str(Path("coordinator-local").resolve())}
                if explicit is not None:
                    coordinator["PLAYWRIGHT_BROWSERS_PATH"] = explicit
                expected = Path(explicit) if explicit else Path(coordinator["LOCALAPPDATA"]) / "ms-playwright"
                with mock.patch.dict(os.environ, coordinator, clear=True):
                    with infra_driver_environment(isolated):
                        self.assertEqual(os.environ["PLAYWRIGHT_BROWSERS_PATH"], str(expected.resolve()))
                        self.assertEqual(os.environ["LOCALAPPDATA"], isolated["LOCALAPPDATA"])
                        self.assertEqual(os.environ["USERPROFILE"], isolated["USERPROFILE"])
                    self.assertEqual(dict(os.environ), coordinator)
                self.assertNotIn("PLAYWRIGHT_BROWSERS_PATH", isolated)

        def test_profile_analytics_waits_for_normal_cache_without_force(self):
            tokens = cumulative(*TURNS.values())
            totals = {"input": 3213, "output": 907, "reasoning": 170, "cacheRead": 550,
                      "cacheWrite": 110, "total": 4950, "todayTokens": 4950}
            exact = {"ok": True, "days": 84, "totals": totals,
                     "models": [{"provider": PROVIDER, "id": MODEL, "input": 3213, "output": 907,
                                 "reasoning": 170, "total": 4950}]}
            client, process = mock.Mock(), mock.Mock()
            process.poll.return_value = None
            client.json_req.side_effect = [(200, {}, {"ok": True, "days": 84, "totals": {"total": 0}, "models": []}),
                                          (200, {}, exact)]
            clock, report = [0.0], {}
            def advance(seconds):
                clock[0] += seconds
            with mock.patch.object(time, "monotonic", side_effect=lambda: clock[0]), mock.patch.object(time, "sleep", side_effect=advance):
                self.assertEqual(wait_fixture_analytics(client, process, tokens, report), exact)
            self.assertEqual(report["profile_analytics"]["elapsed_seconds"], 1)
            self.assertTrue(report["profile_analytics"]["verified"])
            for call in client.json_req.call_args_list:
                self.assertEqual(call.args, ("/_larpcode/usage/analytics?days=84",))
            for invalid in ({**exact, "totals": {**totals, "todayTokens": 0}},
                            {**exact, "models": [{**exact["models"][0], "total": 4930}]}):
                self.assertFalse(analytics_matches(invalid, tokens))

        def test_profile_analytics_timeout_retains_real_api_evidence(self):
            tokens = cumulative(*TURNS.values())
            payload = {"ok": True, "days": 84, "totals": {"total": 0, "todayTokens": 0}, "models": []}
            client, process = mock.Mock(), mock.Mock()
            client.json_req.return_value = (200, {}, payload)
            process.poll.return_value = None
            clock, report = [0.0], {}
            def advance(seconds):
                clock[0] += seconds
            with mock.patch.object(time, "monotonic", side_effect=lambda: clock[0]), mock.patch.object(time, "sleep", side_effect=advance):
                with self.assertRaises(TimeoutError):
                    wait_fixture_analytics(client, process, tokens, report)
            self.assertEqual(clock[0], 25)
            self.assertFalse(report["profile_analytics"]["verified"])
            self.assertEqual(report["profile_analytics"]["last_api_response"], payload)

    return int(not unittest.TextTestRunner().run(unittest.defaultTestLoader.loadTestsFromTestCase(Helpers)).wasSuccessful())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--execute", action="store_true")
    parser.add_argument("--engine", type=Path)
    parser.add_argument("--engine-sha256", "--sha256", dest="engine_sha256")
    parser.add_argument("--version", choices=("0.5.0",), default="0.5.0")
    parser.add_argument("--compiled-inputs", type=Path)
    parser.add_argument("--compiled-inputs-sha256")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    for name in ("execute", "engine", "engine_sha256", "compiled_inputs", "compiled_inputs_sha256", "output"):
        if not getattr(args, name):
            parser.error("--" + name.replace("_", "-") + " is required for runtime")
    return runtime(args)


if __name__ == "__main__":
    raise SystemExit(main())
