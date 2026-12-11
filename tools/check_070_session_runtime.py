#!/usr/bin/env python3
"""Run the preserved session assertions with 0.7.0-owned lifecycle helpers.

The 0.5/0.6 runners remain historical. --self-test uses disposable fixtures and
mocks only; it does not start a listener, browser, engine or model.
"""
from __future__ import annotations

import argparse
from contextlib import ExitStack
from datetime import datetime, timezone
import hashlib
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import socket
import sys
import threading
import time
from types import SimpleNamespace
import unittest
from unittest import mock
import urllib.parse

import check_050_session_runtime as regression
import check_050_installed_ui as qa
import check_050_infinite as owned
import check_studio_020 as infra

VERSION = "0.7.0"


def read_compiled_manifest(manifest, expected_hash, engine_hash, engine_bytes):
    """Hash and parse the same bounded read; no second pathname read is trusted."""
    qa.require(re.fullmatch(r"[a-fA-F0-9]{64}", expected_hash or ""), "Invalid manifest SHA-256")
    qa.require(0 < manifest.stat().st_size <= 16 * 1024 * 1024, "Compiled manifest exceeds its limit")
    content = manifest.read_bytes()
    qa.require(hashlib.sha256(content).hexdigest() == expected_hash.lower(), "Compiled manifest SHA-256 differs")
    try:
        document = json.loads(content)
    except (ValueError, UnicodeError):
        raise AssertionError("Compiled manifest is not valid JSON") from None
    return qa.expected_assets(document, engine_hash, engine_bytes, VERSION)


def wait_owned_ready(client, process, job, engine, ready, timeout=45, *, clock=time.monotonic, pause=time.sleep):
    deadline = clock() + timeout
    while clock() < deadline:
        qa.require(process.poll() is None, "Owned engine wrapper exited before readiness")
        try:
            code, _, info = client.json_req("/api/info", timeout=min(1, max(0.01, deadline - clock())))
            pid = None
            if ready.is_file() and ready.stat().st_size <= 32:
                value = ready.read_bytes()
                if re.fullmatch(rb"[0-9]{1,12}", value):
                    pid = int(value)
            if (code == 200 and isinstance(info, dict) and type(info.get("pid")) is int
                    and info["pid"] == pid and info.get("status", "ready") != "starting"):
                qa.require(str(info.get("version", "")).split("+")[0] == VERSION, "Owned API version differs")
                qa.require(pid in job.pids(), "API PID is outside the owned engine Job")
                image = job.image(pid)
                qa.require(image and os.path.normcase(str(Path(image).absolute())) == os.path.normcase(str(engine)),
                           "Owned engine image differs")
                return info
        except (OSError, ValueError):
            pass
        pause(min(0.1, max(0, deadline - clock())))
    raise TimeoutError("Owned engine did not become ready within the bounded timeout")


class UsageHandler(regression.UsageHandler):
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


class UsageFixture(ThreadingHTTPServer):
    daemon_threads = True
    block_on_close = False

    def __init__(self):
        self.calls, self.errors, self.connections = [], [], set()
        self.lock = threading.Lock()
        super().__init__(("127.0.0.1", 0), UsageHandler)


def close_fixture(server, worker, timeout=3, *, thread_factory=threading.Thread):
    """Every wait is bounded, including BaseServer.shutdown after partial startup."""
    errors = []
    stopper = None
    try:
        if worker is not None and worker.ident is not None and worker.is_alive():
            def shutdown():
                try:
                    server.shutdown()
                except Exception:
                    errors.append("shutdown_failed")
            stopper = thread_factory(target=shutdown, daemon=True)
            stopper.start()
            stopper.join(timeout=timeout)
            if stopper.is_alive():
                errors.append("shutdown_timeout")
    finally:
        with server.lock:
            connections = list(server.connections)
        for connection in connections:
            try:
                connection.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass
            try:
                connection.close()
            except OSError:
                errors.append("connection_close_failed")
        try:
            server.server_close()
        finally:
            if worker is not None and worker.ident is not None:
                worker.join(timeout=timeout)
                if worker.is_alive():
                    errors.append("worker_timeout")
    qa.require(not errors, "Local fixture cleanup did not finish within its bound")
    return {"server_closed": True, "worker_stopped": True, "shutdown_bounded": True}


