#!/usr/bin/env python3
"""Check a frozen compiled engine through its normal session/Code Mode registry.

Only a private WinForms window, isolated profile and scripted loopback model are
used. No product test endpoint, remote model, installation or build is involved.
The caller supplies the engine SHA-256. Run serially after the engine build.
"""
from __future__ import annotations

import argparse
import base64
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import struct
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

import smoke_engine as helpers
from check_040_jb_live import finish_owned_cli, start_owned_cli

ROOT = Path(__file__).absolute().parents[1]
LIMIT = 16 * 1024 * 1024


def require(value, message):
    if not value:
        raise ValueError(message)


def release_owned(process, command):
    """Send argv only after start_owned_cli has assigned the wrapper's Job."""
    process.stdin.write((json.dumps(command) + "\n").encode("utf-8"))
    process.stdin.flush()
    process.stdin.close()
    process.stdin = None


def verify_owned_image(job, pid, executable):
    """Identify the real child through Job membership and its exact executable."""
    require(type(pid) is int and pid > 0 and pid in job.pids(), "Reported PID is outside the private Job.")
    image = job.image(pid)
    require(image is not None and Path(image).resolve() == Path(executable).resolve(),
            "Reported PID does not use the exact approved executable image.")
    require(pid in job.pids(), "Reported PID left the private Job during identity verification.")
    return {"pid": pid, "image": image, "job_membership_verified": True}


def cleanup_confirmed(result):
    return (result.get("exited") is True and result.get("tree_termination_confirmed") is True
            and result.get("remaining_job_pids") == [] and not any(key.endswith("error") for key in result))


def finish_contained(process, job):
    """A stopped wrapper never substitutes for an observed empty Windows Job."""
    result = {"exited": False, "tree_termination_confirmed": False}
    try:
        result = finish_owned_cli(process, job)
        require(cleanup_confirmed(result), "Private Job shutdown was not confirmed empty.")
    except Exception as error:
        result.update(error=str(error), tree_termination_confirmed=False)
    finally:
        # Recover if the helper's initial PID query failed before its own finally.
        # Any recovery remains a failed cleanup result; it cannot turn a run PASS.
        if job.job is not None:
            try:
                require(job.kernel.TerminateJobObject(job.job, 1), "Could not terminate the remaining private Job.")
                deadline = time.monotonic() + 5
                remaining = sorted(job.pids())
                while remaining and time.monotonic() < deadline:
                    time.sleep(.05)
                    remaining = sorted(job.pids())
                result["recovery_remaining_job_pids"] = remaining
            except Exception as error:
                result["recovery_error"] = str(error)
            finally:
                if not job.kernel.CloseHandle(job.job):
                    result["job_close_error"] = "Could not close the private Job handle."
                job.job = None
        try:
            process.wait(timeout=10)
            if process.stdin is not None:
                process.stdin.close()
        except Exception as error:
            result["wrapper_cleanup_error"] = str(error)
    return result


