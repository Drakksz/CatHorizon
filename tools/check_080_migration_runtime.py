#!/usr/bin/env python3
"""Exercise the exact 0.8.0 engine's migration bridge with disposable fixtures.

--execute requires explicit engine/manifest hashes and a new private Temp output.
--self-test exercises guards only; it never launches an engine or HTTP listener.
No operator transcript, installed profile, external model or browser is used.
"""
from __future__ import annotations

import argparse
from contextlib import ExitStack
import copy
from datetime import datetime, timezone
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import threading
import time
import unittest
from unittest import mock
import urllib.parse

import check_050_infinite as owned
import check_050_installed_ui as qa
import check_050_session_runtime as fixtures
import check_070_session_runtime as lifecycle
import check_studio_020 as infra
import smoke_engine as images
import verify_release

ROOT = Path(__file__).resolve().parents[1]
VERSION = "0.8.0"
BRIDGE = "/_cathorizon/session-migration/import"
PROVIDER, MODEL = fixtures.PROVIDER, fixtures.MODEL
FIRST = "MIGRATION_FIRST_080 synthetic remembered request"
FIRST_REPLY = "MIGRATION_REPLY_080 synthetic remembered answer"
CONTINUE = "MIGRATION_CONTINUE_080 use the prior request and answer"
CONTINUE_REPLY = "MIGRATION_HISTORY_PRESENT_080"
MAX_BODY = 4 * 1024 * 1024
MAX_MANIFEST_BYTES = 16 * 1024 * 1024
REQUIRED_SOURCES = {
    "packages/core/src/cathorizon-session-migration.ts",
    "packages/server/src/handlers/cathorizon-session-migration.ts",
    "packages/server/src/routes.ts",
}


def identity(value):
    return hashlib.sha256(json.dumps(value, ensure_ascii=True, sort_keys=True, separators=(",", ":")).encode()).hexdigest()


def message_text(value):
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return "".join(part.get("text", "") for part in value if isinstance(part, dict) and part.get("type") == "text")
    return ""


def fixture_turn(payload):
    qa.require(isinstance(payload, dict) and payload.get("model") == MODEL
               and payload.get("stream") is True and not payload.get("tools"), "Unexpected local model request")
    messages = payload.get("messages")
    qa.require(isinstance(messages, list) and all(isinstance(row, dict) for row in messages), "Missing local model history")
    users = [(index, message_text(row.get("content"))) for index, row in enumerate(messages) if row.get("role") == "user"]
    qa.require(bool(users), "Missing local user prompt")
    last_user, prompt = users[-1]
    if FIRST in prompt:
        return "source", FIRST_REPLY
    qa.require(CONTINUE in prompt, "Unadmitted local prompt")
    # keepID may reconstruct the prior exchange inside the compaction's text.
    history = "\n".join(message_text(row.get("content")) for row in messages[:last_user])
    qa.require(0 <= history.find(FIRST) < history.find(FIRST_REPLY),
               "Imported user and assistant history did not reach the model")
    return "continuation", CONTINUE_REPLY


class FixtureHandler(BaseHTTPRequestHandler):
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

    def do_GET(self):
        with self.server.lock:
            self.server.errors.append("unexpected_fixture_route")
        self.send_error(403)

    do_CONNECT = do_GET

    def do_POST(self):
        try:
            qa.require(self.path == "/v1/chat/completions" and self.headers.get("authorization") == "Bearer local-fixture-only",
                       "Unexpected fixture route or authentication")
            length = int(self.headers.get("content-length", "0"))
            qa.require(0 < length <= MAX_BODY, "Fixture request exceeds bound")
            turn, reply = fixture_turn(json.loads(self.rfile.read(length)))
            with self.server.lock:
                qa.require([*self.server.calls, turn] == ["source", "continuation"][:len(self.server.calls) + 1],
                           "Repeated or out-of-order local model request")
                self.server.calls.append(turn)
            common = {"id": "chatcmpl-migration-080", "object": "chat.completion.chunk", "created": 1, "model": MODEL}
            frames = [
                {**common, "choices": [{"index": 0, "delta": {"role": "assistant", "content": reply}, "finish_reason": None}]},
                {**common, "choices": [{"index": 0, "delta": {}, "finish_reason": "stop"}]},
                {**common, "choices": [], "usage": {"prompt_tokens": 40, "completion_tokens": 8, "total_tokens": 48}},
            ]
            body = ("".join("data: " + json.dumps(row) + "\n\n" for row in frames) + "data: [DONE]\n\n").encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except Exception as error:
            with self.server.lock:
                self.server.errors.append(type(error).__name__)
            self.send_error(400, "Local fixture rejected request")


