#!/usr/bin/env python3
"""Exercise own docs, provider relay and catalog metadata on an exact compiled engine.

Every write belongs to a fresh temporary profile. Relay responses come from a
local HTTP fixture. Optional live reads fetch catalog metadata only, without keys,
JB bodies, installation, WARP changes or external model inference.
"""
from __future__ import annotations

import argparse
from contextlib import ExitStack
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hashlib
import json
import os
from pathlib import Path
import secrets
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

import check_050_installed_ui as qa
import check_050_infinite as owned
import check_050_session_runtime as sessions
import check_studio_020 as infra

AUTH_HEADER = "x-cathorizon-provider-proxy-key"
PREFIX = "/_cathorizon/provider-proxy"


def relay_contract(name):
    if name == "responses":
        payload = {"model": "fixture-model", "input": [{"role": "user", "content": [
            {"type": "input_text", "text": "local fixture"}]}], "stream": True,
            "reasoning": {"effort": "high"}, "max_output_tokens": 128000}
        authentication = {"authorization": "Bearer local-fixture-provider-key"}
        response = (b'event: response.output_text.delta\ndata: {"type":"response.output_text.delta","delta":"fixture-delta"}\n\n'
                    b'event: response.completed\ndata: {"type":"response.completed","response":{"status":"completed","model":"fixture-model"}}\n\n')
    elif name == "chat":
        payload = {"model": "fixture-model", "messages": [{"role": "user", "content": "local fixture"}],
                   "stream": True, "reasoning_effort": "high", "max_tokens": 128000}
        authentication = {"authorization": "Bearer local-fixture-provider-key"}
        response = (b'data: {"object":"chat.completion.chunk","model":"fixture-model","choices":[{"index":0,"delta":{"content":"fixture-delta"},"finish_reason":null}]}\n\n'
                    b'data: {"object":"chat.completion.chunk","model":"fixture-model","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}\n\n'
                    b'data: [DONE]\n\n')
    elif name == "gemini":
        payload = {"contents": [{"role": "user", "parts": [{"text": "local fixture"}]}],
                   "generationConfig": {"maxOutputTokens": 128000, "thinkingConfig": {"thinkingBudget": 4096}}}
        authentication = {"x-goog-api-key": "local-fixture-provider-key"}
        response = b'data: {"candidates":[{"content":{"role":"model","parts":[{"text":"fixture-delta"}]},"finishReason":"STOP"}],"modelVersion":"fixture-model"}\n\n'
    else:
        raise ValueError("Unknown fixture protocol")
    return json.dumps(payload, separators=(",", ":")).encode(), authentication, response


def valid_fixture_request(name, body, headers):
    expected, authentication, _ = relay_contract(name)
    return (body == expected and all(headers.get(key) == value for key, value in authentication.items())
            and (name != "gemini" or "authorization" not in headers) and AUTH_HEADER not in headers)


class RelayFixture(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self):
        super().__init__(("127.0.0.1", 0), RelayHandler)
        self.calls = []


class RelayHandler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def respond(self, body, status=200, content_type="application/json", headers=None):
        self.send_response(status)
        self.send_header("content-type", content_type)
        self.send_header("content-length", str(len(body)))
        for name, value in (headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.endswith("/models"):
            self.respond(json.dumps({"data": [{"id": "fixture-model"}]}).encode())
        else:
            self.respond(b"{}", 404)

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get("content-length", 0)))
        headers = {key.lower(): value for key, value in self.headers.items()}
        self.server.calls.append({"path": self.path, "body": body, "headers": headers})
        if self.path == "/v1/responses" and body == b'{"model":"fixture-reject"}':
            self.respond(b'{"error":{"message":"local quota fixture"}}', 429, headers={"retry-after": "45"})
            return
        name = {"/v1/responses": "responses", "/v1/chat/completions": "chat",
                "/v1beta/models/fixture-model:streamGenerateContent?alt=sse": "gemini"}.get(self.path)
        if name is None or not valid_fixture_request(name, body, headers):
            self.respond(b'{"error":"invalid native fixture envelope or authentication"}', 400)
            return
        self.respond(relay_contract(name)[2], content_type="text/event-stream")


