#!/usr/bin/env python3
"""Check provider editor HTTP contracts using only disposable fixtures.

Usage: python -B tools/check_provider_editor_contracts.py --engine PATH
       --engine-sha256 SHA256 --output NEW_DIRECTORY [--check-generation]

No installed application, existing profile, real credentials or GUI is used.
Generation is optional; when enabled, its Responses/Chat endpoint is a local
stdlib fixture. The default run checks CRUD, reload, preservation and ownership.
"""
from __future__ import annotations

import argparse
import base64
import copy
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import threading
import time
import urllib.error
import urllib.parse
import urllib.request


ROOT = Path(__file__).absolute().parents[1]
PROVIDERS = ("xingchi", "freegg", "agentrouter")
RESPONSES = "@opencode/ai/providers/openai/responses"
CHAT = "@opencode/ai/providers/openai-compatible"
EDITOR = "/_larpcode/custom-providers"
GENERATE = "/api/experimental/generate/text"
MAX_BODY = 4 * 1024 * 1024


class ContractError(RuntimeError):
    """A bounded, credential-free contract label suitable for result.json."""


def require(condition, label):
    if not condition:
        raise ContractError(label)


def load_helpers():
    spec = importlib.util.spec_from_file_location("provider_editor_contract_helpers", ROOT / "tools/smoke_engine.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_):
        return None


class Client:
    def __init__(self, port, password, deadline):
        self.origin = f"http://127.0.0.1:{port}"
        self.authorization = "Basic " + base64.b64encode(("opencode:" + password).encode()).decode()
        self.deadline = deadline
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())

    def request(self, route, method="GET", payload=None, anonymous=False):
        url = urllib.parse.urlsplit(urllib.parse.urljoin(self.origin, route))
        require(url.scheme == "http" and url.netloc == urllib.parse.urlsplit(self.origin).netloc
                and not url.username and not url.password, "HTTP request escaped the owned loopback origin")
        remaining = self.deadline - time.monotonic()
        require(remaining > 0, "Overall contract deadline exceeded")
        headers = {"Accept": "application/json"}
        if not anonymous:
            headers["Authorization"] = self.authorization
        if payload is not None:
            headers["Content-Type"] = "application/json"
        request = urllib.request.Request(url.geturl(), method=method, headers=headers,
                                         data=json.dumps(payload).encode() if payload is not None else None)
        try:
            response = self.opener.open(request, timeout=min(8, remaining))
        except urllib.error.HTTPError as error:
            response = error
        with response:
            body = response.read(MAX_BODY + 1)
            require(len(body) <= MAX_BODY, "HTTP response exceeded the fixture limit")
            value = json.loads(body) if body and response.headers.get_content_type() == "application/json" else None
            return response.status, value

    def json(self, route, method="GET", payload=None):
        status, body = self.request(route, method, payload)
        require(200 <= status < 300 and body is not None, f"HTTP JSON contract failed: {method} {route}")
        return body

    def settle(self, read, predicate, label, seconds=20):
        until = min(self.deadline, time.monotonic() + seconds)
        while time.monotonic() < until:
            try:
                value = read()
                if predicate(value):
                    return value
            except (urllib.error.URLError, TimeoutError, ConnectionError, ContractError):
                pass
            time.sleep(min(.15, max(0, until - time.monotonic())))
        raise ContractError(label)


class FixtureHandler(BaseHTTPRequestHandler):
    """Small local transport fixture; stores booleans, never received secrets."""
    def log_message(self, *_):
        pass

    def do_CONNECT(self):
        self.server.rejected_routes += 1
        self.send_error(403)

    def do_GET(self):
        self.reply(False)

    def do_POST(self):
        self.reply(True)

    def reply(self, generation):
        expected = self.server.expected.get(self.path)
        if not expected:
            self.server.rejected_routes += 1
            self.send_error(403)
            return
        length = int(self.headers.get("content-length", 0))
        if not 0 <= length <= MAX_BODY:
            self.send_error(413)
            return
        payload = json.loads(self.rfile.read(length)) if length else {}
        match = self.headers.get("authorization") == "Bearer " + expected["key"]
        model_matches = not generation or payload.get("model") == expected["model"]
        self.server.calls.append({"provider": expected["provider"], "path": self.path,
                                  "key_matches": match, "model_matches": model_matches})
        if not match or not model_matches:
            self.send_error(401 if not match else 400)
            return
        if not generation:
            body, content_type = json.dumps({"data": [{"id": "editor-original"}]}).encode(), "application/json"
        elif self.path.endswith("/responses"):
            item = {"type": "message", "id": "msg_fixture", "role": "assistant",
                    "content": [{"type": "output_text", "text": "OK"}]}
            events = [("response.output_item.added", {"item": {**item, "content": []}, "output_index": 0}),
                      ("response.output_text.delta", {"item_id": item["id"], "output_index": 0, "content_index": 0, "delta": "OK"}),
                      ("response.output_item.done", {"item": item, "output_index": 0}),
                      ("response.completed", {"response": {"id": "resp_fixture", "status": "completed", "output": [item],
                                                          "usage": {"input_tokens": 1, "output_tokens": 1, "total_tokens": 2}}})]
            body = "".join("event: " + kind + "\ndata: " + json.dumps({"type": kind, **data}) + "\n\n"
                           for kind, data in events).encode()
            content_type = "text/event-stream"
        else:
            body = ("data: " + json.dumps({"id": "fixture", "choices": [{"index": 0,
                     "delta": {"role": "assistant", "content": "OK"}, "finish_reason": "stop"}]})
                    + "\n\ndata: [DONE]\n\n").encode()
            content_type = "text/event-stream"
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(body)