class Fixture(ThreadingHTTPServer):
    daemon_threads, block_on_close = True, False

    def __init__(self):
        self.lock, self.connections, self.handlers = threading.Lock(), set(), set()
        self.calls, self.errors = [], []
        super().__init__(("127.0.0.1", 0), FixtureHandler)

    def process_request(self, request, address):
        worker = threading.Thread(target=self.process_request_thread, args=(request, address), daemon=True)
        with self.lock:
            self.handlers.add(worker)
        try:
            worker.start()
        except BaseException:
            with self.lock:
                self.handlers.discard(worker)
            raise

    def process_request_thread(self, *args):
        try:
            super().process_request_thread(*args)
        finally:
            with self.lock:
                self.handlers.discard(threading.current_thread())


def api(client, route, method="GET", payload=None):
    code, _, body = client.json_req(route, method=method, data=payload, timeout=8)
    qa.require(code == 200 and isinstance(body, dict), "Fixture API operation failed: " + method + " " + route.split("?")[0])
    return body


def data(client, route, method="GET", payload=None):
    body = api(client, route, method, payload)
    qa.require("data" in body, "Fixture API data envelope missing")
    return body["data"]


def session_ids(client):
    result, cursors = set(), set()
    route = "/api/session?limit=100"
    for _ in range(8):
        page = api(client, route)
        rows = page.get("data")
        qa.require(isinstance(rows, list), "Invalid fixture session catalog")
        for row in rows:
            qa.require(isinstance(row, dict) and isinstance(row.get("id"), str) and row["id"] not in result,
                       "Invalid or duplicate fixture session ID")
            result.add(row["id"])
        cursor = page.get("cursor", {}).get("next")
        if not cursor or not rows:
            return result
        qa.require(cursor not in cursors, "Fixture session cursor repeated")
        cursors.add(cursor)
        route = "/api/session?" + urllib.parse.urlencode({"cursor": cursor, "limit": 100})
    raise AssertionError("Fixture session pagination exceeded bound")


def messages(client, sid):
    rows, cursors, seen = [], set(), set()
    route = f"/api/session/{sid}/message?order=asc&limit=100"
    for _ in range(8):
        page = api(client, route)
        qa.require(isinstance(page.get("data"), list), "Invalid fixture message page")
        for row in page["data"]:
            qa.require(isinstance(row, dict) and row.get("id") not in seen, "Repeated fixture message")
            seen.add(row["id"])
            rows.append(row)
        cursor = page.get("cursor", {}).get("next")
        if not cursor or not page["data"]:
            return rows
        qa.require(cursor not in cursors, "Fixture message cursor repeated")
        cursors.add(cursor)
        route = f"/api/session/{sid}/message?" + urllib.parse.urlencode({"cursor": cursor})
    raise AssertionError("Fixture message pagination exceeded bound")


def wait_ready(client, process, job, engine, ready, timeout=45, *, clock=time.monotonic, pause=time.sleep):
    deadline = clock() + timeout
    while clock() < deadline:
        qa.require(process.poll() is None, "Owned wrapper exited before readiness")
        try:
            code, _, info = client.json_req("/api/info", timeout=min(1, max(0.01, deadline - clock())))
            pid = int(ready.read_bytes()) if ready.is_file() and ready.stat().st_size <= 32 else None
            if code == 200 and isinstance(info, dict) and type(info.get("pid")) is int and info["pid"] == pid:
                if info.get("status", "ready") == "starting":
                    pause(min(0.1, max(0, deadline - clock())))
                    continue
                qa.require(info.get("version", "").split("+")[0] == VERSION, "Owned API version differs")
                qa.require(pid in job.pids(), "API PID outside owned Job")
                image = job.image(pid)
                qa.require(image and os.path.normcase(str(Path(image).absolute())) == os.path.normcase(str(engine)),
                           "Owned engine image differs")
                return info
        except (OSError, ValueError):
            pass
        pause(min(0.1, max(0, deadline - clock())))
    raise TimeoutError("Exact owned engine not ready")


