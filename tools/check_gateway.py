#!/usr/bin/env python3
"""Check a compiled CatHorizon gateway with disposable local fixtures only.

Usage: python -B tools/check_gateway.py --engine PATH --engine-sha256 SHA256
       --output NEW_DIRECTORY
No installed profile, real keys, remote models or UI are used. Logs and the
seeded gateway settings remain private inside the disposable output directory.
"""
import argparse
from contextlib import ExitStack
import importlib.util
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
import urllib.error

ROOT = Path(__file__).absolute().parents[1]
PRIVATE = ("xingchi", "freegg", "agentrouter", "agentrouter-gemini")
OWN = "cathorizon-fixture"
CONTROL = "/_larpcode/gateway"
CHAT = "/v1/chat/completions"


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / "tools" / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def port(used):
    while True:
        with socket.socket() as reserved:
            reserved.bind(("127.0.0.1", 0))
            value = reserved.getsockname()[1]
        if value not in used | {8787, 4199}:
            used.add(value)
            return value


def run(args):
    contracts = load("gateway_contract_helpers", "check_provider_editor_contracts.py")
    helpers = contracts.load_helpers()
    output = args.output.absolute()
    output.mkdir(parents=True, exist_ok=False)
    report = {"success": False, "stage": "prepare", "profile_isolated": True,
              "scripted_api_fixture": True, "real_credentials_used": False, "checks": [],
              "limitations": ["Application-level proxy containment; no OS packet capture.",
                  "Chat Completions ingress; Responses is tested as an upstream adapter."]}
    resources, process, fixture, thread, control = ExitStack(), None, None, None, None
    password, key, next_key, upstream = (secrets.token_urlsafe(32) for _ in range(4))
    sensitive = {password, key, next_key, upstream}
    deadline = time.monotonic() + 180
    gateway_port, verified, completed = None, False, False

    def check(label, condition):
        report["stage"] = label
        report["checks"].append({"contract": label, "passed": bool(condition)})
        contracts.require(condition, label)

    class Fixture(contracts.FixtureHandler):
        def reply(self, generation):
            if self.path != "/tools/v1/chat/completions":
                return super().reply(generation)
            length = int(self.headers.get("content-length", 0))
            if not 0 < length <= contracts.MAX_BODY:
                return self.send_error(413)
            body = json.loads(self.rfile.read(length))
            matched = self.headers.get("authorization") == "Bearer " + upstream
            def result_text(value):
                if isinstance(value, str):
                    try:
                        decoded = json.loads(value)
                        return decoded if isinstance(decoded, str) else value
                    except ValueError:
                        pass
                return value
            handoff = any(row.get("role") == "tool" and row.get("tool_call_id") == "call_fixture"
                          and result_text(row.get("content")) == "fixture-result" for row in body.get("messages", []))
            advertised = any(row.get("function", {}).get("name") == "fixture_echo" for row in body.get("tools", []))
            self.server.calls.append({"provider": OWN, "path": self.path, "key_matches": matched,
                "model_matches": body.get("model") == "fixtureTools", "tool_result_received": handoff,
                "tool_result_json_encoded": handoff and any(row.get("content") == json.dumps("fixture-result")
                    for row in body.get("messages", []) if row.get("role") == "tool")})
            if not matched or body.get("model") != "fixtureTools" or not advertised:
                return self.send_error(400)
            delta = {"role": "assistant", "content": "OK"} if handoff else {"role": "assistant",
                "tool_calls": [{"index": 0, "id": "call_fixture", "type": "function",
                    "function": {"name": "fixture_echo", "arguments": "{}"}}]}
            payload = ("data: " + json.dumps({"id": "fixture", "choices": [{"index": 0,
                "delta": delta, "finish_reason": "stop" if handoff else "tool_calls"}]})
                + "\n\ndata: [DONE]\n\n").encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

    try:
        engine = args.engine.absolute()
        resources.enter_context(helpers.lock_image(engine))
        digest = helpers.fingerprint(engine)
        check("approved-engine-sha256", digest == args.engine_sha256.lower() and digest != helpers.REFERENCE_SHA256)
        report["engine_sha256"] = digest
        fixture = contracts.ThreadingHTTPServer(("127.0.0.1", 0), Fixture)
        fixture.daemon_threads = True
        fixture.expected, fixture.calls, fixture.rejected_routes = {}, [], 0
        used = {fixture.server_port}
        check("fixture-port-private", fixture.server_port not in {4199, 8787})
        control_port, gateway_port = port(used), port(used)
        thread = threading.Thread(target=fixture.serve_forever, kwargs={"poll_interval": .1}, daemon=True)
        thread.start()
        origin = f"http://127.0.0.1:{fixture.server_port}"
        models = {}
        for model, route, package in [("fixtureA", "chat", contracts.CHAT),
                ("fixtureB", "responses", contracts.RESPONSES), ("fixtureTools", "tools", contracts.CHAT)]:
            models[model] = {"package": package, "settings": {"baseURL": f"{origin}/{route}/v1"},
                "capabilities": {"tools": True, "input": ["text"], "output": ["text"]},
                "limit": {"context": 64000, "output": 1000}}
            fixture.expected[f"/{route}/v1/" + ("responses" if route == "responses" else "chat/completions")] = {
                "provider": OWN, "key": upstream, "model": model}
        providers = {OWN: {"name": "Owned fixture", "package": contracts.CHAT,
            "settings": {"apiKey": upstream, "baseURL": origin + "/chat/v1", "transport": "http", "encoding": "none"}, "models": models}}
        for name in (*PRIVATE, "cathorizon-local", "alias-private", "alias-self"):
            endpoint = "http://localhost:8787/v1" if name == "alias-private" else (
                f"http://127.0.0.1:{gateway_port}/v1" if name == "alias-self" else origin + "/denied/" + name + "/v1")
            providers[name] = {"name": name, "package": contracts.CHAT,
                "settings": {"baseURL": endpoint, "apiKey": "fixture-private-placeholder"}, "models": {"private-model": {}}}
        plan = json.loads((ROOT / "analysis/v5-smoke-execution-plan.json").read_text(encoding="utf-8"))
        for name in ("GAMBIARRA_GATEWAY_ENABLED", "GAMBIARRA_GATEWAY_PORT"):
            plan["environment"].pop(name, None)
        plan["configuration"].update(model="xingchi/private-model", providers=providers, update="disable",
            warming=False, snapshots=False, mcp={"servers": {}}, skills=[], instructions=[],
            policies=[{"action": "provider.use", "resource": "*", "effect": "deny"}] + [
                {"action": "provider.use", "resource": name, "effect": "allow"} for name in providers])
        profile = output / "profile"
        profile.mkdir()
        environment = helpers.prepare_environment(profile, plan, password)
        config_file = Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.json"
        config_hash = helpers.fingerprint(config_file)
        environment.update(CATHORIZON_IMPORT_OPENCODE="0", CATHORIZON_WARP_AUTOSTART="0",
            CATHORIZON_LOCAL_PROXY_AUTOSTART="0", HTTP_PROXY=origin, HTTPS_PROXY=origin, ALL_PROXY=origin)
        state = Path(environment["XDG_DATA_HOME"]) / "opencode/larpcode-settings.json"
        state.parent.mkdir(parents=True, exist_ok=True)
        state.write_text(json.dumps({"localGatewayEnabled": False, "localGatewayPort": gateway_port,
            "localGatewayApiKey": key, "localGatewayModel": OWN + "/fixtureA"}), encoding="utf-8")
        logs = [resources.enter_context((output / name).open("xb")) for name in ("stdout.private.log", "stderr.private.log")]
        report["stage"] = "launch"
        process = subprocess.Popen([str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(control_port)],
            cwd=profile, env=environment, stdin=subprocess.DEVNULL, stdout=logs[0], stderr=logs[1],
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
        control = contracts.Client(control_port, password, deadline)
        control.settle(lambda: control.json("/api/info"), lambda row: row.get("pid") == process.pid,
                       "owned-engine-readiness", 45)
        verified = True
        for method, body in [("GET", None), ("POST", {"enabled": True})]:
            check("control-anonymous-401:" + method, control.request(CONTROL, method, body, anonymous=True)[0] == 401)
        check("gateway-initially-disabled", control.json(CONTROL)["status"]["running"] is False)
        listing = control.settle(lambda: control.json(CONTROL), lambda row: all(
            OWN + "/" + name in {item["id"] for item in row["models"]} for name in models), "fixture-model-activation")
        ids = {item["id"] for item in listing["models"]}
        check("catalog-private-and-recursive-models-excluded", ids == {OWN + "/" + name for name in models})
        model_route = "/api/model?" + urllib.parse.urlencode({"location[directory]": environment["OPENCODE_CONFIG_DIR"]})
        global_models = control.settle(lambda: control.json(model_route)["data"], lambda items: any(
            row.get("providerID") == "xingchi" and row.get("id") == "private-model" for row in items),
            "private-global-default-still-available")
        check("private-global-default-still-available", any(row.get("providerID") == "xingchi"
            and row.get("id") == "private-model" for row in global_models))
        activated = control.json(CONTROL, "POST", {"enabled": True})["status"]
        check("gateway-status-contract", {"enabled", "running", "port", "baseURL", "apiKey", "apiKeyHint", "defaultModel", "excludedProviders"} <= activated.keys()
              and set(PRIVATE) <= set(activated["excludedProviders"]))
        check("owned-gateway-started", activated["running"] and activated["port"] == gateway_port and activated["apiKey"] == key)

        def gateway(route="/v1/models", payload=None, token=key, api_header=False):
            headers = {"Accept": "application/json"}
            if token is not None:
                headers["x-api-key" if api_header else "Authorization"] = token if api_header else "Bearer " + token
            request = urllib.request.Request(f"http://127.0.0.1:{gateway_port}" + route,
                headers={**headers, "Content-Type": "application/json"},
                data=json.dumps(payload).encode() if payload is not None else None)
            contracts.require(deadline > time.monotonic(), "gateway-total-deadline")
            try:
                response = control.opener.open(request, timeout=min(8, deadline - time.monotonic()))
            except urllib.error.HTTPError as error:
                response = error
            with response:
                body = response.read(contracts.MAX_BODY + 1)
                contracts.require(len(body) <= contracts.MAX_BODY, "gateway-response-limit")
                mime = response.headers.get_content_type()
                return response.status, mime, json.loads(body) if mime == "application/json" else body.decode("utf-8")

        check("public-health-ready", gateway("/health", token=None)[0] == 200)
        for route, payload in [("/v1/models", None), (CHAT, {"messages": [{"role": "user", "content": "OK"}]})]:
            for token in (None, "fixture-private-placeholder"):
                check("data-authentication-401:" + route + (":missing" if token is None else ":provider-key"), gateway(route, payload, token)[0] == 401)
        check("x-api-key-accepted", gateway(api_header=True)[0] == 200)
        check("public-catalog-matches-filtered-control", {row["id"] for row in gateway()[2]["data"]} == ids)
        if os.name == "nt":
            listeners = load("gateway_owned_listeners", "smoke_installer_ui.py").Windows().listeners(gateway_port)
            check("gateway-listens-only-owned-loopback", bool(listeners) and all(
                row["address"] == "127.0.0.1" and row["pid"] == process.pid for row in listeners))
        prompt = {"messages": [{"role": "user", "content": "OK"}]}
        for model in (*[name + "/private-model" for name in (*PRIVATE, "cathorizon-local", "alias-private", "alias-self")], "missing/model"):
            for streaming in (False, True):
                before = len(fixture.calls)
                status, mime, _ = gateway(CHAT, {**prompt, "model": model, "stream": streaming})
                check("excluded-model-pre-stream-404:" + model + ":" + str(streaming),
                      status == 404 and mime == "application/json" and len(fixture.calls) == before)
        for selection in ({}, {"model": "auto"}, {"model": OWN + "/fixtureA"}, {"model": OWN + "/fixtureB"}):
            model = selection.get("model", "auto")
            expected = OWN + "/fixtureB" if model.endswith("fixtureB") else OWN + "/fixtureA"
            before = len(fixture.calls)
            status, _, body = gateway(CHAT, {**prompt, **selection})
            check("json-content-and-own-default:" + model, status == 200 and body["model"] == expected
                  and body["choices"][0]["message"]["content"] == "OK" and len(fixture.calls) == before + 1)
        for model in ("fixtureA", "fixtureB"):
            status, mime, text = gateway(CHAT, {**prompt, "model": OWN + "/" + model, "stream": True})
            frames = [json.loads(line[6:]) for line in text.splitlines() if line.startswith("data: ") and line != "data: [DONE]"]
            check("sse-frames-content-and-done:" + model, status == 200 and mime == "text/event-stream"
                and text.count("data: [DONE]") == 1 and bool(frames) and not any("error" in row for row in frames)
                and all(row.get("object") == "chat.completion.chunk" and row["model"] == OWN + "/" + model for row in frames)
                and "".join(row["choices"][0]["delta"].get("content", "") for row in frames) == "OK"
                and frames[-1]["choices"][0]["finish_reason"] == "stop")
        tools = [{"type": "function", "function": {"name": "fixture_echo", "parameters": {"type": "object", "properties": {}}}}]
        status, _, first = gateway(CHAT, {**prompt, "model": OWN + "/fixtureTools", "tools": tools})
        message = first["choices"][0]["message"]
        check("tool-call-forwarded", status == 200 and first["model"] == OWN + "/fixtureTools" and first["choices"][0]["finish_reason"] == "tool_calls"
              and message["tool_calls"][0]["function"]["name"] == "fixture_echo")
        status, _, second = gateway(CHAT, {"model": OWN + "/fixtureTools", "tools": tools, "messages": [
            *prompt["messages"], message, {"role": "tool", "tool_call_id": "call_fixture", "content": "fixture-result"}]})
        check("tool-result-roundtrip", status == 200 and second["model"] == OWN + "/fixtureTools" and second["choices"][0]["message"]["content"] == "OK"
              and fixture.calls[-1].get("tool_result_received") is True)
        rotated = control.json(CONTROL, "POST", {"apiKey": next_key, "model": OWN + "/fixtureB"})
        check("rotate-own-key-and-select-model", rotated["status"]["defaultModel"] == OWN + "/fixtureB"
              and gateway(token=key)[0] == 401 and gateway(token=next_key)[0] == 200)
        check("updated-default-used", gateway(CHAT, prompt, next_key)[2]["model"] == OWN + "/fixtureB")
        control.json(CONTROL, "POST", {"model": ""})
        check("first-owned-model-without-global-fallback", gateway(CHAT, {**prompt, "model": "auto"}, next_key)[2]["model"] == OWN + "/fixtureA")
        control.json(CONTROL, "POST", {"model": OWN + "/fixtureB"})
        saved = json.loads(state.read_text(encoding="utf-8"))
        check("own-key-and-model-persisted", saved["localGatewayApiKey"] == next_key and saved["localGatewayModel"] == OWN + "/fixtureB")
        report["stage"] = "reset-own-key-while-running"
        was_running = control.json(CONTROL)["status"]["running"] is True
        reset = control.json(CONTROL, "POST", {"apiKey": ""})["status"]
        fresh_key = reset.get("apiKey", "")
        if isinstance(fresh_key, str) and fresh_key:
            sensitive.add(fresh_key)
        persisted = json.loads(state.read_text(encoding="utf-8")).get("localGatewayApiKey", "")
        report["key_reset"] = {"requested_empty_key": True, "listener_was_active": was_running,
            "listener_still_active": reset.get("running") is True and reset.get("port") == gateway_port,
            "new_key_nonempty": isinstance(fresh_key, str) and len(fresh_key) >= 16,
            "new_key_differs_from_previous": fresh_key != next_key and fresh_key != key,
            "local_value_nonempty": bool(persisted), "local_value_matches_new_key": persisted == fresh_key,
            "previous_key_rejected": gateway(token=next_key)[0] == 401,
            "new_key_accepted": bool(fresh_key) and gateway(token=fresh_key)[0] == 200}
        check("reset-own-key-while-running", all(report["key_reset"].values()))
        active_key = fresh_key
        check("disable-stops-listener", control.json(CONTROL, "POST", {"enabled": False})["status"]["running"] is False)
        with socket.socket() as probe:
            probe.settimeout(1)
            check("disabled-port-closed", probe.connect_ex(("127.0.0.1", gateway_port)) != 0)
        restarted = control.json(CONTROL, "POST", {"enabled": True})["status"]
        check("reenable-own-port", restarted["running"] and restarted["port"] == gateway_port and gateway(token=active_key)[0] == 200)
        with socket.socket() as occupied:
            occupied.bind(("127.0.0.1", port(used)))
            occupied.listen()
            status, body = control.request(CONTROL, "POST", {"port": occupied.getsockname()[1]})
            check("busy-port-is-not-success", status == 409 and body.get("error", {}).get("code") == "gateway_start_failed"
                  and control.json(CONTROL)["status"]["running"] is False)
        recovered = control.json(CONTROL, "POST", {"port": gateway_port})["status"]
        check("recover-own-port", recovered["running"] and recovered["port"] == gateway_port and gateway(token=active_key)[0] == 200)
        check("fixture-native-chat-and-responses-auth", bool(fixture.calls) and all(
            row["key_matches"] and row["model_matches"] and row["provider"] == OWN for row in fixture.calls))
        check("no-unexpected-proxy-or-sentinel-requests", fixture.rejected_routes == 0)
        check("global-provider-settings-preserved", helpers.fingerprint(config_file) == config_hash)
        check("no-credentials-registered", control.json("/api/credential")["data"] == [])
        check("engine-bytes-preserved", helpers.fingerprint(engine) == digest)
        completed = True
    except Exception as error:
        report["error"] = str(error) if isinstance(error, contracts.ContractError) else type(error).__name__
    finally:
        if verified and control:
            try:
                control.json(CONTROL, "POST", {"enabled": False})
            except Exception:
                pass
        if process:
            report["cleanup"] = helpers.stop_owned_process(process)
            report["owned_process_exited"] = process.poll() is not None
        resources.close()
        if fixture:
            if thread:
                fixture.shutdown()
                thread.join(timeout=2)
            fixture.server_close()
            report["fixture_calls"], report["unexpected_fixture_routes"] = fixture.calls, fixture.rejected_routes
        for name in ("stdout.private.log", "stderr.private.log"):
            path = output / name
            if path.exists():
                text = path.read_text(encoding="utf-8", errors="replace")
                for value in sensitive:
                    text = text.replace(value, "[REDACTED]")
                path.write_text(text, encoding="utf-8")
        report["success"] = bool(completed and report.get("owned_process_exited", False)
            and report.get("cleanup", {}).get("tree_termination_confirmed", False)
            and not report.get("unexpected_fixture_routes") and all(row["passed"] for row in report["checks"]))
        (output / "result.json").write_text(json.dumps(report, ensure_ascii=True, indent=2) + "\n", encoding="utf-8")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--engine-sha256", required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    report = run(args)
    print(json.dumps({name: report[name] for name in ("success", "stage", "checks", "error") if name in report}))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    raise SystemExit(main())