def close_session_resources(process, job, fixture, worker, report, *, stop_engine=owned.stop_owned_engine,
                            stop_fixture=close_fixture):
    """An engine cleanup error must never skip fixture cleanup or the receipt."""
    safe = process is None
    if process is not None:
        try:
            report["cleanup"] = stop_engine(process, job)
            safe = bool(report["cleanup"].get("exited") and report["cleanup"].get("tree_termination_confirmed"))
            if not safe:
                report["status"] = "failed"
        except Exception as error:
            report.update(status="failed", cleanup_error_class=type(error).__name__)
    if fixture is not None:
        try:
            report["fixture_cleanup"] = stop_fixture(fixture, worker)
            report["local_fixture"] = {"calls": list(fixture.calls), "errors": list(fixture.errors)}
            if report["status"] == "passed_local_session_runtime" and (
                    sorted(fixture.calls) != sorted(regression.TURNS) or fixture.errors):
                report.update(status="failed", fixture_final_verification=False)
            else:
                report["fixture_final_verification"] = not fixture.errors
        except Exception as error:
            safe = False
            report.update(status="failed", fixture_cleanup_error_class=type(error).__name__)
    return safe


def session_guard(origin, report):
    def guard(route):
        request = route.request
        uri = urllib.parse.urlsplit(request.url)
        if f"{uri.scheme}://{uri.netloc}" != origin:
            report["external_requests"].append(uri.hostname)
            return route.abort("blockedbyclient")
        preference_sync = request.method == "POST" and uri.path == "/_larpcode/ui-state"
        # This runner owns an empty disposable profile. Appearance synchronization
        # may write there, unlike the installed-profile runner's strict no-op rule.
        allowed = (request.method in {"GET", "HEAD", "OPTIONS"} or preference_sync
                   or request.method == "POST" and (re.fullmatch(r"/api/session/ses_[\w-]+/view", uri.path)
                   or qa.is_local_worktree_refresh(request.method, uri.path)
                   or qa.is_local_warmup(request.method, uri.path) or qa.is_read_only_rpc(request.method, uri.path)))
        if not allowed:
            report["unexpected_ui_mutations"].append({"method": request.method, "path": uri.path})
            return route.abort("blockedbyclient")
        if preference_sync:
            report["disposable_preference_sync_requests"] += 1
        qa.record_local_warmup(request.method, uri.path, report)
        return route.continue_()
    return guard