def wait_turn(client, process, sid, minimum, reply, timeout=35):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        qa.require(process.poll() is None, "Owned engine exited during fixture prompt")
        rows = messages(client, sid)
        assistants = [row for row in rows if row.get("type") == "assistant"]
        if len(assistants) > minimum:
            last = assistants[-1]
            qa.require(not last.get("error") and not last.get("retry"), "Local fixture turn failed or retried")
            if last.get("time", {}).get("completed") is not None and sid not in data(client, "/api/session/active"):
                qa.require(len(assistants) == minimum + 1 and fixtures.model_identity(last.get("model")) == (PROVIDER, MODEL),
                           "Wrong fixture assistant or model")
                qa.require(not any(part.get("type") == "tool" for part in last.get("content", [])), "Unexpected fixture tool call")
                qa.require(message_text(last.get("content")) == reply, "Fixture assistant text differs")
                return rows
        time.sleep(0.1)
    raise TimeoutError("Fixture assistant did not complete")


def export_session(client, sid):
    value = data(client, f"/api/experimental/session/{sid}/export?sanitize=false")
    qa.require(isinstance(value, dict) and set(value) == {"info", "messages"} and value["info"].get("id") == sid,
               "Native fixture export shape differs")
    qa.require(value["messages"] == messages(client, sid), "Native export and ordered GET messages differ")
    return value


def epoch(value):
    if type(value) in (int, float):
        return value
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    qa.require(parsed.tzinfo is not None, "Fixture timestamp requires a timezone")
    delta = parsed - datetime(1970, 1, 1, tzinfo=timezone.utc)
    return delta.days * 86_400_000 + delta.seconds * 1_000 + delta.microseconds // 1_000


def comparable(message):
    row = copy.deepcopy(message)
    if isinstance(row.get("time"), dict):
        row["time"] = {key: epoch(value) for key, value in row["time"].items() if value is not None}
    for part in row.get("content", []):
        if isinstance(part.get("time"), dict):
            part["time"] = {key: epoch(value) for key, value in part["time"].items() if value is not None}
    return row


def compare_history(source, copied):
    qa.require(len(source) == len(copied), "Copied message count differs")
    source_ids, copied_ids = [row["id"] for row in source], [row["id"] for row in copied]
    qa.require(len(set(copied_ids)) == len(copied_ids) and set(source_ids).isdisjoint(copied_ids), "Message IDs not remapped uniquely")
    remap = dict(zip(source_ids, copied_ids))
    for expected, actual in zip(source, copied):
        expected = comparable(expected)
        expected["id"] = remap[expected["id"]]
        if expected.get("type") == "assistant":
            # The bridge deliberately drops source workspace snapshots.
            expected.pop("snapshot", None)
        if isinstance(expected.get("metadata"), dict) and "keepID" in expected["metadata"]:
            expected["metadata"]["keepID"] = remap[expected["metadata"]["keepID"]]
        qa.require(expected == comparable(actual), "Copied history order, content, time, native data or keepID differs")


