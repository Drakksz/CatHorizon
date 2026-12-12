#!/usr/bin/env python3
"""Verify key-only edits in the exact engine using three local provider fixtures.

Uses a disposable imported JSONC, profile and Windows Job. No real account,
remote model or operator configuration is used. Historical receipts stay intact.
"""
from __future__ import annotations

import argparse
from contextlib import ExitStack
from datetime import datetime, timezone
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO, StringIO
import json
from pathlib import Path
import secrets
import socket
import subprocess
import threading
import time
from types import SimpleNamespace
import unittest
from unittest import mock

import check_050_installed_ui as guards
import check_050_infinite as owned
import check_050_session_runtime as sessions
import check_070_session_runtime as lifecycle
import check_studio_020 as infra

VERSION = "0.8.0"
PREFIX = "/_cathorizon/provider-proxy/provider/key"
PROVIDERS = {"xingchi": "responses", "freegg": "responses", "agentrouter": "chat"}
MODEL = "key-fixture"
TOKEN_BUDGET = 1536
REASONING_EFFORT = "high"
REQUEST_CHECKS = ("key_matches", "protocol_matches", "header_preserved", "model_matches",
                  "prompt_matches", "stream_matches", "reasoning_matches", "tokens_match", "stage_matches")


def token_field(kind):
    return "max_output_tokens" if kind == "responses" else "max_completion_tokens"


def generation_stages(nonce):
    return [{"provider": name, "stage": index,
             "key": "synthetic-original-" + name if index == 3 else f"synthetic-replacement-{name}-{index}",
             "marker": f"KEY_FIXTURE_080_{nonce}_{name}_{index}"}
            for name in PROVIDERS for index in (1, 2, 3)]


def expected_call(stage):
    return {**{name: stage[name] for name in ("provider", "stage", "marker")},
            **dict.fromkeys(REQUEST_CHECKS, True)}


def request_prompt(payload, kind):
    rows = payload.get("input" if kind == "responses" else "messages")
    if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
        return None
    users = [row for row in rows if row.get("role") == "user"]
    if len(users) != 1:
        return None
    content = users[0].get("content")
    if isinstance(content, str) and kind == "chat":
        return content
    text_type = "input_text" if kind == "responses" else "text"
    if not isinstance(content, list) or not content or not all(
            isinstance(part, dict) and part.get("type") == text_type and isinstance(part.get("text"), str)
            for part in content):
        return None
    return "".join(part["text"] for part in content)


def generate_once(api, fixture, stage):
    with fixture.lock:
        start = len(fixture.calls)
        guards.require(fixture.expected_stage is None and not fixture.errors
                       and start < len(fixture.stages) and fixture.stages[start] == stage,
                       "Unexpected local generation stage")
        fixture.expected_stage, fixture.expected_start = stage, start
    try:
        response = sessions.api_data(api, "/api/experimental/generate/text", "POST", {
            "model": {"providerID": stage["provider"], "id": MODEL}, "prompt": stage["marker"]}, timeout=35)
        with fixture.lock:
            guards.require(fixture.calls[start:] == [expected_call(stage)] and not fixture.errors,
                           "Generation requires exactly one new stage-bound local request")
        guards.require(response.get("text", "").strip() == "KEY_OK " + stage["marker"],
                       "Generation reply does not match its stage marker")
    finally:
        with fixture.lock:
            fixture.expected_stage = fixture.expected_start = None


class FixtureHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_):
        pass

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

    def do_POST(self):
        try:
            name = self.path.split("/")[1]
            kind = PROVIDERS[name]
            length = int(self.headers.get("Content-Length", "0"))
            guards.require(0 < length <= 2 * 1024 * 1024, "Unexpected fixture body length")
            payload = json.loads(self.rfile.read(length))
            guards.require(isinstance(payload, dict), "Expected local provider object")
            correct_route = self.path == f"/{name}/v1/" + ("responses" if kind == "responses" else "chat/completions")
            with self.server.lock:
                stage = self.server.expected_stage
                field = token_field(kind)
                reasoning = payload.get("reasoning")
                call = {"provider": name, "stage": stage["stage"] if stage else None,
                    "marker": stage["marker"] if stage else None,
                    "key_matches": stage is not None and self.headers.get("authorization") == "Bearer " + stage["key"],
                    "protocol_matches": correct_route,
                    "header_preserved": self.headers.get("x-cathorizon-fixture") == "preserved",
                    "model_matches": payload.get("model") == MODEL,
                    "prompt_matches": stage is not None and request_prompt(payload, kind) == stage["marker"],
                    "stream_matches": payload.get("stream") is True,
                    "reasoning_matches": (isinstance(reasoning, dict) and reasoning.get("effort") == REASONING_EFFORT
                        if kind == "responses" else payload.get("reasoning_effort") == REASONING_EFFORT),
                    "tokens_match": type(payload.get(field)) is int and payload[field] == TOKEN_BUDGET
                        and not any(key in payload for key in {"max_tokens", "max_completion_tokens", "max_output_tokens"} - {field}),
                    "stage_matches": stage is not None and stage["provider"] == name
                        and len(self.server.calls) == self.server.expected_start}
                self.server.calls.append(call)
                valid = all(call[key] for key in REQUEST_CHECKS)
            guards.require(valid, "Local provider request differs")
            reply = "KEY_OK " + stage["marker"]
            if kind == "responses":
                events = [
                    {"type": "response.output_item.added", "item": {"type": "message", "id": "msg_key"}},
                    {"type": "response.output_text.delta", "item_id": "msg_key", "delta": reply},
                    {"type": "response.output_item.done", "item": {"type": "message", "id": "msg_key",
                        "content": [{"type": "output_text", "text": reply}]}},
                    {"type": "response.completed", "response": {"id": "resp_key",
                        "usage": {"input_tokens": 1, "output_tokens": 1, "total_tokens": 2}}},
                ]
                body = "".join("event: " + event["type"] + "\ndata: " + json.dumps(event) + "\n\n" for event in events).encode()
            else:
                frames = [{"id": "key", "choices": [{"index": 0, "delta": {"role": "assistant", "content": reply}, "finish_reason": None}]},
                          {"id": "key", "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]}]
                body = ("".join("data: " + json.dumps(frame) + "\n\n" for frame in frames) + "data: [DONE]\n\n").encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            self.wfile.flush()
        except Exception:
            with self.server.lock:
                self.server.errors.append("local_provider_fixture_rejected_request")
            self.send_error(400, "Invalid fixture request")


class Fixture(ThreadingHTTPServer):
    daemon_threads = True
    block_on_close = False

    def __init__(self):
        self.calls, self.errors, self.connections, self.handlers = [], [], set(), set()
        self.stages = generation_stages(secrets.token_hex(8))
        self.expected_stage = self.expected_start = None
        self.lock = threading.Lock()
        super().__init__(("127.0.0.1", 0), FixtureHandler)

    def process_request(self, request, address):
        handler = threading.Thread(target=self.process_request_thread, args=(request, address), daemon=True)
        with self.lock:
            self.handlers.add(handler)
        try:
            handler.start()
        except BaseException:
            with self.lock:
                self.handlers.discard(handler)
            self.shutdown_request(request)
            raise

    def process_request_thread(self, *args):
        try:
            super().process_request_thread(*args)
        finally:
            with self.lock:
                self.handlers.discard(threading.current_thread())


def close_fixture(fixture, worker, *, stop_fixture=lifecycle.close_fixture, timeout=3):
    try:
        result = stop_fixture(fixture, worker, timeout=timeout)
    finally:
        with fixture.lock:
            handlers = list(fixture.handlers)
        deadline = time.monotonic() + timeout
        for handler in handlers:
            handler.join(timeout=max(0, deadline - time.monotonic()))
        guards.require(not any(handler.is_alive() for handler in handlers), "Local fixture handlers did not stop")
    guards.require(result.get("server_closed") is True and result.get("worker_stopped") is True,
                   "Local fixture did not stop")
    return {**result, "handlers_stopped": True}


def write_report(output, report):
    with (output / "result.json").open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write("\n")


def finish_run(process, job, fixture, worker, resources, report, output, *,
               stop_engine=owned.stop_owned_engine, stop_fixture=close_fixture, save_report=write_report):
    try:
        if process is not None:
            try:
                report["cleanup"] = stop_engine(process, job)
                if not (report["cleanup"].get("exited") is True
                        and report["cleanup"].get("tree_termination_confirmed") is True):
                    report["success"] = False
            except Exception as error:
                report.update(success=False, cleanup_error_class=type(error).__name__)
        if fixture is not None:
            try:
                report["fixture_cleanup"] = stop_fixture(fixture, worker)
                guards.require(all(report["fixture_cleanup"].get(key) is True for key in
                                   ("server_closed", "worker_stopped", "handlers_stopped")), "Incomplete fixture cleanup")
            except Exception as error:
                report.update(success=False, fixture_cleanup_error_class=type(error).__name__)
            finally:
                with fixture.lock:
                    report["fixture_calls"] = [dict(call) for call in fixture.calls]
                    report["fixture_errors"] = list(fixture.errors)
                    report["fixture_final_verification"] = (fixture.expected_stage is None and not fixture.errors
                        and fixture.calls == [expected_call(stage) for stage in fixture.stages])
                if not report["fixture_final_verification"]:
                    report["success"] = False
    finally:
        try:
            resources.close()
        except Exception as error:
            report.update(success=False, resource_cleanup_error_class=type(error).__name__)
        finally:
            try:
                save_report(output, report)
            except Exception as error:
                report.update(success=False, receipt_error_class=type(error).__name__)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--execute", action="store_true")
    parser.add_argument("--engine", type=Path)
    parser.add_argument("--engine-sha256")
    parser.add_argument("--compiled-inputs", type=Path)
    parser.add_argument("--compiled-inputs-sha256")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    for name in ("execute", "engine", "engine_sha256", "compiled_inputs", "compiled_inputs_sha256", "output"):
        if not getattr(args, name):
            parser.error("--" + name.replace("_", "-") + " is required")
    engine = guards.regular(args.engine)
    guards.require(guards.digest(engine) == args.engine_sha256, "Engine hash differs")
    raw = guards.regular(args.compiled_inputs).read_bytes()
    guards.require(hashlib.sha256(raw).hexdigest() == args.compiled_inputs_sha256, "Compiled manifest hash differs")
    guards.expected_assets(json.loads(raw), args.engine_sha256, engine.stat().st_size, VERSION)
    output = guards.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    report = {"schema_version": 1, "version": VERSION, "success": False, "checks": [],
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "engine_sha256": args.engine_sha256,
              "compiled_inputs_sha256": args.compiled_inputs_sha256, "personal_profile_used": False,
              "remote_model_called": False, "fixture_calls": [],
              "limits": ["Three synthetic imported providers and nine local SSE generations; no external inference or personal credential mutation.",
                         "Original JSONC, local options, model protocols and Auto JB OFF are checked in this disposable profile.",
                         "Inherited-source marking is explicit; automatic source discovery and conflicting configuration precedence are not exercised."]}
    process = job = fixture = worker = None
    resources = ExitStack()
    sensitive = set()

    def check(name, condition):
        report["checks"].append({"name": name, "passed": bool(condition)})
        guards.require(condition, name)

    try:
        fixture = Fixture()
        worker = threading.Thread(target=lambda: fixture.serve_forever(poll_interval=0.1), daemon=True)
        worker.start()
        password = secrets.token_urlsafe(24)
        sensitive.add(password)
        profile = output / "profile"
        env = infra.build_isolated_env(profile, password)
        config = sessions.fixture_config(f"http://127.0.0.1:{fixture.server_port}/v1")
        config.pop("providers")
        config["model"] = "xingchi/" + MODEL
        imported_providers = {}
        for name, kind in PROVIDERS.items():
            key = "synthetic-original-" + name
            sensitive.add(key)
            imported_providers[name] = {"name": name, "package": "@opencode/ai/providers/" + ("openai/responses" if kind == "responses" else "openai-compatible"),
                "settings": {"baseURL": f"http://127.0.0.1:{fixture.server_port}/{name}/v1", "apiKey": key,
                             "transport": "http", "encoding": "none"},
                "headers": {"x-cathorizon-fixture": "preserved"},
                "models": {MODEL: {"name": "Key fixture", "modelID": MODEL,
                    "capabilities": {"tools": False, "input": ["text"], "output": ["text"]},
                    "limit": {"context": 8192, "output": 2048}, "settings": {"reasoningEffort": REASONING_EFFORT},
                    # generate.text accepts only prompt/model; configured body fields preserve the wire budget.
                    "body": {token_field(kind): TOKEN_BUDGET}}}}
        original = profile / "original.jsonc"
        original.write_bytes(("// Original fixture stays byte-identical.\r\n" + json.dumps({"providers": imported_providers}, ensure_ascii=False) + "\r\n").encode())
        config_file = Path(env["OPENCODE_CONFIG_DIR"]) / "opencode.jsonc"
        config_file.write_bytes(("// Local preferences stay byte-identical.\n" + json.dumps(config) + "\n").encode())
        env.update(OPENCODE_CONFIG=str(original), CATHORIZON_INHERITED_CONFIG=str(original),
                   OPENCODE_CONFIG_CONTENT=json.dumps(config), CATHORIZON_IMPORT_OPENCODE="1", GAMBIARRA_NATIVE_RUST="0")
        before = {file: guards.digest(file) for file in (original, config_file)}
        data = Path(env["XDG_DATA_HOME"]) / "opencode"
        off = data / "larpcode-abliterated.json"
        off.write_bytes(b'{"enabled":false,"profile":"auto","autoGenerate":false}\n')
        before_off = off.read_bytes()
        workspace = profile / "workspace"
        workspace.mkdir()
        port = infra.reserve_loopback_port({4198, 4199, 8787, fixture.server_port})
        api = infra.LoopbackClient(f"http://127.0.0.1:{port}", password, sensitive)
        sensitive.add(api.auth_header)
        import smoke_installer_ui as gui
        image = resources.enter_context(gui.LockedImage(gui.Windows(), engine))
        check("locked_engine_identity", image.fingerprint() == args.engine_sha256)
        stdout = resources.enter_context((output / "stdout.private.log").open("xb"))
        stderr = resources.enter_context((output / "stderr.private.log").open("xb"))
        process, job, ready = owned.start_owned_engine([str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(port)], workspace, env, output, stdout, stderr)
        lifecycle.VERSION = VERSION
        info = lifecycle.wait_owned_ready(api, process, job, engine, ready)
        check("exact_owned_engine_ready", str(info["version"]).split("+")[0] == VERSION)
        check("anonymous_key_status_denied", api.json_req(PREFIX + "?id=xingchi", authenticated=False)[0] == 401)
        check("anonymous_key_mutation_denied", api.json_req(PREFIX, method="POST", data={"id": "xingchi", "apiKey": "refused"}, authenticated=False)[0] == 401)
        check("foreign_origin_denied", api.json_req(PREFIX, method="POST", data={"id": "xingchi", "apiKey": "refused"}, extra_headers={"Origin": "https://foreign.invalid"})[0] == 403)
        check("literal_key_required", api.json_req(PREFIX, method="POST", data={"id": "xingchi", "apiKey": "{env:PRIVATE_KEY}"})[0] == 400)
        for name in PROVIDERS:
            code, _, status = api.json_req(PREFIX + "?id=" + name)
            check("imported_provider_discovered_" + name, code == 200 and status.get("provider", {}).get("id") == name)
            for index in (1, 2, 3):
                restore = index == 3
                key = "synthetic-original-" + name if restore else f"synthetic-replacement-{name}-{index}"
                sensitive.add(key)
                update = {"id": name, "restore": True} if restore else {"id": name, "apiKey": key}
                code, _, changed = api.json_req(PREFIX, method="POST", data=update)
                check(f"key_update_{name}_{index}", code == 200 and changed.get("ok") is True)
                check(f"key_response_redacted_{name}_{index}", all(secret not in json.dumps(changed) for secret in sensitive))
                stage = next(stage for stage in fixture.stages if stage["provider"] == name and stage["stage"] == index)
                guards.require(stage["key"] == key, "Fixture key stage differs")
                generate_once(api, fixture, stage)
                check(f"canonical_stage_bound_generation_{name}_{index}", True)
                check(f"configuration_bytes_unchanged_{name}_{index}", all(guards.digest(file) == checksum for file, checksum in before.items()))
            check("restoration_status_" + name, changed["provider"].get("keyOverridden") is False and changed["provider"].get("canRestore") is False)
        with fixture.lock:
            check("only_nine_local_generations", fixture.calls == [expected_call(stage) for stage in fixture.stages]
                  and not fixture.errors)
        check("autojb_off_unchanged", off.read_bytes() == before_off)
        report["success"] = True
    except Exception as error:
        report["error"] = infra.redact_text(type(error).__name__ + ": " + str(error)[:800], sensitive)
    finally:
        finish_run(process, job, fixture, worker, resources, report, output)
    print(json.dumps({"success": report["success"], "checks": len(report["checks"]), "local_generations": len(report["fixture_calls"]),
                      "error": report.get("error"), "receipt_error_class": report.get("receipt_error_class")}))
    return int(not report["success"])


def self_test():
    class Acceptance(unittest.TestCase):
        def fixture(self):
            return SimpleNamespace(calls=[], errors=[], handlers=set(), lock=threading.Lock(),
                                   stages=generation_stages("selftest"), expected_stage=None, expected_start=None)

        def exchange(self, fixture, stage, variant="good"):
            name, kind = stage["provider"], PROVIDERS[stage["provider"]]
            row = {"role": "user", "content": ([{"type": "input_text", "text": stage["marker"]}]
                    if kind == "responses" else stage["marker"])}
            payload = {"model": MODEL, "stream": True, token_field(kind): TOKEN_BUDGET,
                       "input" if kind == "responses" else "messages": [row],
                       **({"reasoning": {"effort": REASONING_EFFORT}} if kind == "responses"
                          else {"reasoning_effort": REASONING_EFFORT})}
            if variant == "missing":
                payload = {"model": MODEL}
            if variant == "wrong":
                payload.update(stream=False, input=[], messages=[], max_tokens=0, max_output_tokens=0,
                               reasoning={"effort": "low"}, reasoning_effort="low")
            if variant == "prompt":
                row["content"] = [{"type": "input_text", "text": "wrong-stage"}] if kind == "responses" else "wrong-stage"
            if variant == "stream": payload["stream"] = False
            if variant == "reasoning":
                payload["reasoning" if kind == "responses" else "reasoning_effort"] = {"effort": "low"} if kind == "responses" else "low"
            if variant == "tokens": payload[token_field(kind)] = 0
            if variant == "provider": name = "agentrouter" if name != "agentrouter" else "xingchi"
            body, statuses = json.dumps(payload).encode(), []
            handler = SimpleNamespace(server=fixture, path=f"/{name}/v1/" + ("responses" if PROVIDERS[name] == "responses" else "chat/completions"),
                headers={"Content-Length": str(len(body)), "authorization": "Bearer " + ("old-key" if variant == "key" else stage["key"]),
                         "x-cathorizon-fixture": "preserved"}, rfile=BytesIO(body), wfile=BytesIO(),
                send_response=lambda code: statuses.append(code), send_error=lambda code, *_: statuses.append(code),
                send_header=lambda *_: None, end_headers=lambda: None)
            FixtureHandler.do_POST(handler)
            return statuses

        def test_generation_acceptance_rejects_old_nine_call_and_body_counterexamples(self):
            fixture = self.fixture()
            def generate(_api, _route, _method, payload, **_):
                stage = fixture.expected_stage
                self.assertEqual(payload, {"model": {"providerID": stage["provider"], "id": MODEL}, "prompt": stage["marker"]})
                self.assertEqual(self.exchange(fixture, stage), [200])
                return {"text": "KEY_OK " + stage["marker"]}
            with mock.patch.object(sessions, "api_data", side_effect=generate):
                for stage in fixture.stages:
                    generate_once(None, fixture, stage)
            self.assertEqual(len(fixture.calls), 9)
            for name in PROVIDERS:
                for variant in ("missing", "wrong", "prompt", "stream", "reasoning", "tokens", "key", "provider", "zero", "double"):
                    with self.subTest(provider=name, variant=variant):
                        fixture = self.fixture()
                        stage = next(stage for stage in fixture.stages if stage["provider"] == name)
                        fixture.stages = [stage]
                        def invalid(*_, **__):
                            if variant != "zero":
                                self.exchange(fixture, stage, "good" if variant == "double" else variant)
                            if variant == "double": self.exchange(fixture, stage)
                            return {"text": "KEY_OK " + stage["marker"]}
                        with mock.patch.object(sessions, "api_data", side_effect=invalid), self.assertRaises(AssertionError):
                            generate_once(None, fixture, stage)
            # Reproduce the old 2/0/1 distribution: the duplicate must fail on its first stage.
            fixture = self.fixture()
            def duplicated(*_, **__):
                self.exchange(fixture, fixture.expected_stage)
                self.exchange(fixture, fixture.expected_stage)
                return {"text": "KEY_OK " + fixture.expected_stage["marker"]}
            with mock.patch.object(sessions, "api_data", side_effect=duplicated), self.assertRaises(AssertionError):
                generate_once(None, fixture, fixture.stages[0])
            # A cached second reply must fail even with a valid first call still at the tail.
            fixture = self.fixture()
            fixture.calls.append(expected_call(fixture.stages[0]))
            second = fixture.stages[1]
            with mock.patch.object(sessions, "api_data", return_value={"text": "KEY_OK " + second["marker"]}), \
                 self.assertRaises(AssertionError):
                generate_once(None, fixture, second)

        def test_final_receipt_rejects_late_calls_errors_unclosed_root_and_close_failure(self):
            for mode in ("good", "late_call", "late_error", "resource_close", "root_alive", "handler_alive"):
                with self.subTest(mode=mode):
                    fixture = self.fixture()
                    fixture.calls = [expected_call(stage) for stage in fixture.stages]
                    handler = mock.Mock(is_alive=lambda: mode == "handler_alive")
                    fixture.handlers.add(handler)
                    def late(*_, **__):
                        if mode == "late_call": fixture.calls.append(dict(fixture.calls[-1]))
                        if mode == "late_error": fixture.errors.append("synthetic-late-error")
                    handler.join.side_effect = late
                    stopped = mock.Mock(return_value={"server_closed": True, "worker_stopped": True, "shutdown_bounded": True})
                    resources = mock.Mock()
                    if mode == "resource_close": resources.close.side_effect = OSError("synthetic close failure")
                    report, stream, output = {"success": True}, StringIO(), mock.MagicMock()
                    output.__truediv__.return_value.open.return_value.__enter__.return_value = stream
                    finish_run(object(), object(), fixture, None, resources, report, output,
                        stop_engine=lambda *_: {"exited": mode != "root_alive", "tree_termination_confirmed": True},
                        stop_fixture=lambda server, worker: close_fixture(server, worker, stop_fixture=stopped, timeout=0.01))
                    saved = json.loads(stream.getvalue())
                    self.assertEqual(saved["success"], mode == "good")
                    output.__truediv__.assert_called_once_with("result.json")
                    output.__truediv__.return_value.open.assert_called_once_with("x", encoding="utf-8")
                    resources.close.assert_called_once()
                    handler.join.assert_called_once()
                    self.assertLessEqual(handler.join.call_args.kwargs["timeout"], 0.01)
                    if mode == "late_call": self.assertEqual(len(saved["fixture_calls"]), 10)
                    if mode == "late_error": self.assertEqual(saved["fixture_errors"], ["synthetic-late-error"])
                    if mode == "resource_close": self.assertEqual(saved["resource_cleanup_error_class"], "OSError")

    with mock.patch.object(socket, "socket", side_effect=AssertionError("Network forbidden in self-test")), \
         mock.patch.object(subprocess, "Popen", side_effect=AssertionError("Process start forbidden in self-test")):
        result = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(Acceptance))
    return int(not result.wasSuccessful())


if __name__ == "__main__":
    raise SystemExit(main())