def ui_worker():
    """Playwright and its browser inherit a private Job before they can start."""
    from playwright.sync_api import sync_playwright
    origin = os.environ["CATHORIZON_FIXTURE_ORIGIN"]
    sid = os.environ["CATHORIZON_FIXTURE_SESSION_ID"]
    checks = []
    responses = []
    result = {"success": False, "checks": checks, "access_responses": responses}
    authorization = "Basic " + base64.b64encode(("opencode:" + os.environ["OPENCODE_SERVER_PASSWORD"]).encode()).decode()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ["CATHORIZON_BROWSER_EXECUTABLE"], headless=True)
            try:
                context = browser.new_context(http_credentials={"username": "opencode",
                    "password": os.environ["OPENCODE_SERVER_PASSWORD"]}, viewport={"width": 1100, "height": 900})
                # HTTP credentials respond only to a Basic challenge; the app's
                # public HTML does not challenge before its authenticated fetch.
                # Send the fixture credential only to this exact owned origin.
                context.route("**/*", lambda route: route.continue_(headers={**route.request.headers, "authorization": authorization})
                              if route.request.url.startswith(origin + "/") else route.abort())
                page = context.new_page()
                page.on("response", lambda response: responses.append({"method": response.request.method, "status": response.status})
                        if response.url.startswith(origin + "/api/permission/access") else None)
                page.goto(origin + "/")
                try:
                    page.wait_for_function("typeof window.__CATHORIZON_ACCESS__?.open === 'function'")
                    page.evaluate("sid => window.__CATHORIZON_ACCESS__.open(sid)", sid)
                    page.locator("#cathorizon-access-status").filter(has_text="Atual:").wait_for()
                    page.locator("#cathorizon-access-scope").select_option("session")
                    page.locator('input[value="partial"]').check()
                    require(page.get_by_role("button", name="Salvar acesso").is_disabled(), "UI skipped explicit confirmation.")
                    checks.append("compiled access panel requires explicit confirmation")
                    page.locator("#cathorizon-access-confirm").check(); page.get_by_role("button", name="Salvar acesso").click()
                    page.get_by_text("Acesso salvo. Regras manuais e aprovações anteriores preservadas.").wait_for()
                    page.screenshot(path=os.environ["CATHORIZON_FIXTURE_SCREENSHOT"])
                except Exception:
                    result["page_state"] = page.evaluate("({url:location.href,title:document.title,access:typeof window.__CATHORIZON_ACCESS__,status:document.getElementById('cathorizon-access-status')?.textContent})")
                    page.screenshot(path=str(Path(os.environ["CATHORIZON_FIXTURE_SCREENSHOT"]).with_name("compiled-access-failure.png")))
                    raise
            finally:
                browser.close()
        result["success"] = True
    except Exception as error:
        result["error"] = str(error)
    print(json.dumps(result))
    return 0 if result["success"] else 1