def exercise(client, process, fixture, workspace, destination, check):
    check("disposable_profile_starts_without_sessions", not session_ids(client))
    payload = fixtures.session_payload("Synthetic migration source 0.8.0", workspace)
    payload["permissions"] = [{"action": "fixture.never", "resource": "*", "effect": "allow"}]
    source = data(client, "/api/session", "POST", payload)
    sid = source["id"]
    data(client, f"/api/session/{sid}/prompt", "POST", {"text": FIRST})
    wait_turn(client, process, sid, 0, FIRST_REPLY)
    native = export_session(client, sid)
    native_before = identity(native)
    chat = [row for row in native["messages"] if row["type"] in {"user", "assistant"}]
    check("canonical_local_exchange_exported", [row["type"] for row in chat] == ["user", "assistant"] and fixture.calls == ["source"])
    transcript = copy.deepcopy(native)
    # Enrich only this disposable test payload. The canonical source export stays unchanged.
    assistant = next(row for row in transcript["messages"] if row["type"] == "assistant")
    assistant.setdefault("native", {})["qa080Opaque"] = {"mustRemainData": ["unknown-provider-record", 1]}
    user_id = next(row["id"] for row in chat if row["type"] == "user")
    transcript["messages"].append({"id": "msg_qa080_compaction", "type": "compaction", "status": "completed", "reason": "manual",
        "summary": "Synthetic summary; retain the previous exchange verbatim.", "metadata": {"keepID": user_id},
        "time": {"created": max(epoch(row["time"]["created"]) for row in transcript["messages"]) + 1}})
    transcript["info"]["permissions"] = payload["permissions"]
    origin = {"format": "opencode-session-transfer", "instanceId": "qa080-" + secrets.token_hex(12)}
    request = {"source": origin, "location": {"directory": str(destination)}, "transcript": transcript}
    child = copy.deepcopy(request)
    child["transcript"]["info"].update(id="ses_qa080_child", parentID=sid, title="Synthetic linked child")
    child["transcript"]["messages"] = []
    code, _, refused = client.json_req(BRIDGE, method="POST", data=child, timeout=8)
    check("child_requires_migrated_parent", code == 409 and refused.get("error", {}).get("code") == "parent_not_imported")
    result = api(client, BRIDGE, "POST", request)
    copy_id = result.get("sessionID")
    check("bridge_created_new_canonical_copy", result.get("imported") is True and result.get("alreadyImported") is False
          and isinstance(copy_id, str) and copy_id != sid and result.get("counts", {}).get("messages") == len(transcript["messages"]))
    copied = export_session(client, copy_id)
    check("source_permissions_stripped", not copied["info"].get("permissions") and "source_permissions_not_imported" in result.get("warnings", []))
    check("copy_model_title_and_location_preserved", copied["info"].get("title") == native["info"].get("title")
          and copied["info"].get("model") == native["info"].get("model")
          and os.path.normcase(copied["info"]["location"]["directory"]) == os.path.normcase(str(destination)))
    compare_history(transcript["messages"], copied["messages"])
    check("ordered_history_ids_keepID_and_opaque_native_preserved", True)
    check("migration_does_not_execute_historical_content", not data(client, f"/api/session/{copy_id}/inbox")
          and fixture.calls == ["source"] and copy_id not in data(client, "/api/session/active"))
    repeated = api(client, BRIDGE, "POST", request)
    check("reimport_idempotent_before_continuation", repeated.get("alreadyImported") is True and repeated.get("imported") is False
          and repeated.get("sessionID") == copy_id and export_session(client, copy_id)["messages"] == copied["messages"])
    linked = api(client, BRIDGE, "POST", child)
    linked_info = data(client, "/api/session/" + linked["sessionID"])
    check("parent_id_remapped_to_new_copy", linked.get("imported") is True and linked_info.get("parentID") == copy_id
          and linked["sessionID"] not in {copy_id, sid, child["transcript"]["info"]["id"]} and not linked_info.get("permissions"))
    expected_ids = {sid, copy_id, linked["sessionID"]}
    check("only_fixture_source_and_two_copies_exist", session_ids(client) == expected_ids)
    linked_repeat = api(client, BRIDGE, "POST", child)
    check("root_and_child_reimports_create_no_duplicate_sessions", linked_repeat.get("alreadyImported") is True
          and linked_repeat.get("imported") is False and linked_repeat.get("sessionID") == linked["sessionID"]
          and session_ids(client) == expected_ids)
    data(client, f"/api/session/{copy_id}/prompt", "POST", {"text": CONTINUE})
    continued = wait_turn(client, process, copy_id, 1, CONTINUE_REPLY)
    compare_history(transcript["messages"], continued[:len(transcript["messages"])])
    check("continuation_reaches_local_model_with_full_prior_exchange", fixture.calls == ["source", "continuation"])
    continued_before = identity(continued)
    repeated = api(client, BRIDGE, "POST", request)
    check("reimport_preserves_locally_continued_history", repeated.get("alreadyImported") is True
          and identity(messages(client, copy_id)) == continued_before)
    check("canonical_source_transcript_unchanged", identity(export_session(client, sid)) == native_before)
    return {"source_export_canonical_json_sha256": native_before, "copied_historical_messages": len(copied["messages"]),
            "copied_conversational_messages": len(chat), "continuation_message_count": len(continued),
            "real_operator_history_used": False, "opaque_native_fixture_preserved": True}


