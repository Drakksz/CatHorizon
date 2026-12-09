#!/usr/bin/env python3
"""Extend check_gateway's compiled-engine fixture with Messages/Responses ingress.

Run serially after the final build. The existing gateway harness owns the engine,
fixture, baseline checks and cleanup; this adapter adds public protocol checks
when that harness first enables its gateway. All generated profiles and logs live
under Temp. Only the sanitized report is written to --report. No remote model is
requested. Proxy trapping is application-level containment, not packet capture.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import time
from types import SimpleNamespace
import urllib.error
import urllib.request


ROOT = Path(__file__).resolve().parents[1]
ROUTES = {"messages": "/v1/messages", "responses": "/v1/responses"}


def sse_events(text):
    events, name, data = [], "message", []
    for line in [*text.replace("\r\n", "\n").split("\n"), ""]:
        if not line:
            if data:
                events.append((name, json.loads("\n".join(data))))
            name, data = "message", []
        elif line.startswith("event:"):
            name = line[6:].lstrip(" ")
        elif line.startswith("data:"):
            data.append(line[5:].lstrip(" "))
    return events


def run(args):
    if args.report.exists():
        raise FileExistsError("Choose a new report path; previous evidence is preserved")
    spec = importlib.util.spec_from_file_location("current_gateway_baseline", ROOT / "tools/check_gateway.py")
    gateway = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(gateway)
    contracts = gateway.load("current_gateway_contracts", "check_provider_editor_contracts.py")
    helpers = contracts.load_helpers()
    checks, owned, attempted = [], {}, False
    dependency_paths = ["tools/check_current_gateway_protocols.py", "tools/check_gateway.py",
                        "tools/check_provider_editor_contracts.py", "tools/smoke_engine.py",
                        "analysis/v5-smoke-execution-plan.json"]
    dependencies = {name: helpers.fingerprint(ROOT / name) for name in dependency_paths}

    def check(label, condition):
        checks.append({"contract": label, "passed": bool(condition)})
        contracts.require(condition, label)

    def protocol_checks(client, status):
        fixture = owned["fixture"]
        key = status["apiKey"]
        origin = f"http://127.0.0.1:{status['port']}"
        info = client.json("/api/info")
        check("compiled-api-version", str(info.get("version", "")).split("+", 1)[0] == args.version)

        def request(protocol, payload, token=key, api_key=False, route=None):
            path = route or ROUTES[protocol]
            contracts.require(path in {*ROUTES.values(), "/messages", "/responses"}, "owned-gateway-path")
            headers = {"Accept": "application/json, text/event-stream", "Content-Type": "application/json"}
            if protocol == "messages":
                headers["anthropic-version"] = "2023-06-01"
            if token is not None:
                headers["x-api-key" if api_key else "Authorization"] = token if api_key else "Bearer " + token
            remaining = client.deadline - time.monotonic()
            contracts.require(remaining > 0, "protocol-total-deadline")
            message = urllib.request.Request(origin + path, method="POST", headers=headers,
                                             data=json.dumps(payload).encode("utf-8"))
            try:
                response = client.opener.open(message, timeout=min(8, remaining))
            except urllib.error.HTTPError as error:
                response = error
            with response:
                body = response.read(contracts.MAX_BODY + 1)
                contracts.require(len(body) <= contracts.MAX_BODY, "protocol-response-limit")
                mime = response.headers.get_content_type()
                return response.status, mime, json.loads(body) if mime == "application/json" else body.decode("utf-8")

        def payload(protocol, model="fixtureA", stream=False):
            content = {"messages": [{"role": "user", "content": "OK"}]} if protocol == "messages" else {"input": "OK"}
            return {"model": gateway.OWN + "/" + model, "stream": stream,
                    "max_tokens" if protocol == "messages" else "max_output_tokens": 32, **content}

        def text_of(protocol, body):
            if protocol == "messages":
                return "".join(item.get("text", "") for item in body.get("content", []) if item.get("type") == "text")
            return "".join(part.get("text", "") for item in body.get("output", [])
                           if item.get("type") == "message" for part in item.get("content", [])
                           if part.get("type") == "output_text")

        def native_json(protocol, body, model, tool=False):
            if not isinstance(body, dict) or body.get("model") != gateway.OWN + "/" + model:
                return False
            usage = body.get("usage", {})
            if not all(isinstance(usage.get(field), int) and usage[field] >= 0 for field in ("input_tokens", "output_tokens")):
                return False
            if protocol == "messages":
                return (str(body.get("id", "")).startswith("msg_") and body.get("type") == "message"
                        and body.get("role") == "assistant" and body.get("stop_reason") == ("tool_use" if tool else "end_turn"))
            return (str(body.get("id", "")).startswith("resp_") and body.get("object") == "response"
                    and body.get("status") == "completed" and body.get("error") is None)

        for protocol in ROUTES:
            for token, name in ((None, "missing"), ("fixture-private-placeholder", "provider-key")):
                before = len(fixture.calls)
                code, mime, body = request(protocol, payload(protocol), token)
                check(f"{protocol}:auth-401:{name}", code == 401 and mime == "application/json"
                      and isinstance(body, dict) and "error" in body and len(fixture.calls) == before)
            for model in ("xingchi/private-model", "alias-private/private-model", "alias-self/private-model", "missing/model"):
                for stream in (False, True):
                    before = len(fixture.calls)
                    code, mime, body = request(protocol, {**payload(protocol, stream=stream), "model": model})
                    check(f"{protocol}:model-404-before-sse:{model}:{stream}", code == 404 and mime == "application/json"
                          and isinstance(body, dict) and "error" in body and len(fixture.calls) == before)
            for model in ("fixtureA", "fixtureB"):
                before = len(fixture.calls)
                code, mime, body = request(protocol, payload(protocol, model), api_key=protocol == "messages")
                check(f"{protocol}:native-json:{model}", code == 200 and mime == "application/json"
                      and native_json(protocol, body, model) and text_of(protocol, body) == "OK"
                      and len(fixture.calls) == before + 1)
                before = len(fixture.calls)
                code, mime, text = request(protocol, payload(protocol, model, True), api_key=protocol == "messages")
                check(f"{protocol}:sse-http:{model}", code == 200 and mime == "text/event-stream")
                events = sse_events(text)
                names = [name for name, _ in events]
                check(f"{protocol}:sse-native-events:{model}", bool(events)
                      and all(row.get("type") == name and "error" not in row for name, row in events)
                      and "[DONE]" not in text and len(fixture.calls) == before + 1)
                if protocol == "messages":
                    deltas = [row["delta"].get("text", "") for name, row in events if name == "content_block_delta"]
                    check(f"{protocol}:sse-completion:{model}", names[0] == "message_start" and names[-1] == "message_stop"
                          and events[0][1]["message"]["model"] == gateway.OWN + "/" + model
                          and "content_block_start" in names and "content_block_stop" in names
                          and "".join(deltas) == "OK" and any(name == "message_delta"
                              and row.get("delta", {}).get("stop_reason") == "end_turn" for name, row in events))
                else:
                    end = events[-1][1].get("response", {})
                    check(f"{protocol}:sse-completion:{model}", names[0] == "response.created" and names[-1] == "response.completed"
                          and [row.get("sequence_number") for _, row in events] == list(range(len(events)))
                          and "".join(row.get("delta", "") for name, row in events if name == "response.output_text.delta") == "OK"
                          and native_json(protocol, end, model) and text_of(protocol, end) == "OK")

            code, mime, body = request(protocol, payload(protocol), route="/" + protocol)
            check(f"{protocol}:unprefixed-alias", code == 200 and mime == "application/json"
                  and native_json(protocol, body, "fixtureA") and text_of(protocol, body) == "OK")
            schema = {"type": "object", "properties": {}}
            tool = ({"name": "fixture_echo", "input_schema": schema} if protocol == "messages" else
                    {"type": "function", "name": "fixture_echo", "parameters": schema})
            first_payload = {**payload(protocol, "fixtureTools"), "tools": [tool]}
            before = len(fixture.calls)
            code, mime, first = request(protocol, first_payload)
            check(f"{protocol}:tool-json-envelope", code == 200 and mime == "application/json"
                  and native_json(protocol, first, "fixtureTools", tool=True) and len(fixture.calls) == before + 1)
            items = first.get("content", []) if protocol == "messages" else first.get("output", [])
            calls = [item for item in items if item.get("type") == ("tool_use" if protocol == "messages" else "function_call")]
            check(f"{protocol}:tool-call-forwarded", len(calls) == 1 and calls[0].get("name") == "fixture_echo"
                  and calls[0].get("id" if protocol == "messages" else "call_id") == "call_fixture"
                  and (calls[0].get("input") if protocol == "messages" else json.loads(calls[0].get("arguments", "null"))) == {})
            if protocol == "messages":
                continuation = {"messages": [*first_payload["messages"], {"role": "assistant", "content": items},
                    {"role": "user", "content": [{"type": "tool_result", "tool_use_id": "call_fixture", "content": "fixture-result"}]}]}
            else:
                continuation = {"input": [{"role": "user", "content": "OK"}, *items,
                    {"type": "function_call_output", "call_id": "call_fixture", "output": "fixture-result"}]}
            before = len(fixture.calls)
            code, mime, second = request(protocol, {**first_payload, **continuation})
            check(f"{protocol}:tool-result-roundtrip", code == 200 and mime == "application/json"
                  and native_json(protocol, second, "fixtureTools") and text_of(protocol, second) == "OK"
                  and len(fixture.calls) == before + 1 and fixture.calls[-1].get("tool_result_received") is True)
            code, mime, text = request(protocol, {**first_payload, "stream": True})
            check(f"{protocol}:tool-sse-http", code == 200 and mime == "text/event-stream")
            events = sse_events(text)
            check(f"{protocol}:tool-sse-no-error", bool(events) and all(name != "error" and "error" not in row for name, row in events))
            if protocol == "messages":
                starts = [row["content_block"] for name, row in events if name == "content_block_start"]
                arguments = "".join(row.get("delta", {}).get("partial_json", "") for name, row in events if name == "content_block_delta")
                check(f"{protocol}:tool-sse-forwarded", any(item.get("type") == "tool_use"
                      and item.get("name") == "fixture_echo" and item.get("id") == "call_fixture" for item in starts)
                      and json.loads(arguments) == {} and events[-1][0] == "message_stop"
                      and any(name == "message_delta" and row.get("delta", {}).get("stop_reason") == "tool_use" for name, row in events))
            else:
                done = [row["item"] for name, row in events if name == "response.output_item.done"]
                check(f"{protocol}:tool-sse-forwarded", any(item.get("type") == "function_call"
                      and item.get("name") == "fixture_echo" and item.get("call_id") == "call_fixture"
                      and json.loads(item.get("arguments", "null")) == {} for item in done)
                      and events[-1][0] == "response.completed")

    class ProtocolClient(contracts.Client):
        def json(self, route, method="GET", payload=None):
            nonlocal attempted
            result = super().json(route, method, payload)
            if not attempted and route == gateway.CONTROL and method == "POST" and payload == {"enabled": True}:
                attempted = True
                check("gateway-running-before-protocols", result.get("status", {}).get("running") is True)
                protocol_checks(self, result["status"])
            return result

    def fixture_server(*values, **options):
        server = contracts.ThreadingHTTPServer(*values, **options)
        owned["fixture"] = server
        return server

    # Adapt only this freshly imported module. Frozen files and shared modules
    # retain their bytes and behavior; the original fixture handler is unchanged.
    adapted_contracts = SimpleNamespace(**{**vars(contracts), "Client": ProtocolClient, "ThreadingHTTPServer": fixture_server})
    original_load = gateway.load
    gateway.load = lambda name, filename: adapted_contracts if filename == "check_provider_editor_contracts.py" else original_load(name, filename)
    temp_parent = (args.temp_parent or Path(tempfile.gettempdir()) / "opencode").resolve()
    contracts.require(temp_parent.is_relative_to(Path(tempfile.gettempdir()).resolve()), "private-profile-must-be-under-temp")
    temp_parent.mkdir(parents=True, exist_ok=True)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    with args.report.open("x", encoding="utf-8") as report_file:
        result = {"success": False}
        private_root = None
        try:
            with tempfile.TemporaryDirectory(prefix="cathorizon-gateway-protocols-", dir=temp_parent) as private:
                private_root = Path(private)
                result = gateway.run(SimpleNamespace(engine=args.engine.resolve(), engine_sha256=args.engine_sha256,
                                                     output=private_root / "gateway"))
        except Exception as error:
            result["success"] = False
            result["adapter_error"] = type(error).__name__
        preserved = all(helpers.fingerprint(ROOT / name) == value for name, value in dependencies.items())
        checks.append({"contract": "harness-input-hashes-preserved", "passed": preserved})
        private_retained = private_root is not None and private_root.exists()
        checks.append({"contract": "private-temp-removed", "passed": not private_retained})
        result.update(schema_version=1, timestamp=datetime.now(timezone.utc).isoformat(),
                      scope="Compiled gateway baseline plus Messages/Responses ingress; local scripted upstream only",
                      protocol_checks=checks, protocol_checks_attempted=attempted, harness_inputs_sha256=dependencies,
                      ingress_routes=ROUTES, external_inference_requested=False, os_egress_capture=False,
                      private_temp_retained=private_retained, release_acceptance_claimed=False)
        result["success"] = bool(result.get("success") and attempted and checks and all(row["passed"] for row in checks))
        result["compiled_protocol_ingress_validated"] = result["success"]
        # The baseline's historical limitation describes Chat-only ingress.
        # This report replaces that scope statement with the actual added checks.
        result["limitations"] = ["Application-level proxy containment; no OS packet capture.",
                                 "Scripted Chat/Responses upstream fixtures; no remote inference or GUI validation."]
        json.dump(result, report_file, ensure_ascii=True, indent=2)
        report_file.write("\n")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--engine-sha256", "--sha256", dest="engine_sha256", required=True)
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--version", default="0.3.0")
    parser.add_argument("--temp-parent", type=Path, help="Private directory under the system Temp root")
    args = parser.parse_args()
    report = run(args)
    print(json.dumps({"success": report["success"], "protocol_checks": len(report["protocol_checks"]),
                      "failed_protocol_checks": [row["contract"] for row in report["protocol_checks"] if not row["passed"]],
                      "stage": report.get("stage"), "error": report.get("error", report.get("adapter_error")),
                      "report": str(args.report)}, ensure_ascii=True))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    raise SystemExit(main())