def exercise_sessions(client, process, page, origin, workspace, report, check, output):
    """Keep the historical token/UI assertions; change only their lifecycle owner."""
    from playwright.sync_api import expect
    sid = regression.api_data(client, "/api/session", "POST", regression.session_payload("Usage runtime A", workspace))["id"]
    other_id = regression.api_data(client, "/api/session", "POST", regression.session_payload("Usage runtime B", workspace))["id"]
    regression.navigate_session(page, origin, sid)
    first = regression.TURNS["USAGE_FIXTURE_FIRST_050"]
    regression.api_data(client, f"/api/session/{sid}/prompt", "POST", {"text": "USAGE_FIXTURE_FIRST_050"})
    report["fixture_model_called"] = True
    regression.wait_completed(client, sid, first, process, page)
    regression.counter_matches(page, qa.token_total(first))
    check("first_turn_inline_counter_matches_real_get", True, {"total": qa.token_total(first)})
    qa.shot(page, output, report, "session-first-inline.png")
    panel, usage = regression.inspect_panel(page, sid, first, check)
    qa.shot(page, output, report, "session-first-panel.png")
    panel.get_by_role("button", name="Fechar", exact=True).click()
    expect(usage).to_be_focused()
    editor = page.locator('[data-component="composer-editor"][contenteditable="true"]:visible').first
    editor.click()
    combined = regression.cumulative(first, regression.TURNS["USAGE_FIXTURE_SECOND_050"])
    regression.api_data(client, f"/api/session/{sid}/prompt", "POST", {"text": "USAGE_FIXTURE_SECOND_050"})
    recorded = regression.wait_completed(client, sid, combined, process, page)
    regression.counter_matches(page, qa.token_total(recorded["tokens"]))
    expect(panel).to_be_hidden()
    expect(editor).to_be_focused()
    check("second_turn_accumulates_without_modal_or_manual_refresh", qa.token_total(combined) > qa.token_total(first),
          {"before": qa.token_total(first), "after": qa.token_total(combined), "modal_opened": False})
    qa.shot(page, output, report, "session-second-inline.png")
    panel, _ = regression.inspect_panel(page, sid, combined, check)
    qa.shot(page, output, report, "session-second-panel.png")
    panel.get_by_role("button", name="Fechar", exact=True).click()
    other = regression.TURNS["USAGE_FIXTURE_OTHER_050"]
    regression.api_data(client, f"/api/session/{other_id}/prompt", "POST", {"text": "USAGE_FIXTURE_OTHER_050"})
    regression.wait_completed(client, other_id, other, process, page)
    regression.navigate_session(page, origin, other_id)
    regression.counter_matches(page, qa.token_total(other))
    regression.navigate_session(page, origin, sid)
    regression.counter_matches(page, qa.token_total(combined))
    check("canonical_two_session_switch_keeps_distinct_totals", True,
          {"session_a_total": qa.token_total(combined), "session_b_total": qa.token_total(other)})
    qa.shot(page, output, report, "canonical-session-return.png")
    profile_tokens = regression.cumulative(combined, other)
    analytics = regression.wait_fixture_analytics(client, process, profile_tokens, report)
    check("profile_analytics_total_today_and_model_after_normal_cache", regression.analytics_matches(analytics, profile_tokens),
          {"total": analytics["totals"]["total"], "todayTokens": analytics["totals"]["todayTokens"],
           "observed_delay_seconds": report["profile_analytics"]["elapsed_seconds"], "force_requested": False})
    usage = page.locator('[data-slot="composer-usage"]:visible').first
    with page.expect_response(lambda response: urllib.parse.urlsplit(response.url).path == "/_larpcode/usage/analytics") as refreshed:
        usage.click()
    qa.require(refreshed.value.status == 200 and regression.analytics_matches(refreshed.value.json(), profile_tokens),
               "Reopened usage panel did not receive the exact fixture analytics")
    panel = page.locator("dialog.ch-usage-dialog")
    expect(panel).to_be_visible()
    history = panel.locator(".ch-usage-analytics")
    compact = page.evaluate("value => new Intl.NumberFormat('pt-BR', {notation:'compact', maximumFractionDigits:1}).format(value)", qa.token_total(profile_tokens))
    values = history.locator(".ch-usage-stats .ch-usage-stat-value")
    expect(values.nth(0)).to_have_text(compact)
    expect(values.nth(1)).to_have_text(compact)
    model = f"{regression.PROVIDER}/{regression.MODEL}"
    expect(history.locator(".ch-usage-model").filter(has=page.get_by_text(model, exact=True)).locator(".ch-usage-model-meta")).to_contain_text(compact)
    check("reopened_usage_shows_real_profile_analytics", qa.token_total(profile_tokens) == 4950,
          {"api_total": 4950, "displayed_total_and_today": compact, "model": model})
    qa.shot(page, output, report, "profile-analytics-real-4950.png")
    panel.get_by_role("button", name="Fechar", exact=True).click()