def close_resources(process, job, fixture, worker, stack, report, *, stop_engine=owned.stop_owned_engine,
                    stop_fixture=lifecycle.close_fixture):
    safe = True
    if process is not None:
        try:
            report["cleanup"] = stop_engine(process, job)
            safe = report["cleanup"].get("exited") is True and report["cleanup"].get("tree_termination_confirmed") is True
        except Exception as error:
            safe = False
            report["cleanup_error_class"] = type(error).__name__
    if fixture is not None:
        try:
            report["fixture_cleanup"] = stop_fixture(fixture, worker)
            with fixture.lock:
                handlers = list(fixture.handlers)
            deadline = time.monotonic() + 3
            for handler in handlers:
                handler.join(timeout=max(0, deadline - time.monotonic()))
            qa.require(not any(handler.is_alive() for handler in handlers), "Fixture handler remained alive")
            report["local_fixture"] = {"calls": list(fixture.calls), "errors": list(fixture.errors)}
            report["fixture_final_verification"] = fixture.calls == ["source", "continuation"] and not fixture.errors
            if not report["fixture_final_verification"]:
                report["status"] = "failed"
        except Exception as error:
            safe = False
            report["fixture_cleanup_error_class"] = type(error).__name__
    try:
        stack.close()
    except Exception as error:
        safe = False
        report["resource_cleanup_error_class"] = type(error).__name__
    if not safe:
        report["status"] = "failed"
    return safe


def verified_manifest(manifest, expected_manifest_hash, expected_engine_hash, engine_bytes):
    with manifest.open("rb") as stream:
        raw = stream.read(MAX_MANIFEST_BYTES + 1)
    qa.require(0 < len(raw) <= MAX_MANIFEST_BYTES
               and hashlib.sha256(raw).hexdigest() == expected_manifest_hash.lower(), "Compiled manifest SHA-256 differs")
    document = json.loads(raw)
    sources, _ = verify_release.compiled_records(document, VERSION)
    qa.require(REQUIRED_SOURCES <= {row["path"] for row in sources}, "Compiled manifest omits migration sources")
    qa.require(document["engine"]["sha256"].lower() == expected_engine_hash.lower()
               and document["engine"]["bytes"] == engine_bytes, "Manifest not bound to engine")
    return document