def http(url, *, method="GET", body=None, headers=None, timeout=12):
    request = urllib.request.Request(url, data=body, method=method, headers=headers or {})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), infra.NoRedirect())
    try:
        response = opener.open(request, timeout=timeout)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        return response.status, response.headers, response.read(16 * 1024 * 1024)


def api_json(client, route, method="GET", data=None, timeout=12):
    code, _, payload = client.json_req(route, method=method, data=data, timeout=timeout)
    qa.require(code == 200 and isinstance(payload, dict), f"Product endpoint failed: {method} {route} HTTP {code}")
    return payload


def close_fixture(server, worker):
    """Never wait for serve_forever when Thread.start failed."""
    try:
        if worker is not None and worker.is_alive():
            server.shutdown()
    finally:
        server.server_close()
        if worker is not None and worker.ident is not None:
            worker.join(timeout=3)
            qa.require(not worker.is_alive(), "Fixture thread did not stop")


def profile_snapshot(data_root):
    files = list((data_root / "jb").rglob("*"))
    files += [data_root / "larpcode-abliterated.json"]
    return {str(path.relative_to(data_root)): hashlib.sha256(path.read_bytes()).hexdigest()
            for path in files if path.is_file()}


def verified_live_catalog(name, payload, started_ms):
    """A nonempty bundled/stale catalog does not prove a remote refresh."""
    rows, refresh = payload.get("data"), payload.get("refresh", {})
    checked = refresh.get("checkedAt")
    valid = (isinstance(rows, list) and bool(rows) and refresh.get("error") is None
             and refresh.get("status") in {"updated", "not_modified", "cached"}
             and type(checked) in {int, float} and started_ms <= checked <= time.time() * 1000 + 5000)
    if not valid:
        return False
    if name == "github":
        return (payload.get("repository") == "togg53192-cmd/jailbreaks"
                and all(re.fullmatch(r"[a-f0-9]{40}", str(payload.get(key, ""))) for key in ("commit", "tree"))
                and payload.get("metadataOnly") is True and payload.get("automaticLocalOverwrite") is False
                and payload.get("enabled") is False and not any("body" in row for row in rows))
    if payload.get("source") != "public-site" or payload.get("requiresMarketplaceKey") is not False:
        return False
    if name == "marketplace-jbs":
        return (payload.get("automaticLocalOverwrite") is False and payload.get("complete") is True
                and not any("body" in row for row in rows))
    return (payload.get("providerCredentialMayBeRequired") is True and payload.get("grantsInfinite") is False
            and payload.get("inferenceVerified") is False)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute", action="store_true", required=True)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--engine-sha256", required=True)
    parser.add_argument("--compiled-inputs", type=Path, required=True)
    parser.add_argument("--compiled-inputs-sha256", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--live-catalogs", action="store_true")
    args = parser.parse_args()
    engine, manifest = qa.regular(args.engine), qa.regular(args.compiled_inputs)
    qa.require(qa.digest(engine) == args.engine_sha256, "Engine hash differs")
    manifest_bytes = manifest.read_bytes()
    qa.require(hashlib.sha256(manifest_bytes).hexdigest() == args.compiled_inputs_sha256, "Manifest hash differs")
    assets = qa.expected_assets(json.loads(manifest_bytes), args.engine_sha256, engine.stat().st_size, "0.6.0")
    output = qa.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    report = {"version": "0.6.0", "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
              "status": "failed", "checks": [], "screenshots": [], "page_errors": [], "console_errors": [],
              "outbound_browser_requests": [], "personal_profile_used": False, "external_model_called": False,
              "live_catalog_metadata_requested": args.live_catalogs, "jb_bodies_downloaded": False,
              "identity": {"engine_sha256": args.engine_sha256, "compiled_inputs_sha256": args.compiled_inputs_sha256}}
    sensitive = set()
    process = job = fixture = worker = None
    started_ms = time.time() * 1000

    def check(name, condition, detail=None):
        report["checks"].append({"name": name, "passed": bool(condition), "detail": detail})
        qa.require(condition, name)

    try:
        fixture = RelayFixture()
        worker = threading.Thread(target=fixture.serve_forever, daemon=True)
        worker.start()
        profile = output / "profile"
        password = secrets.token_urlsafe(32)
        sensitive.add(password)
        environment = infra.build_isolated_env(profile, password)
        base = f"http://127.0.0.1:{fixture.server_port}"
        config = sessions.fixture_config(base + "/v1")
        config_path = Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.json"
        config_path.write_text(json.dumps(config), encoding="utf-8")
        environment.update(OPENCODE_CONFIG=str(config_path), OPENCODE_CONFIG_CONTENT=json.dumps(config),
                           CATHORIZON_IMPORT_OPENCODE="0", GAMBIARRA_NATIVE_RUST="0")
        data_root = Path(environment["XDG_DATA_HOME"]) / "opencode"
        settings = {"localGatewayEnabled": False, "autoRotate": False, "freeFallback": False,
                    "marketplaceApiKey": "", "egress": "warp"}
        (data_root / "larpcode-settings.json").write_text(json.dumps(settings), encoding="utf-8")
        jb_root = data_root / "jb"
        jb_root.mkdir(exist_ok=True)
        slug = "qa-edited-local-profile"
        (jb_root / (slug + ".md")).write_text("Local synthetic edit; preserve these bytes.\n", encoding="utf-8")
        (jb_root / (slug + ".json")).write_text(json.dumps({"slug": slug, "title": "QA local profile",
            "body": "Older companion body", "source": "custom", "models": ["fixture-model"],
            "installedAt": "2026-01-01T00:00:00Z", "updatedAt": "2026-01-01T00:00:00Z"}), encoding="utf-8")
        (jb_root / ".model-bindings.json").write_text(json.dumps({"schemaVersion": 1, "bindings": [
            {"providerID": "fixture-responses", "modelID": "fixture-model", "slug": slug}]}), encoding="utf-8")
        (data_root / "larpcode-abliterated.json").write_text(json.dumps({"enabled": False,
            "profile": "jb:" + slug, "autoGenerate": False}), encoding="utf-8")
        seeded_profile = profile_snapshot(data_root)
        origin = f"http://127.0.0.1:{infra.reserve_loopback_port({4198, 4199, 8787, fixture.server_port})}"
        relay_port = infra.reserve_loopback_port({4198, 4199, 8787, fixture.server_port, int(origin.rsplit(":", 1)[1])})
        client = infra.LoopbackClient(origin, password, sensitive)
        sensitive.add(client.auth_header)
        workspace = profile / "workspace"
        workspace.mkdir()
        import smoke_installer_ui as gui
        with ExitStack() as stack:
            lock = stack.enter_context(gui.LockedImage(gui.Windows(), engine))
            qa.require(lock.fingerprint() == args.engine_sha256, "Locked image hash differs")
            stdout = stack.enter_context((output / "engine-stdout.private.log").open("xb"))
            stderr = stack.enter_context((output / "engine-stderr.private.log").open("xb"))
            process, job, ready = owned.start_owned_engine([str(engine), "serve", "--hostname", "127.0.0.1", "--port", origin.rsplit(":", 1)[1]],
                                                          workspace, environment, output, stdout, stderr)
            deadline = time.monotonic() + 45
            while True:
                qa.require(process.poll() is None, "Owned engine exited before readiness")
                try:
                    code, _, info = client.json_req("/api/info", timeout=1)
                    if ready.is_file() and code == 200 and info.get("pid") == int(ready.read_text()) and info.get("status", "ready") != "starting":
                        break
                except (OSError, ValueError):
                    pass
                qa.require(time.monotonic() < deadline, "Engine readiness timeout")
                time.sleep(0.1)
            check("exact_owned_engine_version", info.get("version", "").split("+")[0] == "0.6.0"
                  and info["pid"] in job.pids() and job.image(info["pid"]) == str(engine))
            for suffix in ("/docs", "/docs/", "/docs/index.html"):
                code, headers, body = http(origin + suffix)
                check("own_docs_" + suffix, code == 200 and b"CatHorizon Docs" in body
                      and headers.get("cache-control") == "no-cache" and "script-src 'self'" in headers.get("content-security-policy", ""))
            check("docs_missing_is_404", http(origin + "/docs/nonexistent.js")[0] == 404)
            check("docs_head_has_no_body", http(origin + "/docs/", method="HEAD")[::2] == (200, b""))
            for name in ("docs/index.html", "docs/docs.js", "docs/docs.css", "docs/cathorizon-icon.png", "docs/favicon.png"):
                code, _, body = http(origin + "/" + name)
                check("compiled_doc_hash_" + name, code == 200 and hashlib.sha256(body).hexdigest() == assets[name]["sha256"])
            check("management_anonymous_401", http(origin + PREFIX)[0] == 401)
            status = api_json(client, PREFIX)["status"]
            check("proxy_starts_disabled", status["enabled"] is False and status["running"] is False)
            api_json(client, PREFIX, "POST", {"enabled": True, "port": relay_port})
            protocols = (("responses", "@opencode/ai/providers/openai/responses", "/v1", "/responses"),
                         ("chat", "@opencode/ai/providers/openai-compatible", "/v1", "/chat/completions"),
                         ("gemini", "@opencode/ai/providers/google", "/v1beta", "/models/fixture-model:streamGenerateContent?alt=sse"))
            for name, package, version, suffix in protocols:
                provider_id = "fixture-" + name
                result = api_json(client, PREFIX + "/provider", "POST", {"id": provider_id,
                    "name": provider_id, "baseURL": base + version, "package": package, "models": ["fixture-model"],
                    "apiKey": "local-fixture-provider-key", "proxy": True})
                check("save_provider_" + name, result["ok"] is True and result["provider"]["proxy"] is True
                      and "local-fixture-provider-key" not in json.dumps(result))
                proxy_config = json.loads((data_root / "cathorizon-provider-proxy.json").read_bytes())
                sensitive.add(proxy_config["token"])
                body, authentication, expected_response = relay_contract(name)
                headers = {AUTH_HEADER: proxy_config["token"], "content-type": "application/json",
                           "x-native-header": "preserved", **authentication}
                code, response_headers, received = http(f"http://127.0.0.1:{relay_port}/providers/{provider_id}" + suffix,
                                                       method="POST", body=body, headers=headers)
                observed = fixture.calls[-1]
                check("relay_native_envelope_and_transport_" + name, code == 200 and received == expected_response
                      and response_headers.get("content-type", "").startswith("text/event-stream")
                      and observed["path"] == version + suffix and observed["body"] == body
                      and valid_fixture_request(name, observed["body"], observed["headers"])
                      and observed["headers"].get("x-native-header") == "preserved" and AUTH_HEADER not in observed["headers"])
            proxy_base = f"http://127.0.0.1:{relay_port}/providers/fixture-responses/responses"
            check("relay_anonymous_401", http(proxy_base, method="POST", body=b"{}")[0] == 401)
            rejection_body = b'{"model":"fixture-reject"}'
            code, headers, body = http(proxy_base, method="POST", body=rejection_body,
                headers={AUTH_HEADER: proxy_config["token"], "content-type": "application/json"})
            check("upstream_rejection_preserved", code == 429 and headers.get("retry-after") == "45"
                  and body == b'{"error":{"message":"local quota fixture"}}')
            check("exactly_four_fixture_requests", len(fixture.calls) == 4)
            api_json(client, PREFIX, "POST", {"enabled": False})
            check("saved_proxy_off", api_json(client, PREFIX)["status"]["running"] is False
                  and json.loads((data_root / "cathorizon-provider-proxy.json").read_bytes())["enabled"] is False)
            if args.live_catalogs:
                before = profile_snapshot(data_root)
                for name, route in (("github", "/_larpcode/jb-repository"),
                                    ("marketplace-apis", "/_larpcode/marketplace/apis?perPage=12"),
                                    ("marketplace-jbs", "/_larpcode/marketplace/jailbreaks?source=public&perPage=12")):
                    payload = api_json(client, route, timeout=90)
                    rows = payload.get("data", [])
                    check("live_catalog_" + name, verified_live_catalog(name, payload, started_ms),
                          {"items_read": len(rows), "total": payload.get("total", payload.get("pagination", {}).get("total")),
                            "source": payload.get("repository", payload.get("source")), "refresh": payload.get("refresh", {}).get("status"),
                            "commit": payload.get("commit"), "tree": payload.get("tree")})
                check("catalog_reads_preserve_profile_bytes_off_and_selection", seeded_profile == before == profile_snapshot(data_root))
            from playwright.sync_api import sync_playwright, expect
            with sessions.infra_driver_environment(environment), sync_playwright() as playwright:
                browser = playwright.chromium.launch(headless=True)
                try:
                    context = browser.new_context(locale="pt-BR", viewport={"width": 1440, "height": 1000})
                    def guard(route):
                        if urllib.parse.urlsplit(route.request.url).netloc != urllib.parse.urlsplit(origin).netloc:
                            report["outbound_browser_requests"].append(urllib.parse.urlsplit(route.request.url).hostname)
                            return route.abort("blockedbyclient")
                        return route.continue_()
                    context.route("**/*", guard)
                    page = context.new_page()
                    page.on("pageerror", lambda error: report["page_errors"].append(str(error)[:400]))
                    page.on("console", lambda message: report["console_errors"].append(message.text[:400]) if message.type == "error" else None)
                    page.goto(origin + "/docs/", wait_until="networkidle")
                    expect(page.locator(".cat-mark")).to_be_visible()
                    check("official_docs_icon_loaded", page.locator(".cat-mark").evaluate("image=>image.complete && image.naturalWidth===256"))
                    page.locator("#search-input").fill("WARP")
                    expect(page.locator("#search-view")).to_be_visible()
                    check("docs_local_search", page.locator("#search-results a").count() > 0)
                    qa.shot(page, output, report, "compiled-docs-search.png")
                    page.set_viewport_size({"width": 390, "height": 844})
                    page.goto(origin + "/docs/#provedores", wait_until="networkidle")
                    check("docs_mobile_no_overflow", page.evaluate("document.documentElement.scrollWidth <= innerWidth"))
                    qa.shot(page, output, report, "compiled-docs-mobile.png")
                    check("no_docs_browser_errors_or_external_requests", not report["page_errors"]
                          and not report["console_errors"] and not report["outbound_browser_requests"])
                finally:
                    browser.close()
            report["status"] = "passed_compiled_product_contracts"
    except Exception as error:
        report["error"] = type(error).__name__ + ": " + str(error)[:900]
    finally:
        if process is not None:
            try:
                report["cleanup"] = owned.stop_owned_engine(process, job)
                if not report["cleanup"].get("tree_termination_confirmed") or not report["cleanup"].get("exited"):
                    report["status"] = "failed"
            except Exception as error:
                report["cleanup_error_class"] = type(error).__name__
                report["status"] = "failed"
        if fixture is not None:
            try:
                close_fixture(fixture, worker)
            except Exception as error:
                report["fixture_cleanup_error_class"] = type(error).__name__
                report["status"] = "failed"
        text = infra.redact_text(json.dumps(report, ensure_ascii=False, indent=2), sensitive)
        (output / "result.json").write_text(text + "\n", encoding="utf-8")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]),
                      "report": str(output / "result.json"), "error": report.get("error")}))
    return int(report["status"] != "passed_compiled_product_contracts")


if __name__ == "__main__":
    raise SystemExit(main())