def completion(payload, task):
    """Produce one scripted tool call, then a normal assistant completion."""
    names = [item.get("function", {}).get("name", item.get("name")) for item in payload.get("tools", [])]
    result = next((item for item in payload.get("messages", [])
                   if item.get("role") == "tool" and item.get("tool_call_id") == task.get("id")), None)
    if result is not None:
        task["result"] = result.get("content")
        task["messages"] = payload.get("messages", [])
    if task and result is None and "execute" in names:
        task["advertised"] = True
        delta = {"role": "assistant", "tool_calls": [{"index": 0, "id": task["id"], "type": "function",
                 "function": {"name": "execute", "arguments": json.dumps({"code": task["code"]})}}]}
        finish = "tool_calls"
    else:
        delta = {"role": "assistant", "content": "LOCAL_PC_FIXTURE_COMPLETE"}
        finish = "stop"
    usage = {"prompt_tokens": 10, "completion_tokens": 10, "total_tokens": 20}
    if payload.get("stream"):
        chunks = [{"id": "chatcmpl-pc-fixture", "object": "chat.completion.chunk", "model": "pc-fixture",
                   "choices": [{"index": 0, "delta": delta, "finish_reason": None}]},
                  {"id": "chatcmpl-pc-fixture", "object": "chat.completion.chunk", "model": "pc-fixture",
                   "choices": [{"index": 0, "delta": {}, "finish_reason": finish}], "usage": usage}]
        return "text/event-stream", ("".join("data: " + json.dumps(item) + "\n\n" for item in chunks) + "data: [DONE]\n\n").encode()
    for item in delta.get("tool_calls", []):
        item.pop("index", None)
    return "application/json", json.dumps({"id": "chatcmpl-pc-fixture", "object": "chat.completion", "model": "pc-fixture",
        "choices": [{"index": 0, "message": delta, "finish_reason": finish}], "usage": usage}).encode()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--output", type=Path, required=True, help="New evidence directory.")
    parser.add_argument("--version", default="0.4.0")
    parser.add_argument("--browser-exe", type=Path)
    parser.add_argument("--skip-ui", action="store_true", help="Explicitly leave the compiled UI gate unverified.")
    args = parser.parse_args()
    require(os.name == "nt", "Windows is required.")
    require(re.fullmatch(r"[0-9a-fA-F]{64}", args.sha256), "Expected SHA-256 is required.")
    engine = args.engine.absolute()
    expected = args.sha256.lower()
    require(expected != helpers.REFERENCE_SHA256 and helpers.fingerprint(engine) == expected, "Compiled engine hash mismatch.")
    output = args.output.absolute()
    output.mkdir(parents=True, exist_ok=False)
    profile, workspace = output / "profile", output / "workspace"
    profile.mkdir(); workspace.mkdir()
    report = {"success": False, "engine_sha256": expected, "harness_sha256": helpers.fingerprint(Path(__file__)),
              "checks": [], "scripted_model_fixture": True,
              "remote_model_called": False, "user_apps_targeted": False, "clipboard_accessed": False,
              "profile_isolated": True, "product_build_or_install_executed": False,
              "ui_gate_requested": not args.skip_ui, "limits": [
                  "This is a scripted model integration test, not evidence of real-model reliability.",
                  "Only private WinForms controls and a loopback browser page are exercised.",
                  "Targeted Win32 messages do not establish compatibility with every Windows application."]}
    task, events, requests, blocked = {}, [], [], []
    condition = threading.Condition()
    engine_process = fixture_process = ui_process = None
    engine_job = fixture_job = ui_job = None
    environment = None
    pumps = []
    cleanup_done = False
    services = []
    sessions = []
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}), helpers.NoRedirect())

    class Fixture(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def reply(self, content_type, data):
            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers(); self.wfile.write(data)

        def do_GET(self):
            if urllib.parse.urlsplit(self.path).path != "/fixture":
                self.send_error(404); return
            self.reply("text/html; charset=utf-8", b'<!doctype html><title>CatHorizon compiled browser fixture</title><h1>Local fixture</h1><input aria-label="Fixture" value="local">')

        def do_POST(self):
            size = int(self.headers.get("Content-Length", 0))
            if not self.path.endswith("/chat/completions") or not 0 < size <= LIMIT:
                self.send_error(400); return
            try:
                payload = json.loads(self.rfile.read(size))
                require(len(requests) < 50, "Scripted model request limit exceeded.")
                with condition:
                    content_type, data = completion(payload, task)
                    requests.append({"execute_advertised": bool(task.get("advertised")), "tool_result_received": "result" in task})
                    condition.notify_all()
                self.reply(content_type, data)
            except Exception:
                self.send_error(500)

    class Proxy(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_CONNECT(self):
            blocked.append("CONNECT"); self.send_error(403)

        def do_GET(self):
            uri = urllib.parse.urlsplit(self.path)
            if uri.scheme != "http" or uri.hostname != "127.0.0.1" or uri.port != model_server.server_port or uri.path != "/fixture":
                blocked.append("outside-fixture"); self.send_error(403); return
            with client.open(self.path, timeout=3) as incoming:
                body = incoming.read(65536)
            self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)

        def do_POST(self):
            blocked.append("POST"); self.send_error(403)

    def start_server(handler):
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start(); services.append((server, thread))
        return server

    def check(name, value):
        require(value, name); report["checks"].append(name)

    def cleanup_owned():
        nonlocal cleanup_done
        if cleanup_done:
            return
        cleanup_done = True
        session_errors = []
        for sid in list(sessions):
            try:
                status, _ = api(f"/api/session/{sid}/interrupt", "POST", {})
                require(status in (200, 404), "Owned session interruption failed.")
            except Exception as error:
                session_errors.append({"sessionID": sid, "phase": "interrupt", "error": str(error)})
            try:
                status, _ = api(f"/api/session/{sid}", "DELETE")
                require(status in (200, 204, 404), "Owned session deletion failed.")
                require(api(f"/api/session/{sid}")[0] == 404, "Owned session still exists after deletion.")
                sessions.remove(sid)
            except Exception as error:
                session_errors.append({"sessionID": sid, "error": str(error)})
        report["sessions_cleanup"] = {"confirmed": not sessions and not session_errors,
            "remaining_session_ids": list(sessions), "errors": session_errors}
        # Check all Jobs even when a wrapper exited or session cleanup failed.
        # Browser and PC helpers remain inside the engine's inherited Job.
        for name, process, job in (("ui", ui_process, ui_job), ("engine", engine_process, engine_job),
                                   ("fixture", fixture_process, fixture_job)):
            if process is not None and job is not None:
                try:
                    report[name + "_cleanup"] = finish_contained(process, job)
                    if name == "ui":
                        # Also finish pipe readers left by a timed-out communicate.
                        process.communicate(timeout=5)
                except Exception as error:
                    report[name + "_cleanup"] = {"tree_termination_confirmed": False, "error": str(error)}
        for name, thread in pumps:
            thread.join(timeout=3)
            if thread.is_alive():
                report.setdefault("pipe_cleanup_errors", []).append(name)
        if environment is not None and cleanup_confirmed(report.get("engine_cleanup", {})):
            temporary = Path(environment["TEMP"])
            removed, errors = [], []
            for directory in temporary.glob("cathorizon-browser-*"):
                try:
                    deadline = time.monotonic() + 5
                    while directory.exists():
                        info = directory.lstat()
                        require(not directory.is_symlink() and not getattr(info, "st_file_attributes", 0) & 0x400
                                and directory.parent.resolve() == temporary.resolve(), "Unexpected browser profile link or path.")
                        try:
                            shutil.rmtree(directory)
                        except OSError:
                            if time.monotonic() >= deadline:
                                raise
                            time.sleep(.1)
                    removed.append(directory.name)
                except Exception as error:
                    errors.append(str(error))
            remaining = [item.name for item in temporary.glob("cathorizon-browser-*")]
            report["browser_profiles_cleanup"] = {"confirmed": not remaining and not errors,
                "removed_after_job_empty": removed, "remaining": remaining, "errors": errors}
        else:
            report["browser_profiles_cleanup"] = {"confirmed": False,
                "errors": ["Engine Job was not confirmed empty; profiles retained."]}

    def forward(name, source, destination):
        def copy():
            try:
                shutil.copyfileobj(source, destination)
            except Exception as error:
                report.setdefault("pipe_cleanup_errors", []).append(name + ": " + str(error))
            finally:
                source.close()
        thread = threading.Thread(target=copy, daemon=True)
        thread.start(); pumps.append((name, thread))

    def save_capture(name, width=None, height=None):
        def images(value):
            if isinstance(value, dict):
                for item in value.values():
                    yield from images(item)
            elif isinstance(value, list):
                for item in value:
                    yield from images(item)
            elif isinstance(value, str) and value.startswith("data:image/png;base64,"):
                yield base64.b64decode(value.split(",", 1)[1], validate=True)
        capture = next(images(task.get("messages", [])), None)
        require(capture is not None and capture[:8] == b"\x89PNG\r\n\x1a\n" and len(capture) >= 24,
                "The compiled tool did not return a PNG image to the model.")
        dimensions = struct.unpack_from(">II", capture, 16)
        require(width is None or dimensions == (width, height), "Compiled window capture dimensions mismatch.")
        (output / name).write_bytes(capture)
        check("compiled image returned through canonical model content: " + name, True)

    try:
        model_server = start_server(Fixture)
        proxy = start_server(Proxy)
        fixture_origin = f"http://127.0.0.1:{model_server.server_port}"
        plan = json.loads((ROOT / "analysis/v5-smoke-execution-plan.json").read_text(encoding="utf-8"))
        plan["environment"].pop("GAMBIARRA_NATIVE_RUST", None)
        plan["configuration"].update({"update": "disable", "model": "pcfixture/pc-fixture", "providers": {
            "pcfixture": {"name": "Scripted PC loopback fixture", "package": "aisdk:@ai-sdk/openai-compatible",
                "settings": {"baseURL": fixture_origin + "/v1", "apiKey": "local-fixture-only"}, "models": {
                    "pc-fixture": {"name": "PC fixture", "capabilities": {"tools": True, "input": ["text", "image"], "output": ["text"]},
                        "limit": {"context": 100000, "output": 12000}, "cost": {"input": 0, "output": 0}}}}}})
        password = secrets.token_urlsafe(32)
        environment = helpers.prepare_environment(profile, plan, password)
        environment.update({"OPENCODE_CLIENT": "CatHorizon", "CATHORIZON_WARP_AUTOSTART": "0",
                            "CATHORIZON_PROFILE_ROOT": str(profile), "OPENCODE_DISABLE_EXTERNAL_RULES": "1",
                            "CATHORIZON_BROWSER_PROXY": f"http://127.0.0.1:{proxy.server_port}"})
        # The isolated child deliberately lacks the host's ProgramFiles values.
        # Resolve only installed browser executables; never inherit browser data.
        candidates = [args.browser_exe.absolute()] if args.browser_exe else [
            Path(os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")) / "Microsoft/Edge/Application/msedge.exe",
            Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Microsoft/Edge/Application/msedge.exe",
            Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Google/Chrome/Application/chrome.exe",
        ]
        browser_executable = next((candidate for candidate in candidates if candidate.is_file()), None)
        require(browser_executable is not None, "Installed Edge/Chrome not found; supply --browser-exe.")
        environment["CATHORIZON_BROWSER_EXECUTABLE"] = str(browser_executable)
        report["browser_executable"] = str(browser_executable)
        configuration = plan["configuration"]
        (profile / "fixture-config.json").write_text(json.dumps(configuration), encoding="utf-8")
        environment["OPENCODE_CONFIG"] = str(profile / "fixture-config.json")
        with socket.socket() as reservation:
            reservation.bind(("127.0.0.1", 0)); port = reservation.getsockname()[1]
        origin = f"http://127.0.0.1:{port}"
        authorization = "Basic " + base64.b64encode(("opencode:" + password).encode()).decode()

        def api(route, method="GET", data=None, authenticated=True):
            require(route.startswith("/api/") and not route.startswith("//"), "Only the owned engine API is allowed.")
            headers = {"Content-Type": "application/json", "Accept": "application/json"}
            if authenticated:
                headers["Authorization"] = authorization
            request = urllib.request.Request(origin + route, method=method, headers=headers,
                data=None if data is None else json.dumps(data).encode())
            try:
                response = client.open(request, timeout=4)
            except urllib.error.HTTPError as error:
                response = error
            with response:
                body = response.read(LIMIT + 1)
                require(len(body) <= LIMIT, "Engine API response exceeded 16 MiB.")
                return response.status, json.loads(body) if body else None

        def until(predicate, timeout=60):
            deadline = time.monotonic() + timeout
            while time.monotonic() < deadline:
                value = predicate()
                if value:
                    return value
                require(engine_process.poll() is None, "Owned engine exited early.")
                with condition:
                    condition.wait(.1)
            raise TimeoutError("Compiled runtime fixture exceeded its stage deadline.")

        def create(rules=None):
            if "session_create_legacy_probe" not in report:
                # Preserve the original harness failure as an API regression
                # check. Model.Ref uses id, never the legacy model field.
                status, value = api("/api/session", "POST", {"title": "Rejected private model fixture",
                    "model": {"providerID": "pcfixture", "model": "pc-fixture"}, "permissions": []})
                report["session_create_legacy_probe"] = {"status": status, "response": value}
                if status == 200 and isinstance(value, dict) and isinstance(value.get("data"), dict):
                    sessions.append(value["data"]["id"])
                check("canonical session API rejects legacy model field without id", status == 400)
            payload = {"title": "Private PC runtime fixture", "location": {"directory": str(workspace)},
                "model": {"providerID": "pcfixture", "id": "pc-fixture", "variant": "default"}, "permissions": rules or []}
            status, value = api("/api/session", "POST", payload)
            require(status == 200, "Unable to create isolated session: HTTP " + str(status) + ": "
                    + json.dumps(value, ensure_ascii=True)[:4000])
            session = value["data"]
            sid = session["id"]; sessions.append(sid)
            report.setdefault("created_sessions", []).append({"sessionID": sid,
                "location": session["location"], "model": session.get("model")})
            require(Path(session["location"]["directory"]).resolve() == workspace.resolve()
                    and session.get("model") == payload["model"], "Created session model/location differs from the isolated fixture.")
            return sid

        def preset(sid, value):
            status, response = api("/api/permission/access", "PATCH", {"scope": "session", "sessionID": sid, "preset": value, "confirmed": True})
            require(status == 200 and response["data"]["effective"] == value, "Preset did not persist.")

        def begin(sid, code):
            task.clear(); task.update({"id": "call_fixture_" + secrets.token_hex(5), "code": code})
            status, _ = api(f"/api/session/{sid}/prompt", "POST", {"text": "Execute the private local fixture once; use no other tool. " + task["id"]})
            require(status == 200, "Session prompt was not admitted.")

        def finish(sid, marker=None):
            def completed():
                status, value = api("/api/session/active")
                return status == 200 and sid not in value["data"] and ("result" in task)
            until(completed)
            value = json.dumps(task.get("result"), ensure_ascii=True)
            report.setdefault("tool_results", []).append({"callID": task["id"],
                "expected_marker": marker, "result": task.get("result")})
            status, history = api(f"/api/session/{sid}/message")
            require(status == 200, "Compiled session transcript unavailable.")
            (output / (task["id"] + ".json")).write_text(json.dumps(history, ensure_ascii=True, indent=2) + "\n", encoding="utf-8")
            require(task.get("advertised"), "Compiled model inventory did not advertise execute.")
            if marker:
                require(marker in value, "Canonical tool result marker missing: " + marker + ": " + value[:3000])
            return value

        def wait_permission(sid, action):
            def pending():
                status, value = api(f"/api/session/{sid}/permission")
                return next((item for item in value.get("data", []) if item["action"] == action), None) if status == 200 else None
            return until(pending, 30)

        fixture_source = (ROOT / "tools/check_pc_access.ts").read_text(encoding="utf-8")
        match = re.search(r"const fixture = String.raw`(.*?)`\nconst child", fixture_source, re.S)
        require(match, "Private WinForms fixture source is missing.")
        script = match[1]
        system = Path(os.environ.get("SystemRoot", r"C:\Windows"))
        powershell = system / "System32/WindowsPowerShell/v1.0/powershell.exe"
        fixture_command = [str(powershell),
            "-NoLogo", "-NoProfile", "-NonInteractive", "-Sta", "-EncodedCommand",
            base64.b64encode(script.replace("$timer.Interval=55000", "$timer.Interval=240000").encode("utf-16le")).decode()]

        def collect():
            try:
                for line in fixture_process.stdout:
                    try:
                        entry = json.loads(line)
                        with condition:
                            events.append(entry); condition.notify_all()
                    except ValueError:
                        pass
            finally:
                fixture_process.stdout.close()
        with ExitStack() as stack:
            stack.enter_context(helpers.lock_image(engine))
            require(helpers.fingerprint(engine) == expected, "Executable changed before acquiring its read lock.")
            out = stack.enter_context((output / "engine.stdout.private.log").open("xb"))
            err = stack.enter_context((output / "engine.stderr.private.log").open("xb"))
            fixture_err = stack.enter_context((output / "fixture.stderr.private.log").open("xb"))
            # Cleanup runs before releasing the executable lock or log streams.
            stack.callback(cleanup_owned)
            engine_command = [str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(port)]
            engine_process, engine_job = start_owned_cli(engine_command, workspace, environment)
            forward("engine.stdout", engine_process.stdout, out)
            forward("engine.stderr", engine_process.stderr, err)
            release_owned(engine_process, engine_command)
            fixture_process, fixture_job = start_owned_cli(fixture_command, workspace, environment)
            forward("fixture.stderr", fixture_process.stderr, fixture_err)
            collector = threading.Thread(target=collect, daemon=True)
            collector.start(); pumps.append(("fixture.stdout", collector))
            release_owned(fixture_process, fixture_command)
            def ready():
                try:
                    status, value = api("/api/info")
                    return value if status == 200 else None
                except (OSError, ValueError):
                    return None
            info = until(ready, 45)
            report["engine_identity"] = verify_owned_image(engine_job, info.get("pid"), engine)
            report["engine_wrapper_pid"] = engine_process.pid
            check("authenticated compiled engine identity", info["version"].split("+")[0] == args.version)
            report["version"] = info["version"]
            check("access endpoint requires authentication", api("/api/permission/access", authenticated=False)[0] == 401)
            owned = until(lambda: next((item for item in events if item.get("event") == "ready"), None), 15)
            report["fixture_identity"] = verify_owned_image(fixture_job, owned.get("pid"), powershell)
            target = {"windowID": owned["windowID"], "pid": owned["pid"]}
            control = {**target, "controlID": owned["controlID"]}
            sid = create(); preset(sid, "full")
            code = "const status=await tools.computer({operation:'status'});const capture=await tools.computer(" + json.dumps({"operation": "screenshot", **target}) + ");"
            for value in [{"operation": "click", **target, "x": 60, "y": 80}, {"operation": "type_text", **control, "text": "FULL_FIXTURE"},
                          {"operation": "press_key", **control, "key": "Left"}]:
                code += "await tools.computer(" + json.dumps(value) + ");"
            begin(sid, code + "return {marker:'COMPILED_PC_FULL',status,capture};")
            finish(sid, "COMPILED_PC_FULL")
            save_capture("compiled-pc-window.png", 400, 240)
            check("compiled computer reaches private window after full authorization", any(item.get("value") == "FULL_FIXTURE" for item in events)
                and any(item.get("event") == "click" for item in events) and any(item.get("event") == "key" for item in events))
            for index, decision in enumerate(("always", "once")):
                preset(sid, "ask")
                before = list(events)
                begin(sid, "await tools.computer(" + json.dumps({"operation": "type_text", **control, "text": f"ASK{index}"}) + ");return 'COMPILED_PC_ASK';")
                permission = wait_permission(sid, "computer")
                check(f"ask {index + 1} waits before any PC effect", events == before and permission.get("source", {}).get("type") == "tool")
                api(f"/api/session/{sid}/permission/{permission['id']}/reply", "POST", {"decision": decision})
                finish(sid, "COMPILED_PC_ASK")
                check(f"ask {index + 1} executes after canonical reply", events != before)
            saved_before = api("/api/permission/saved")[1]
            rules = [{"action": "computer", "resource": "*", "effect": "deny"}]
            denied_session = create(rules); preset(denied_session, "full")
            status, effect = api(f"/api/session/{denied_session}/permission", "POST", {"action": "computer", "resources": ["windows/list_windows"]})
            check("full preserves configured manual deny", status == 200 and effect["data"]["effect"] == "deny"
                and api(f"/api/session/{denied_session}")[1]["data"]["permissions"] == rules)
            preset(sid, "blocked")
            before = list(events)
            begin(sid, "try{await tools.computer(" + json.dumps({"operation": "type_text", **control, "text": "MUST_NOT_APPEAR"}) + ");return 'UNEXPECTED_EFFECT';}catch(error){return 'COMPILED_PC_BLOCKED';}")
            finish(sid, "COMPILED_PC_BLOCKED")
            check("blocked prevents compiled PC effect and preserves saved approvals", events == before and api("/api/permission/saved")[1] == saved_before)
            browser_session = create(); preset(browser_session, "full")
            begin(browser_session, "const tab=await tools.browser.tabs.open({url:" + json.dumps(fixture_origin + "/fixture") + "});try{const snapshot=await tools.browser.snapshot({tabID:tab.id});const capture=await tools.browser.screenshot({tabID:tab.id,format:'png',maxWidth:800});return {marker:'COMPILED_BROWSER_LOCAL',title:tab.title,snapshot:snapshot.content,capture};}finally{await tools.browser.tabs.close({tabID:tab.id});}")
            browser_result = finish(browser_session, "COMPILED_BROWSER_LOCAL")
            save_capture("compiled-browser.png")
            check("compiled browser uses host OPENCODE_CLIENT and loopback fixture", "CatHorizon compiled browser fixture" in browser_result)
            if not args.skip_ui:
                ui_environment = {**environment, "CATHORIZON_FIXTURE_ORIGIN": origin,
                    "CATHORIZON_FIXTURE_SESSION_ID": sid,
                    "CATHORIZON_FIXTURE_SCREENSHOT": str(output / "compiled-access-panel.png")}
                ui_command = [sys.executable, "-B", str(Path(__file__).resolve()), "--ui-worker"]
                ui_process, ui_job = start_owned_cli(ui_command, workspace, ui_environment)
                release_owned(ui_process, ui_command)
                ui_stdout, ui_stderr = ui_process.communicate(timeout=60)
                (output / "ui.stderr.private.log").write_bytes(ui_stderr)
                ui_result = json.loads(ui_stdout)
                report["ui_result"] = ui_result
                require(ui_process.returncode == 0 and ui_result.get("success") is True,
                        "Compiled UI worker failed: " + str(ui_result.get("error", "unknown failure")))
                for name in ui_result["checks"]:
                    check(name, True)
                check("compiled UI writes effective canonical session preset", api(f"/api/permission/access?sessionID={sid}")[1]["data"]["effective"] == "partial")
                report["ui_gate_verified"] = True
            else:
                report["ui_gate_verified"] = False
            check("frozen executable bytes unchanged", helpers.fingerprint(engine) == expected)
            report["checks_passed"] = True
    except Exception as error:
        report["error"] = str(error)
    finally:
        try:
            cleanup_owned()
        except Exception as error:
            report["cleanup_error"] = str(error)
        for server, thread in reversed(services):
            try:
                server.shutdown(); server.server_close(); thread.join(timeout=3)
            except Exception as error:
                report.setdefault("server_cleanup_errors", []).append(str(error))
        report["fixture_servers_stopped"] = all(not thread.is_alive() for _, thread in services)
        report.update({"model_fixture_requests": requests, "fixture_events": events,
                       "proxy_external_attempts_blocked": len(blocked), "external_requests_forwarded": 0})
        try:
            report["engine_unchanged_after_run"] = helpers.fingerprint(engine) == expected
        except Exception as error:
            report["engine_unchanged_after_run"] = False
            report["identity_error"] = str(error)
        report["cleanup_confirmed"] = (report.get("sessions_cleanup", {}).get("confirmed") is True
            and all(cleanup_confirmed(report.get(name + "_cleanup", {})) for name in
                    (["engine", "fixture"] + (["ui"] if not args.skip_ui else [])))
            and report.get("browser_profiles_cleanup", {}).get("confirmed") is True
            and not report.get("pipe_cleanup_errors") and not report.get("cleanup_error")
            and not report.get("server_cleanup_errors") and report["fixture_servers_stopped"])
        report["success"] = (report.get("checks_passed") is True and report["cleanup_confirmed"]
                             and report["engine_unchanged_after_run"] and not report.get("error"))
        (output / "report.json").write_text(json.dumps(report, ensure_ascii=True, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"success": report["success"], "checks": len(report["checks"]), "report": str(output / "report.json"), "error": report.get("error")}))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    raise SystemExit(ui_worker() if sys.argv[1:] == ["--ui-worker"] else main())