def runtime(args):
    qa.require(args.execute and os.name == "nt", "Explicit Windows runtime execution is required")
    qa.require(re.fullmatch(r"[a-fA-F0-9]{64}", args.engine_sha256 or ""), "Invalid engine SHA-256")
    engine, manifest = qa.regular(args.engine), qa.regular(args.compiled_inputs)
    expected = read_compiled_manifest(manifest, args.compiled_inputs_sha256, args.engine_sha256, engine.stat().st_size)
    output = qa.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    profile = output / "profile"
    report = {"schema_version": 1, "version": VERSION, "status": "failed", "private": True,
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "checks": [], "screenshots": [],
              "page_errors": [], "console_errors": [], "console_error_details": [], "http_error_responses": [],
              "external_requests": [], "unexpected_ui_mutations": [], "local_warmup_requests": [],
              "disposable_preference_sync_requests": 0, "fixture_model_called": False, "remote_model_called": False,
              "personal_profile_used": False, "isolated_profile": True, "network_rotation_requested": False,
              "identity": {"engine_sha256": args.engine_sha256.lower(), "compiled_inputs_sha256": args.compiled_inputs_sha256.lower()},
              "limits": ["Local SSE fixtures, not upstream inference; exactly three explicit fixture turns.",
                         "JavaScript browser routing is not a backend network sandbox.",
                         "Local Whisper warmup remains permitted; no audio or transcription check.",
                         "Appearance sync writes only in this disposable profile; installed QA enforces byte preservation."]}
    def check(name, value, evidence=None):
        report["checks"].append({"check": name, "passed": bool(value), "evidence": evidence})
        qa.require(value, name)
    process = job = fixture = worker = None
    sensitive = set()
    stack = ExitStack()
    try:
        report["stage"] = "disposable_fixture_and_environment"
        fixture = UsageFixture()
        worker = threading.Thread(target=lambda: fixture.serve_forever(poll_interval=0.1), daemon=True)
        worker.start()
        password = secrets.token_urlsafe(32)
        sensitive.add(password)
        environment = infra.build_isolated_env(profile, password)
        config = regression.fixture_config(f"http://127.0.0.1:{fixture.server_port}/v1")
        config_file = Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.json"
        config_file.write_text(json.dumps(config), encoding="utf-8")
        environment.update(OPENCODE_CONFIG_CONTENT=json.dumps(config), OPENCODE_CONFIG=str(config_file),
                           CATHORIZON_IMPORT_OPENCODE="0", GAMBIARRA_NATIVE_RUST="0")
        data = Path(environment["XDG_DATA_HOME"]) / "opencode"
        (data / "larpcode-settings.json").write_text(json.dumps({"localGatewayEnabled": False, "autoRotate": False,
            "egress": "warp", "freeFallback": False}), encoding="utf-8")
        (data / "larpcode-abliterated.json").write_text('{"enabled":false,"autoGenerate":false}', encoding="utf-8")
        workspace = profile / "workspace"
        workspace.mkdir()
        origin = f"http://127.0.0.1:{infra.reserve_loopback_port({4198, 4199, 8787, fixture.server_port})}"
        client = infra.LoopbackClient(origin, password, sensitive)
        sensitive.add(client.auth_header)
        import smoke_installer_ui as gui
        lock = stack.enter_context(gui.LockedImage(gui.Windows(), engine))
        qa.require(lock.fingerprint() == args.engine_sha256.lower(), "Locked engine identity differs")
        stdout = stack.enter_context((output / "engine-stdout.private.log").open("xb"))
        stderr = stack.enter_context((output / "engine-stderr.private.log").open("xb"))
        report["stage"] = "owned_engine_start_and_readiness"
        process, job, ready = owned.start_owned_engine([str(engine), "serve", "--hostname", "127.0.0.1", "--port",
            origin.rsplit(":", 1)[1]], workspace, environment, output, stdout, stderr)
        info = wait_owned_ready(client, process, job, engine, ready)
        check("authenticated_owned_engine_version", info["version"].split("+")[0] == VERSION,
              {"pid": info["pid"], "job_verified": True})
        catalog = regression.wait_fixture_catalog(client, process, workspace)
        check("public_model_catalog_provider_id", any(regression.model_identity(row) == (regression.PROVIDER, regression.MODEL) for row in catalog))
        from playwright.sync_api import sync_playwright
        report["stage"] = "disposable_browser_and_session_assertions"
        with regression.infra_driver_environment(environment), sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--disable-background-networking", "--disable-sync"])
            page = None
            try:
                context = browser.new_context(locale="pt-BR", viewport={"width": 1440, "height": 1000},
                    extra_http_headers={"Authorization": client.auth_header}, service_workers="block")
                context.route("**/*", session_guard(origin, report))
                def websocket_guard(ws):
                    uri = urllib.parse.urlsplit(ws.url)
                    if uri.scheme == "ws" and f"http://{uri.netloc}" == origin:
                        ws.connect_to_server()
                    else:
                        report["external_requests"].append(uri.hostname)
                        ws.close(code=1008, reason="offline fixture")
                context.route_web_socket("**/*", websocket_guard)
                page = context.new_page()
                page.set_default_timeout(10000)
                page.on("pageerror", lambda error: report["page_errors"].append(type(error).__name__))
                page.on("console", lambda message: qa.record_console_error(message, origin, report))
                page.on("response", lambda response: qa.record_http_error(response, origin, report))
                page.goto(origin, wait_until="domcontentloaded")
                regression.dismiss_onboarding(page)
                qa.verify_http_assets(context, origin, expected, qa.REQUIRED_ASSETS, report)
                exercise_sessions(client, process, page, origin, workspace, report, check, output)
                check("exactly_three_local_fixture_calls", sorted(fixture.calls) == sorted(regression.TURNS) and not fixture.errors,
                      {"calls": list(fixture.calls), "errors": list(fixture.errors)})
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
                browser.close()
    except Exception as error:
        report.update(status="failed", error_class=type(error).__name__, failed_stage=report.get("stage"))
    finally:
        safe = close_session_resources(process, job, fixture, worker, report)
        try:
            stack.close()
        except Exception as error:
            safe = False
            report.update(status="failed", image_or_log_cleanup_error_class=type(error).__name__)
        if profile.exists() and safe:
            try:
                shutil.rmtree(profile)
                report["temporary_profile_removed"] = True
            except OSError as error:
                report.update(status="failed", temporary_profile_removed=False, profile_cleanup_error_class=type(error).__name__)
        elif profile.exists():
            report["temporary_profile_removed"] = False
        with (output / "result.json").open("x", encoding="utf-8") as stream:
            stream.write(infra.redact_text(json.dumps(report, ensure_ascii=False, indent=2), sensitive) + "\n")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]), "report": str(output / "result.json"),
                      "error_class": report.get("error_class")}))
    return int(report["status"] != "passed_local_session_runtime")