def runtime(args):
    qa.require(args.execute and os.name == "nt", "Explicit Windows --execute required")
    for name in ("engine_sha256", "compiled_inputs_sha256"):
        qa.require(re.fullmatch(r"[a-fA-F0-9]{64}", getattr(args, name) or ""), "Invalid explicit SHA-256")
    engine, manifest = qa.regular(args.engine), qa.regular(args.compiled_inputs)
    document = verified_manifest(manifest, args.compiled_inputs_sha256, args.engine_sha256, engine.stat().st_size)
    output = qa.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    profile = output / "profile"
    report = {"schema_version": 1, "version": VERSION, "private": True, "status": "failed", "checks": [],
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "identity": {
                  "engine_sha256": args.engine_sha256.lower(), "compiled_inputs_sha256": args.compiled_inputs_sha256.lower()},
              "personal_profile_used": False, "real_operator_history_used": False, "remote_model_called": False,
              "browser_started": False, "model_fixture_only": True}
    report["qa_inputs"] = [{"path": str(path.relative_to(ROOT)).replace("\\", "/"), "sha256": qa.digest(path),
                            "bytes": path.stat().st_size}
        for path in [Path(__file__), *(Path(module.__file__) for module in
                     (owned, qa, fixtures, lifecycle, infra, images, verify_release))]]

    def check(name, value):
        report["checks"].append({"name": name, "passed": bool(value)})
        qa.require(value, name)

    process = job = fixture = worker = None
    stack = ExitStack()
    try:
        stack.enter_context(images.lock_image(engine))
        check("locked_exact_engine_sha256", qa.digest(engine) == args.engine_sha256.lower()
              and engine.stat().st_size == document["engine"]["bytes"])
        fixture = Fixture()
        worker = threading.Thread(target=lambda: fixture.serve_forever(poll_interval=0.1), daemon=True)
        worker.start()
        password = secrets.token_urlsafe(32)
        environment = infra.build_isolated_env(profile, password)
        config = fixtures.fixture_config(f"http://127.0.0.1:{fixture.server_port}/v1")
        config.update(warming=False, snapshots=False, compaction={"auto": False}, instructions=[], skills=[], mcp={"servers": {}},
            permissions=[{"action": "*", "resource": "*", "effect": "deny"}],
            agents={"title": {"disabled": True}, "build": {"steps": 1}})
        config["plugins"] += ["-larpcode.prompt.auto-agents", "-larpcode.prompt.jb-enforce"]
        config_file = Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.json"
        config_file.write_text(json.dumps(config), encoding="utf-8")
        environment.update(OPENCODE_CONFIG=str(config_file), OPENCODE_CONFIG_CONTENT=json.dumps(config),
            CATHORIZON_IMPORT_OPENCODE="0", GAMBIARRA_NATIVE_RUST="0",
            HTTP_PROXY=f"http://127.0.0.1:{fixture.server_port}", HTTPS_PROXY=f"http://127.0.0.1:{fixture.server_port}")
        data_root = Path(environment["XDG_DATA_HOME"]) / "opencode"
        (data_root / "larpcode-settings.json").write_text('{"localGatewayEnabled":false,"autoRotate":false,"freeFallback":false}', encoding="utf-8")
        (data_root / "larpcode-abliterated.json").write_text('{"enabled":false,"autoGenerate":false}', encoding="utf-8")
        workspace, destination = profile / "source-fixture", profile / "copied-fixture"
        workspace.mkdir()
        destination.mkdir()
        port = infra.reserve_loopback_port({4198, 4199, 8787, fixture.server_port})
        client = infra.LoopbackClient(f"http://127.0.0.1:{port}", password, set())
        stdout = stack.enter_context((output / "stdout.private.log").open("xb"))
        stderr = stack.enter_context((output / "stderr.private.log").open("xb"))
        process, job, ready = owned.start_owned_engine([str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(port)],
            workspace, environment, output, stdout, stderr)
        info = wait_ready(client, process, job, engine, ready)
        check("owned_child_pid_image_version", type(info["pid"]) is int)
        fixtures.wait_fixture_catalog(client, process, workspace)
        report["migration"] = exercise(client, process, fixture, workspace, destination, check)
        report["status"] = "passed_compiled_migration_fixture"
    except Exception as error:
        report.update(status="failed", error_class=type(error).__name__)
        if isinstance(error, (AssertionError, TimeoutError)):
            report["failed_operation"] = str(error)[:300]
    finally:
        safe = close_resources(process, job, fixture, worker, stack, report)
        if safe and profile.exists():
            try:
                shutil.rmtree(profile)
            except OSError as error:
                report.update(status="failed", profile_cleanup_error_class=type(error).__name__)
        report["temporary_profile_removed"] = not profile.exists()
        if not report["temporary_profile_removed"]:
            report["status"] = "failed"
        report["limits"] = ["Two local SSE requests; no operator transcript, external inference, browser or installation.",
            "Synthetic test payload adds a compaction anchor and opaque native metadata to the canonical export; originals are checked unchanged.",
            "Model hooks/plugins are disabled in the disposable configuration. Proxy trapping is not an OS network sandbox.",
            "Runtime acceptance requires this exact compiled engine and manifest; source mocks do not establish runtime success."]
        with (output / "result.json").open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=True, indent=2)
            stream.write("\n")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]), "report": str(output / "result.json")}))
    return int(report["status"] != "passed_compiled_migration_fixture")