def fixture_jsonc(path):
    """Our fixtures contain JSON and whole-line comments only, never arbitrary JSONC."""
    return json.loads("\n".join(line for line in path.read_text(encoding="utf-8-sig").splitlines()
                                if not line.lstrip().startswith("//")))


def merge(base, overlay):
    result = copy.deepcopy(base) if isinstance(base, dict) else {}
    for key, value in overlay.items():
        result[key] = merge(result.get(key, {}), value) if isinstance(value, dict) else copy.deepcopy(value)
    return result


def effective_providers(client):
    entries = client.json("/api/config")
    require(isinstance(entries, list), "Canonical config entries were not an array")
    providers = {}
    for entry in entries:
        if entry.get("type") == "document":
            providers = merge(providers, entry.get("info", {}).get("providers", {}))
    return providers


def run(args):
    helpers = load_helpers()
    output = args.output.absolute()
    output.mkdir(parents=True, exist_ok=False)
    report = {"success": False, "profile_isolated": True, "real_credentials_used": False,
              "external_provider_called": False, "generation_requested": args.check_generation,
              "checks": [], "rounds": [], "stage": "prepare"}
    process = server = thread = client = original = original_hash = None
    password = secrets.token_urlsafe(32)
    sensitive = {password}
    credential_ids = set()
    verified_pid = False
    resources = ExitStack()
    deadline = time.monotonic() + args.timeout

    def check(label, condition):
        report["checks"].append({"contract": label, "passed": bool(condition)})
        require(condition, label)

    try:
        engine = args.engine.absolute()
        resources.enter_context(helpers.lock_image(engine))
        digest = helpers.fingerprint(engine)
        check("approved-engine-sha256", digest == args.engine_sha256.lower() and digest != helpers.REFERENCE_SHA256)
        report["engine_sha256"] = digest
        profile = output / "profile"
        profile.mkdir()
        plan = json.loads((ROOT / "analysis/v5-smoke-execution-plan.json").read_text(encoding="utf-8-sig"))
        environment = helpers.prepare_environment(profile, plan, password)
        environment.pop("OPENCODE_CONFIG_CONTENT", None)
        environment.update(CATHORIZON_PROFILE_ROOT=str(profile), OPENCODE_DISABLE_FILEWATCHER="0",
                           CATHORIZON_WARP_AUTOSTART="0", CATHORIZON_LOCAL_PROXY_AUTOSTART="0")
        check("automatic-integration-no-manual-opencode-config", "OPENCODE_CONFIG" not in environment
              and "CATHORIZON_INHERITED_CONFIG" not in environment)
        local = Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.jsonc"
        (local.parent / "opencode.json").rename(local)
        baseline = json.loads(local.read_text(encoding="utf-8"))
        local_comment = "// Preserve this disposable local comment.\n"
        local.write_text(local_comment + json.dumps(baseline, indent=2) + "\n", encoding="utf-8")
        server = ThreadingHTTPServer(("127.0.0.1", 0), FixtureHandler)
        server.daemon_threads = True
        server.expected, server.calls, server.rejected_routes = {}, [], 0
        thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": .1}, daemon=True)
        thread.start()
        fixture_origin = f"http://127.0.0.1:{server.server_port}"
        # Proxy-using libraries also stay inside the fixture. Unrecognized proxy routes fail the run.
        environment.update(HTTP_PROXY=fixture_origin, HTTPS_PROXY=fixture_origin, ALL_PROXY=fixture_origin)
        originals = {}
        for provider in PROVIDERS:
            key = f"fixture-original-{provider}"
            environment[provider.upper() + "_API_KEY"] = f"fixture-stale-env-{provider}"
            sensitive.update((key, environment[provider.upper() + "_API_KEY"]))
            originals[provider] = {"name": provider, "env": [provider.upper() + "_API_KEY"], "package": RESPONSES,
                "headers": {"x-fixture-provider": provider}, "settings": {
                    "baseURL": f"{fixture_origin}/{provider}/v1", "apiKey": key,
                    "timeout": 30000, "headerTimeout": 7000, "chunkTimeout": 5000,
                    "transport": "http", "encoding": "none", "fixtureOpaque": {"retained": True}},
                "models": {"editor-original": {"name": "Original model", "package": CHAT,
                    "settings": {"reasoningEffort": "high", "fixtureModelOption": {"retained": True}},
                    "headers": {"x-fixture-model": provider}, "body": {"fixtureBody": True},
                    "limit": {"context": 64000, "output": 8000}}}}
            server.expected[f"/{provider}/v1/models"] = {"provider": provider, "key": key}
        original = profile / "original.jsonc"
        original.write_text("// The imported original must remain byte-identical.\n" + json.dumps({"providers": originals}, indent=2) + "\n", encoding="utf-8")
        original_hash = helpers.fingerprint(original)
        (profile / "integrations.json").write_text(json.dumps({"opencodeConfigFile": str(original)}), encoding="utf-8")
        with socket.socket() as reservation:
            reservation.bind(("127.0.0.1", 0))
            port = reservation.getsockname()[1]
        client = Client(port, password, deadline)
        sensitive.add(client.authorization)
        logs = [output / "stdout.private.log", output / "stderr.private.log"]
        stdout, stderr = (resources.enter_context(log.open("xb")) for log in logs)
        report["stage"] = "launch"
        process = subprocess.Popen([str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(port)],
            cwd=profile, env=environment, stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
        client.settle(lambda: client.json("/api/info"), lambda value: value.get("pid") == process.pid,
                      "Owned engine readiness failed", args.startup_timeout)
        verified_pid = True
        check("authenticated-owned-engine-ready", process.poll() is None)

        report["stage"] = "authentication"
        for method, route, payload in [("GET", EDITOR, None), ("POST", EDITOR, {}),
                ("POST", EDITOR + "/remove", {"id": "xingchi"}),
                ("POST", EDITOR + "/probe", {"baseURL": fixture_origin}),
                ("GET", "/api/credential", None), ("POST", "/api/credential", {}),
                ("POST", GENERATE, {"prompt": "OK"})]:
            status, _ = client.request(route, method, payload, anonymous=True)
            check("anonymous-401:" + method + ":" + route, status == 401)

        def listing():
            body = client.json(EDITOR)
            require(body.get("ok") is True, "Custom provider listing failed")
            return {row["id"]: row for row in body.get("providers", [])}

        rows = client.settle(listing, lambda value: set(value) == set(PROVIDERS), "Three imported providers did not appear")
        check("three-imported-providers-listed", all(row.get("imported") is True and not row.get("overridden") for row in rows.values()))
        check("local-config-write-target-isolated", Path(client.json(EDITOR)["configPath"]).resolve() == local.resolve())
        client.settle(lambda: client.json("/api/integration").get("data", []),
                      lambda items: set(PROVIDERS) <= {item["id"] for item in items}, "Imported integrations did not activate")
        for provider in PROVIDERS:
            credential_id = "cred_fixture_preexisting_" + provider
            key = "fixture-stale-account-" + provider
            sensitive.add(key)
            credential_ids.add(credential_id)
            created = client.json("/api/credential", "POST", {"id": credential_id, "integrationID": provider,
                "label": "Pre-existing fixture account", "activate": True, "value": {"type": "key", "key": key}})
            check("preexisting-account-seeded:" + provider, created.get("data", {}).get("id") == credential_id
                  and created["data"].get("active") is True)
        sentinel = "cred_fixture_inactive_account"
        credential_ids.add(sentinel)
        sensitive.add("fixture-inactive-account-key")
        created = client.json("/api/credential", "POST", {"id": sentinel, "integrationID": "xingchi",
            "label": "Keep this unrelated fixture account", "activate": False,
            "value": {"type": "key", "key": "fixture-inactive-account-key"}})
        check("inactive-account-sentinel-seeded", created.get("data", {}).get("id") == sentinel
              and created["data"].get("active") is False)
        before_credentials = {item["id"]: item for item in client.json("/api/credential")["data"]}

        # Seed opaque LOCAL fields too, so a replacement-style save cannot pass by preserving only the import.
        baseline["providers"] = {provider: {"settings": {"fixtureLocal": {"retained": True}, "timeout": 31000},
            "headers": {"x-fixture-local": provider}, "models": {"editor-original": {
                "settings": {"reasoningEffort": "high", "fixtureLocalModel": True},
                "body": {"fixtureLocalBody": True}}}} for provider in PROVIDERS}
        local.write_text(local_comment + json.dumps(baseline, indent=2) + "\n", encoding="utf-8")
        for provider in PROVIDERS:
            for round_index in (1, 2):
                report["stage"] = f"edit:{provider}:{round_index}"
                key, model_id = f"fixture-edited-{provider}-{round_index}", f"editor-added-{round_index}"
                sensitive.add(key)
                package = CHAT if provider == "agentrouter" else RESPONSES
                payload = {"id": provider, "name": provider, "apiKey": key, "package": RESPONSES,
                    "baseURL": originals[provider]["settings"]["baseURL"], "models": [
                        {"id": "editor-original", "name": "Original model", "context": 64000, "output": 8000},
                        {"id": model_id, "name": f"Edited {round_index}", "package": package,
                         "context": 32000, "output": 4000}]}
                saved = client.json(EDITOR, "POST", payload)
                check(f"save-accepted:{provider}:{round_index}", saved.get("ok") is True)
                row = listing()[provider]
                check(f"list-shows-current-key-and-models:{provider}:{round_index}", row["apiKey"] == key
                      and row.get("imported") is True and row.get("overridden") is True
                      and {model["id"] for model in row["models"]} == {"editor-original", model_id})
                effective = client.settle(lambda: effective_providers(client).get(provider, {}),
                    lambda entry: entry.get("settings", {}).get("apiKey") == key
                    and entry.get("models", {}).get(model_id, {}).get("name") == f"Edited {round_index}",
                    "Canonical provider override did not reload")
                model = effective["models"]["editor-original"]
                check(f"opaque-settings-and-model-options-preserved:{provider}:{round_index}",
                    effective["settings"].get("timeout") == 31000 and effective["settings"].get("headerTimeout") == 7000
                    and effective["settings"].get("chunkTimeout") == 5000 and effective["settings"].get("fixtureOpaque") == {"retained": True}
                    and effective["settings"].get("fixtureLocal") == {"retained": True}
                    and effective.get("headers", {}).get("x-fixture-provider") == provider
                    and effective.get("headers", {}).get("x-fixture-local") == provider
                    and model.get("package") == CHAT and model.get("settings", {}).get("reasoningEffort") == "high"
                    and model["settings"].get("fixtureModelOption") == {"retained": True}
                    and model["settings"].get("fixtureLocalModel") is True
                    and model.get("headers", {}).get("x-fixture-model") == provider
                    and model.get("body", {}).get("fixtureBody") is True and model["body"].get("fixtureLocalBody") is True)
                persisted = fixture_jsonc(local)["providers"][provider]
                check(f"local-raw-fields-preserved:{provider}:{round_index}", local_comment.strip() in local.read_text(encoding="utf-8")
                      and persisted["settings"].get("fixtureLocal") == {"retained": True}
                      and persisted["models"]["editor-original"]["settings"].get("fixtureLocalModel") is True)
                client.settle(lambda: client.json("/api/model").get("data", []),
                    lambda items: {item.get("id") for item in items if item.get("providerID") == provider}
                    == {"editor-original", model_id},
                    "Edited model did not enter the canonical runtime catalog")
                if args.check_generation:
                    path = f"/{provider}/v1/" + ("chat/completions" if package == CHAT else "responses")
                    server.expected[path] = {"provider": provider, "key": key, "model": model_id}
                    count = len(server.calls)
                    reply = client.json(GENERATE, "POST", {"model": {"providerID": provider, "id": model_id}, "prompt": "OK"})
                    check(f"current-key-and-model-used:{provider}:{round_index}", reply.get("data", {}).get("text", "").strip() == "OK"
                          and len(server.calls) > count and all(call["key_matches"] and call["model_matches"] for call in server.calls[count:]))
                credential_ids.update(item["id"] for item in client.json("/api/credential")["data"])
                report["rounds"].append({"provider": provider, "round": round_index, "package": package,
                                         "generation_checked": args.check_generation, "passed": True})

        report["stage"] = "restore"
        for provider in PROVIDERS:
            removed = client.json(EDITOR + "/remove", "POST", {"id": provider})
            check("override-removed:" + provider, removed.get("ok") is True and removed.get("removed") is True)
            row = listing()[provider]
            check("original-key-and-models-restored:" + provider, row["apiKey"] == originals[provider]["settings"]["apiKey"]
                  and row.get("imported") is True and row.get("overridden") is False
                  and {model["id"] for model in row["models"]} == {"editor-original"})
            client.settle(lambda: effective_providers(client).get(provider, {}), lambda entry: entry == originals[provider],
                          "Restored provider did not match its original canonical configuration")
        after_credentials = {item["id"]: item for item in client.json("/api/credential")["data"]}
        report["credential_ownership"] = {"preexisting_count": len(before_credentials),
            "remaining_count": len(after_credentials), "editor_owned_remaining": len(set(after_credentials) - set(before_credentials)),
            "preexisting_accounts_unchanged": after_credentials == before_credentials}
        check("editor-owned-credentials-removed-and-preexisting-accounts-preserved", after_credentials == before_credentials)
        check("local-overrides-absent-after-restoration", not fixture_jsonc(local).get("providers"))
        check("six-provider-edit-rounds", len(report["rounds"]) == 6)
        report["completed"] = True
    except Exception as error:
        report["error"] = str(error) if isinstance(error, ContractError) else type(error).__name__
    finally:
        if client and verified_pid:
            # Only IDs observed in this new, PID-verified fixture database are eligible for cleanup.
            try:
                client.deadline = max(client.deadline, time.monotonic() + 10)
                credential_ids.update(item["id"] for item in client.json("/api/credential")["data"])
                statuses = [client.request("/api/credential/" + urllib.parse.quote(item, safe=""), "DELETE")[0]
                            for item in sorted(credential_ids)]
                remaining = client.json("/api/credential")["data"]
                report["credential_cleanup"] = {"requested": len(statuses), "remaining": len(remaining),
                    "passed": all(200 <= status < 300 for status in statuses) and not remaining}
            except Exception as error:
                report["credential_cleanup"] = {"passed": False, "error": type(error).__name__}
        if process:
            try:
                report["process_cleanup"] = helpers.stop_owned_process(process)
            except Exception as error:
                report["process_cleanup"] = {"tree_termination_confirmed": False, "error": type(error).__name__}
        try:
            resources.close()
        except Exception as error:
            report["resource_cleanup_error"] = type(error).__name__
        if server:
            if thread:
                server.shutdown()
                thread.join(timeout=2)
            server.server_close()
            report["fixture_calls"] = server.calls
            report["unexpected_fixture_routes"] = server.rejected_routes
        if original and original_hash:
            try:
                preserved = helpers.fingerprint(original) == original_hash
            except OSError:
                preserved = False
            report["checks"].append({"contract": "original-jsonc-byte-preserved", "passed": preserved})
        for log in (output / "stdout.private.log", output / "stderr.private.log"):
            if log.exists():
                text = log.read_text(encoding="utf-8", errors="replace")
                for value in sorted(sensitive, key=len, reverse=True):
                    text = text.replace(value, "[REDACTED]")
                log.write_text(text, encoding="utf-8")
        report["success"] = bool(report.get("completed") and all(item["passed"] for item in report["checks"])
            and report.get("credential_cleanup", {}).get("passed")
            and report.get("process_cleanup", {}).get("tree_termination_confirmed")
            and not report.get("resource_cleanup_error") and not report.get("unexpected_fixture_routes"))
        report["limitations"] = [] if args.check_generation else ["Transport and stale-key execution are covered by the GUI fixture; this run did not call generate."]
        (output / "result.json").write_text(json.dumps(report, ensure_ascii=True, indent=2) + "\n", encoding="utf-8")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--engine-sha256", "--sha256", dest="engine_sha256", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--check-generation", action="store_true", help="Exercise local Responses/Chat fixtures; never calls a remote provider.")
    parser.add_argument("--timeout", type=float, default=180, help="Overall contract deadline in seconds.")
    parser.add_argument("--startup-timeout", type=float, default=45)
    args = parser.parse_args()
    if min(args.timeout, args.startup_timeout) <= 0:
        parser.error("Timeouts must be positive")
    report = run(args)
    print(json.dumps({key: report[key] for key in ("success", "stage", "checks", "rounds", "error") if key in report}, ensure_ascii=True))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