def self_test():
    class Lifecycle(unittest.TestCase):
        def test_manifest_hash_and_parse_use_the_same_single_read(self):
            first = b'{"fixture":"first"}'
            manifest = mock.Mock()
            manifest.stat.return_value.st_size = len(first)
            manifest.read_bytes.side_effect = [first, b'{"fixture":"swapped"}']
            with mock.patch.object(qa, "expected_assets", return_value={}) as expected:
                self.assertEqual(read_compiled_manifest(manifest, hashlib.sha256(first).hexdigest(), "a" * 64, 1), {})
            manifest.read_bytes.assert_called_once()
            self.assertEqual(expected.call_args.args[0], {"fixture": "first"})

        def test_manifest_mismatch_stops_before_parser_binding(self):
            manifest = mock.Mock()
            manifest.stat.return_value.st_size = 2
            manifest.read_bytes.return_value = b"{}"
            with mock.patch.object(qa, "expected_assets") as expected, self.assertRaises(AssertionError):
                read_compiled_manifest(manifest, "a" * 64, "b" * 64, 1)
            expected.assert_not_called()

        def readiness(self, replies, *, inside=True, image=True):
            client, process, job, ready = mock.Mock(), mock.Mock(), mock.Mock(), mock.Mock()
            client.json_req.side_effect = replies
            process.poll.return_value = None
            job.pids.return_value = {123} if inside else {456}
            engine = Path("synthetic-engine.exe").absolute()
            job.image.return_value = str(engine) if image else str(Path("other.exe").absolute())
            ready.is_file.return_value = True
            ready.stat.return_value.st_size = 3
            ready.read_bytes.return_value = b"123"
            clock = [0.0]
            def advance(seconds): clock[0] += seconds
            return client, process, job, engine, ready, clock, advance

        def test_readiness_requires_successful_http_ready_child_and_job_image(self):
            exact = {"pid": 123, "version": VERSION, "status": "ready"}
            items = self.readiness([(500, {}, exact), (200, {}, {**exact, "status": "starting"}), (200, {}, exact)])
            client, process, job, engine, ready, clock, advance = items
            self.assertEqual(wait_owned_ready(client, process, job, engine, ready, 1, clock=lambda: clock[0], pause=advance), exact)
            self.assertEqual(client.json_req.call_count, 3)

        def test_http500_never_passes_after_timeout(self):
            items = self.readiness([(500, {}, {"pid": 123, "version": VERSION})] * 20)
            client, process, job, engine, ready, clock, advance = items
            with self.assertRaises(TimeoutError):
                wait_owned_ready(client, process, job, engine, ready, 0.2, clock=lambda: clock[0], pause=advance)

        def test_readiness_refuses_foreign_job_or_replaced_image(self):
            for inside, image in ((False, True), (True, False)):
                items = self.readiness([(200, {}, {"pid": 123, "version": VERSION})], inside=inside, image=image)
                client, process, job, engine, ready, clock, advance = items
                with self.assertRaises(AssertionError):
                    wait_owned_ready(client, process, job, engine, ready, 1, clock=lambda: clock[0], pause=advance)

        def test_failed_thread_start_never_calls_unstarted_server_shutdown(self):
            server, worker = mock.Mock(), mock.Mock()
            server.lock = threading.Lock()
            server.connections = set()
            worker.ident = None
            self.assertTrue(close_fixture(server, worker)["worker_stopped"])
            server.shutdown.assert_not_called()
            server.server_close.assert_called_once()
            worker.join.assert_not_called()

        def test_shutdown_wait_is_bounded_and_server_closes_on_timeout(self):
            server, worker, stopper = mock.Mock(), mock.Mock(), mock.Mock()
            server.lock, server.connections = threading.Lock(), set()
            worker.ident = 1
            worker.is_alive.return_value = True
            stopper.is_alive.return_value = True
            with self.assertRaises(AssertionError):
                close_fixture(server, worker, timeout=0.25, thread_factory=mock.Mock(return_value=stopper))
            stopper.join.assert_called_once_with(timeout=0.25)
            worker.join.assert_called_once_with(timeout=0.25)
            server.server_close.assert_called_once()

        def test_engine_cleanup_failure_does_not_skip_fixture_or_mark_safe(self):
            report = {"status": "passed_local_session_runtime"}
            fixture = SimpleNamespace(calls=[], errors=[])
            stop_fixture = mock.Mock(return_value={"worker_stopped": True})
            stop_engine = mock.Mock(side_effect=RuntimeError("synthetic-private-error"))
            self.assertFalse(close_session_resources(object(), object(), fixture, object(), report,
                                                    stop_engine=stop_engine, stop_fixture=stop_fixture))
            self.assertEqual(report["status"], "failed")
            self.assertNotIn("synthetic-private-error", json.dumps(report))
            stop_fixture.assert_called_once()

        def test_exited_root_with_live_job_does_not_become_cleanup_pass(self):
            report = {"status": "passed_local_session_runtime"}
            self.assertFalse(close_session_resources(object(), object(), None, None, report,
                stop_engine=lambda *_: {"exited": True, "tree_termination_confirmed": False}))
            self.assertEqual(report["status"], "failed")

        def test_start_helper_assigns_job_before_releasing_engine_wrapper(self):
            process, job = mock.Mock(), mock.Mock()
            process._handle = 17
            events = []
            job.kernel.AssignProcessToJobObject.side_effect = lambda *_: events.append("assigned") or 1
            process.stdin.write.side_effect = lambda *_: events.append("released")
            with mock.patch.dict(sys.modules, {"smoke_native": SimpleNamespace(WindowsRun=lambda: job)}), \
                    mock.patch.object(owned.subprocess, "Popen", return_value=process):
                child, actual_job, _ = owned.start_owned_engine(["synthetic-engine.exe"], Path("owned-workspace"), {},
                    Path("owned-output"), object(), object())
            self.assertIs(child, process)
            self.assertIs(actual_job, job)
            self.assertEqual(events, ["assigned", "released"])

        def test_stop_helper_terminates_remaining_descendant_when_root_already_exited(self):
            process, job = mock.Mock(), mock.Mock()
            process.poll.return_value = 0
            job.pids.side_effect = [{42}, set(), set()]
            job.kernel.TerminateJobObject.return_value = 1
            result = owned.stop_owned_engine(process, job)
            self.assertTrue(result["exited"] and result["tree_termination_confirmed"])
            job.kernel.TerminateJobObject.assert_called_once()
            job.kernel.CloseHandle.assert_called_once()

        def test_late_fixture_call_cannot_keep_success_after_cleanup(self):
            report = {"status": "passed_local_session_runtime"}
            fixture = SimpleNamespace(calls=list(regression.TURNS) + ["unexpected"], errors=[])
            self.assertTrue(close_session_resources(None, None, fixture, None, report,
                stop_fixture=lambda *_: {"worker_stopped": True}))
            self.assertEqual(report["status"], "failed")
            self.assertFalse(report["fixture_final_verification"])

    prior = regression.self_test()
    result = unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(Lifecycle))
    return int(bool(prior) or not result.wasSuccessful())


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
    args.version = VERSION
    if args.self_test:
        return self_test()
    for name in ("execute", "engine", "engine_sha256", "compiled_inputs", "compiled_inputs_sha256", "output"):
        if not getattr(args, name):
            parser.error("--" + name.replace("_", "-") + " is required for runtime")
    return runtime(args)


if __name__ == "__main__":
    raise SystemExit(main())