def self_test():
    class Guards(unittest.TestCase):
        def test_continuation_requires_original_user_and_assistant_history(self):
            payload = {"model": MODEL, "stream": True, "messages": [
                {"role": "user", "content": FIRST}, {"role": "assistant", "content": FIRST_REPLY},
                {"role": "user", "content": CONTINUE}]}
            self.assertEqual(fixture_turn(payload), ("continuation", CONTINUE_REPLY))
            for removed in (0, 1):
                invalid = copy.deepcopy(payload)
                invalid["messages"].pop(removed)
                with self.assertRaises(AssertionError): fixture_turn(invalid)
            compacted = {**payload, "messages": [{"role": "user", "content": FIRST + "\n" + FIRST_REPLY}, payload["messages"][-1]]}
            self.assertEqual(fixture_turn(compacted), ("continuation", CONTINUE_REPLY))
            for removed in (FIRST, FIRST_REPLY):
                invalid = copy.deepcopy(compacted)
                invalid["messages"][0]["content"] = invalid["messages"][0]["content"].replace(removed, "")
                with self.assertRaises(AssertionError): fixture_turn(invalid)

        def test_history_checker_refuses_wrong_ids_order_keepid_native_and_text(self):
            source = [{"id": "msg_a", "type": "user", "text": FIRST, "time": {"created": 1}},
                {"id": "msg_b", "type": "compaction", "metadata": {"keepID": "msg_a"}, "native": {"opaque": [1]},
                 "time": {"created": 2}}]
            copied = copy.deepcopy(source)
            copied[0]["id"], copied[1]["id"] = "msg_newa", "msg_newb"
            copied[1]["metadata"]["keepID"] = "msg_newa"
            compare_history(source, copied)
            for mode in ("same_id", "order", "keepid", "native", "text"):
                invalid = copy.deepcopy(copied)
                if mode == "same_id": invalid[0]["id"] = "msg_a"
                if mode == "order": invalid.reverse()
                if mode == "keepid": invalid[1]["metadata"]["keepID"] = "msg_a"
                if mode == "native": invalid[1]["native"]["opaque"] = [2]
                if mode == "text": invalid[0]["text"] = "lost history"
                with self.assertRaises(AssertionError): compare_history(source, invalid)
            compare_history([{"id": "msg_a", "type": "assistant", "snapshot": {"start": "source-only"},
                              "time": {"created": "2026-12-12T12:42:59.139Z"}}],
                            [{"id": "msg_newa", "type": "assistant", "time": {"created": 1797079379139}}])

        def test_manifest_refuses_wrong_bytes_version_engine_and_missing_bridge(self):
            engine_hash = "a" * 64
            document = {"version": VERSION, "source_root": "source", "engine": {"sha256": engine_hash, "bytes": 12},
                "source_inputs": [{"path": name, "sha256": "b" * 64, "bytes": 1}
                                  for name in sorted(verify_release.COMPILED_SOURCE_MINIMUM | REQUIRED_SOURCES)],
                "web_inputs": [{"path": "packages/v5-web/assets/fixture.js", "sha256": "c" * 64, "bytes": 1}]}
            for mode in ("good", "hash", "version", "engine", "size", "missing_bridge", "oversized"):
                value = copy.deepcopy(document)
                if mode == "version": value["version"] = "0.7.0"
                if mode == "engine": value["engine"]["sha256"] = "d" * 64
                if mode == "size": value["engine"]["bytes"] = 13
                if mode == "missing_bridge": value["source_inputs"] = [row for row in value["source_inputs"] if row["path"] not in REQUIRED_SOURCES]
                raw = json.dumps(value).encode()
                manifest = mock.Mock(open=lambda *_: BytesIO(raw))
                expected_hash = "0" * 64 if mode == "hash" else hashlib.sha256(raw).hexdigest()
                with mock.patch(__name__ + ".MAX_MANIFEST_BYTES", 16 if mode == "oversized" else MAX_MANIFEST_BYTES):
                    if mode == "good": self.assertEqual(verified_manifest(manifest, expected_hash, engine_hash, 12), document)
                    else:
                        with self.assertRaises((AssertionError, ValueError)):
                            verified_manifest(manifest, expected_hash, engine_hash, 12)

        def test_ordered_message_reads_follow_cursor_without_hiding_duplicates(self):
            for mode in ("good", "duplicate", "repeated_cursor"):
                first = {"data": [{"id": "msg_a"}], "cursor": {"next": "opaque080"}}
                last = {"data": [{"id": "msg_a" if mode == "duplicate" else "msg_b"}],
                        "cursor": {"next": "opaque080"} if mode == "repeated_cursor" else {}}
                responses = iter([first, last])
                routes = []
                def request(route, **_):
                    routes.append(route)
                    return 200, {}, next(responses)
                client = mock.Mock(json_req=request)
                if mode == "good":
                    self.assertEqual([row["id"] for row in messages(client, "ses_fixture")], ["msg_a", "msg_b"])
                    self.assertEqual(routes[-1], "/api/session/ses_fixture/message?cursor=opaque080")
                else:
                    with self.assertRaises(AssertionError): messages(client, "ses_fixture")

        def test_session_catalog_follows_terminal_cursor_and_refuses_duplicates(self):
            for mode in ("good", "duplicate", "repeated_cursor"):
                first = {"data": [{"id": "ses_a"}], "cursor": {"next": "session-page-080"}}
                final = {"data": [{"id": "ses_a" if mode == "duplicate" else "ses_b"}],
                         "cursor": {"next": "session-page-080"} if mode == "repeated_cursor" else {"next": "terminal-080"}}
                replies = iter([first, final, {"data": [], "cursor": {}}])
                routes = []
                def request(route, **_):
                    routes.append(route)
                    return 200, {}, next(replies)
                client = mock.Mock(json_req=request)
                if mode == "good":
                    self.assertEqual(session_ids(client), {"ses_a", "ses_b"})
                    self.assertEqual(routes[-1], "/api/session?cursor=terminal-080&limit=100")
                else:
                    with self.assertRaises(AssertionError): session_ids(client)

        def test_readiness_rejects_foreign_version_pid_image_and_job_without_server(self):
            engine = Path("synthetic-engine.exe").absolute()
            exact = {"version": VERSION, "pid": 123}
            for mode in ("good", "version", "pid", "image", "job", "http"):
                info = {**exact, **({"version": "0.7.0"} if mode == "version" else {})}
                if mode == "pid": info["pid"] = 321
                client = mock.Mock(json_req=lambda *a, **k: (500 if mode == "http" else 200, {}, info))
                ready = mock.Mock(is_file=lambda: True, stat=lambda: type("Stat", (), {"st_size": 3})(), read_bytes=lambda: b"123")
                job = mock.Mock(pids=lambda: set() if mode == "job" else {123}, image=lambda _: "foreign.exe" if mode == "image" else str(engine))
                ticks = [0.0]
                run = lambda: wait_ready(client, mock.Mock(poll=lambda: None), job, engine, ready, timeout=0.2,
                    clock=lambda: ticks[0], pause=lambda delay: ticks.__setitem__(0, ticks[0] + delay))
                if mode == "good": self.assertEqual(run()["pid"], 123)
                else:
                    with self.assertRaises((AssertionError, TimeoutError)): run()

        def test_cleanup_requires_root_and_job_and_rechecks_late_fixture_calls(self):
            for mode in ("good", "root_alive", "descendant", "late_call"):
                fixture = mock.Mock(lock=threading.Lock(), handlers=set(), calls=["source", "continuation"], errors=[])
                report = {"status": "passed_compiled_migration_fixture"}
                stack = mock.Mock()
                def close(*_):
                    if mode == "late_call": fixture.calls.append("source")
                    return {"server_closed": True}
                safe = close_resources(mock.Mock(), mock.Mock(), fixture, None, stack, report,
                    stop_engine=lambda *_: {"exited": mode != "root_alive", "tree_termination_confirmed": mode != "descendant"},
                    stop_fixture=close)
                self.assertEqual(safe, mode in {"good", "late_call"})
                self.assertEqual(report["status"] == "failed", mode != "good")
                stack.close.assert_called_once()

    result = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(Guards))
    return int(not result.wasSuccessful())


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
        if not getattr(args, name): parser.error("--" + name.replace("_", "-") + " is required")
    return runtime(args)


if __name__ == "__main__":
    raise SystemExit(main())
