#!/usr/bin/env python3
"""Run the frozen 56+54 gateway contracts with an owned 0.7.0 lifecycle.

--execute is required. --self-test parses the historical Python and exercises
mock lifecycle guards only: no engine, listener, browser or model is started.
The bounded AST adaptation changes orchestration, never HTTP assertions.
"""
from __future__ import annotations

import argparse
import ast
import builtins
import copy
from contextlib import ExitStack
import hashlib
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile
import threading
import time
from types import ModuleType, SimpleNamespace
import unittest
from unittest import mock
import urllib.error
import urllib.request

import check_070_session_runtime as lifecycle

ROOT = Path(__file__).resolve().parents[1]
VERSION = "0.7.0"
BASELINE_COUNT, PROTOCOL_COUNT = 56, 54
REFERENCE_560_SHA256 = "4148af9e929976586c9cb7fc6ec8d3261d1dc5ea21f479dd99693cb1129bc28c"
PINNED = {
    "tools/check_gateway.py": "b1d1351c0ea28e49c29fb08d39fda4c0e4f7e685c18008017f4965015ceb1ea8",
    "tools/check_current_gateway_protocols.py": "fe9d325fb2d32a43bee7d14ad4db947d930173752d42ee50d50cc80c4ccfe92c",
    "tools/check_provider_editor_contracts.py": "346d98afe8bedce07ed40d1f087796909cce4ed92e4b9adbb7c2b8f752b42045",
    "tools/smoke_engine.py": "480a463a944203f83093ce695405cedec30e513cec1824a77c641a6bb9b0b02c",
    "analysis/v5-smoke-execution-plan.json": "20c4ae5229fa23e007583bd2d858d1702e2ccbdb04cfcee2a3d6700a7af3e427",
    "tools/check_070_session_runtime.py": "6486c916fd9fc8e42d3625f3c83316a98e1e75a7ee599ef2141adcda3f2bafd5",
    "tools/check_050_infinite.py": "8925494720508de0d60e29a625460bc61c0e50727933fe2e37f5507663b169f6",
    "tools/smoke_native.py": "52a4c446695e5c4af6335294a1f66f7b60e7601acdb60840e72c3ae3299ddb87",
    "tools/smoke_installer_ui.py": "3f8ff56bf38ec385f887c04ca39d8fce7ba0c03ce73d987b973f532bf8736977",
    "tools/check_studio_020.py": "9db90a3455bf2f70dfa22ee91304576e5dfe23c6c7e2651f5bfa44112e431611",
    "tools/check_050_installed_ui.py": "36a3961e8a34b370e44a0d500d822c90ea0e5cd2237e9c7701d72c58031144a4",
    "tools/check_050_session_runtime.py": "4a323e2b7a6ef1033b82477648953ae221cedb4e91e61f180c9d6e4cd675297c",
    "tools/run_050_installed_ui.py": "d5ca5ffd1be636e24cd34688b67ffdf63dbbaf4f76f760fef13b41dabdcf1f9e",
    "tools/verify_release.py": "7a13eefc676a4e8be679ac7133b2cc5f7066c8a64cfdf3e3872ac51534c6e799",
}


def require(value, label):
    if not value:
        raise AssertionError(label)


def digest(value):
    return hashlib.sha256(value).hexdigest()


def source_snapshot(root=ROOT):
    contents = {}
    for name, expected in PINNED.items():
        file = lifecycle.qa.regular(root / name)
        require(file.stat().st_size <= 4 * 1024 * 1024, "Historical input exceeds its bound")
        content = file.read_bytes()
        require(digest(content) == expected, "Historical input hash differs: " + name)
        contents[name] = content
    return contents


def isolated_module(name, filename, contents):
    module = ModuleType(name)
    module.__file__ = str(ROOT / filename)
    exec(compile(contents[filename], module.__file__, "exec"), module.__dict__)
    return module


def ast_identity(node):
    return digest(ast.dump(node, include_attributes=False).encode())


def assertion_nodes(node):
    return sorted(ast.dump(item, include_attributes=False) for item in ast.walk(node)
                  if isinstance(item, ast.Call) and isinstance(item.func, ast.Name) and item.func.id == "check")


def adapt_gateway(contents, owner):
    """Replace four lifecycle sites, one snapshot read and the historical finally."""
    original = ast.parse(contents["tools/check_gateway.py"])
    run = next(node for node in original.body if isinstance(node, ast.FunctionDef) and node.name == "run")
    changed = copy.deepcopy(run)
    block = next(node for node in changed.body if isinstance(node, ast.Try))
    sites = {node.lineno: node for node in block.body}
    require(isinstance(sites[119], ast.Assign) and isinstance(sites[120], ast.Expr) and isinstance(sites[137], ast.Assign)
            and isinstance(sites[157], ast.Assign) and isinstance(sites[161], ast.Expr), "Historical lifecycle shape differs")
    require(ast.unparse(sites[119].value).startswith("threading.Thread(")
            and ast.unparse(sites[120].value) == "thread.start()"
            and ast.unparse(sites[137].value).startswith("json.loads((ROOT / 'analysis/v5-smoke-execution-plan.json').read_text(")
            and ast.unparse(sites[157].value.func) == "subprocess.Popen"
            and ast.unparse(sites[161].value.func) == "control.settle", "Historical lifecycle calls differ")
    sites[119].value = ast.parse("_owner.start_fixture(fixture)", mode="eval").body
    block.body[block.body.index(sites[120])] = ast.copy_location(ast.Pass(), sites[120])
    sites[137].value = ast.parse("json.loads(_execution_plan_snapshot)", mode="eval").body
    sites[157].value.func = ast.parse("_owner.launch_engine", mode="eval").body
    sites[161].value = ast.parse("_owner.wait_ready(control)", mode="eval").body
    block.finalbody = ast.parse("_owner.finish(report, resources, control, verified, completed, sensitive, output)").body
    ast.fix_missing_locations(changed)
    require(assertion_nodes(run) == assertion_nodes(changed), "Historical gateway assertions changed")
    gateway = isolated_module("gateway_070_private", "tools/check_gateway.py", contents)
    gateway._owner = owner
    gateway._execution_plan_snapshot = contents["analysis/v5-smoke-execution-plan.json"]
    exec(compile(ast.Module(body=[changed], type_ignores=[]), gateway.__file__, "exec"), gateway.__dict__)
    return gateway, {"assertion_calls_ast_sha256": digest("\n".join(assertion_nodes(run)).encode()),
                     "assertion_calls_unchanged": True, "adapted_statement_lines": [119, 120, 137, 157, 161],
                     "finally_replaced": True, "run_ast_sha256": ast_identity(changed)}


def attach_protocols(gateway, contracts, contents, owner):
    """Extract the complete historical protocol body; keep its expressions intact."""
    tree = ast.parse(contents["tools/check_current_gateway_protocols.py"])
    run = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "run")
    protocol = next(node for node in run.body if isinstance(node, ast.FunctionDef) and node.name == "protocol_checks")
    sse = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "sse_events")
    checks, fixture = [], {}
    owner.protocol_checks = checks
    owner.fixture_binding = fixture

    def check(label, value):
        checks.append({"contract": label, "passed": bool(value)})
        contracts.require(value, label)

    namespace = {"json": json, "time": time, "urllib": urllib, "gateway": gateway, "contracts": contracts,
                 "owned": fixture, "args": SimpleNamespace(version=VERSION), "check": check,
                 "ROUTES": {"messages": "/v1/messages", "responses": "/v1/responses"}}
    exec(compile(ast.Module(body=[copy.deepcopy(sse), copy.deepcopy(protocol)], type_ignores=[]),
                 str(ROOT / "tools/check_current_gateway_protocols.py"), "exec"), namespace)
    base_client = contracts.Client

    class ProtocolClient(base_client):
        def __init__(self, port, password, deadline):
            super().__init__(port, password, deadline)
            owner.password = password
            owner.sensitive.update((password, self.authorization))

        def json(self, route, method="GET", payload=None):
            result = super().json(route, method, payload)
            if not owner.protocol_attempted and route == gateway.CONTROL and method == "POST" and payload == {"enabled": True}:
                owner.protocol_attempted = True
                check("gateway-running-before-protocols", result.get("status", {}).get("running") is True)
                namespace["protocol_checks"](self, result["status"])
            return result

    contracts.Client = ProtocolClient
    contracts.ThreadingHTTPServer = owner.fixture_server
    return {"protocol_function_ast_sha256": ast_identity(protocol),
            "protocol_assertion_calls_ast_sha256": digest("\n".join(assertion_nodes(protocol)).encode()),
            "protocol_body_extracted_without_changes": True}


class RuntimeOwner:
    def __init__(self, engine, execution):
        self.engine, self.execution = engine, execution
        self.process = self.job = self.ready_file = self.server = self.worker = None
        self.pid = None
        self.password = None
        self.sensitive = set()
        self.protocol_attempted = False
        self.protocol_checks, self.fixture_binding = [], {}
        self.cleanup_safe = True
        self.finished = False
        self.job_assigned = False

    def fixture_server(self, address, handler, **options):
        require(address == ("127.0.0.1", 0) and self.server is None, "Fixture must be a single private loopback listener")

        class Handler(handler):
            def setup(current):
                super().setup()
                current.connection.settimeout(5)
                with current.server.lock:
                    current.server.connections.add(current.connection)

            def finish(current):
                try:
                    super().finish()
                finally:
                    with current.server.lock:
                        current.server.connections.discard(current.connection)

        class Server(ThreadingHTTPServer):
            daemon_threads, block_on_close = True, False

            def process_request(current, request, address):
                # Register before start so cleanup also sees a not-yet-scheduled handler.
                worker = threading.Thread(target=current.process_request_thread, args=(request, address), daemon=True)
                with current.lock:
                    current.handlers.add(worker)
                try:
                    worker.start()
                except BaseException:
                    with current.lock:
                        current.handlers.discard(worker)
                    raise

            def process_request_thread(current, *args):
                thread = threading.current_thread()
                try:
                    super().process_request_thread(*args)
                finally:
                    with current.lock:
                        current.handlers.discard(thread)

        server = Server(address, Handler, **options)
        server.lock, server.connections, server.handlers = threading.Lock(), set(), set()
        self.server = server
        self.fixture_binding["fixture"] = server
        return server

    def start_fixture(self, server, *, thread_factory=threading.Thread):
        require(server is self.server and self.worker is None, "Fixture lifecycle differs")
        self.worker = thread_factory(target=lambda: server.serve_forever(poll_interval=0.1), daemon=True)
        self.worker.start()
        return self.worker

    def launch_engine(self, command, *, cwd, env, stdin, stdout, stderr, creationflags):
        require(self.process is None and command[:4] == [str(self.engine), "serve", "--hostname", "127.0.0.1"]
                and len(command) == 6 and command[4] == "--port" and str(command[5]).isdigit(), "Unexpected engine launch")
        require(Path(cwd).is_relative_to(self.execution), "Engine workspace escaped disposable execution")
        for name in ("HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "OPENCODE_TEST_HOME", "XDG_DATA_HOME",
                     "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME", "TEMP", "TMP", "OPENCODE_CONFIG",
                     "OPENCODE_CONFIG_DIR", "OPENCODE_DB", "CATHORIZON_PROFILE_ROOT"):
            require(name in env and Path(env[name]).is_absolute() and ".." not in Path(env[name]).parts
                    and Path(env[name]).is_relative_to(self.execution), "Engine environment escaped disposable execution")
        self.cleanup_safe = False
        self.process, self.job, self.ready_file = lifecycle.owned.start_owned_engine(
            command, cwd, env, cwd.parent, stdout, stderr)
        self.job_assigned = True
        return self  # The historical assertions use the real engine PID, never the Python wrapper PID.

    def poll(self):
        return self.process.poll()

    def wait_ready(self, control):
        client = lifecycle.infra.LoopbackClient(control.origin, self.password, self.sensitive)
        info = lifecycle.wait_owned_ready(client, self.process, self.job, self.engine, self.ready_file)
        self.pid = info["pid"]
        return info

    def finish(self, report, resources, control, verified, completed, sensitive, output,
               *, stop_engine=None, stop_fixture=None):
        stop_engine = stop_engine or lifecycle.owned.stop_owned_engine
        stop_fixture = stop_fixture or lifecycle.close_fixture
        self.sensitive.update(sensitive)
        engine_safe, fixture_safe, handles_safe = self.process is None and self.cleanup_safe, True, True
        try:
            if verified and control:
                try:
                    control.json("/_larpcode/gateway", "POST", {"enabled": False})
                except Exception:
                    report["gateway_disable_before_job_cleanup_failed"] = True
            if self.process is not None:
                try:
                    report["cleanup"] = stop_engine(self.process, self.job)
                    engine_safe = bool(report["cleanup"].get("exited") and report["cleanup"].get("tree_termination_confirmed"))
                except Exception as error:
                    report["engine_cleanup_error_class"] = type(error).__name__
            report["owned_process_exited"] = engine_safe
            if self.server is not None:
                try:
                    report["fixture_cleanup"] = stop_fixture(self.server, self.worker)
                    with self.server.lock:
                        handlers = list(self.server.handlers)
                    deadline = time.monotonic() + 3
                    for handler in handlers:
                        handler.join(timeout=max(0, deadline - time.monotonic()))
                    require(not any(handler.is_alive() for handler in handlers), "Fixture handler did not stop")
                    report["fixture_calls"] = list(self.server.calls)
                    report["unexpected_fixture_routes"] = self.server.rejected_routes
                except Exception as error:
                    fixture_safe = False
                    report["fixture_cleanup_error_class"] = type(error).__name__
        finally:
            try:
                resources.close()  # Release the image lock and logs only after terminating the owned Job.
            except Exception as error:
                handles_safe = False
                report["resource_cleanup_error_class"] = type(error).__name__
            self.cleanup_safe = engine_safe and fixture_safe and handles_safe
            self.finished = True
            checks = report.get("checks", [])
            report["success"] = bool(completed and verified and self.pid is not None and self.cleanup_safe and len(checks) == BASELINE_COUNT
                and all(row.get("passed") is True for row in checks) and not report.get("unexpected_fixture_routes"))
            report["ownership"] = {"engine_pid": self.pid, "job_assigned_before_engine_creation": self.job_assigned,
                                   "cleanup_confirmed": self.cleanup_safe}


def make_runner(contents, owner):
    gateway, binding = adapt_gateway(contents, owner)
    contracts = isolated_module("gateway_contracts_070_private", "tools/check_provider_editor_contracts.py", contents)
    helpers = isolated_module("gateway_smoke_070_private", "tools/smoke_engine.py", contents)
    original_environment = helpers.prepare_environment

    def prepare_environment(root, plan, password):
        plan = copy.deepcopy(plan)
        disabled = ["-" + name for name in lifecycle.regression.DISABLED_PLUGINS]
        plan["configuration"]["plugins"] = list(dict.fromkeys(plan["configuration"].get("plugins", []) + disabled))
        environment = original_environment(root, plan, password)
        environment.update(HOME=environment["USERPROFILE"], CATHORIZON_PROFILE_ROOT=str(root),
                           OPENCODE_CONFIG=str(Path(environment["OPENCODE_CONFIG_DIR"]) / "opencode.json"))
        return environment

    helpers.prepare_environment = prepare_environment  # This module instance belongs only to this run.
    contracts.load_helpers = lambda: helpers
    binding.update(attach_protocols(gateway, contracts, contents, owner))

    def load(name, filename):
        if filename == "check_provider_editor_contracts.py":
            return contracts
        require(filename == "smoke_installer_ui.py", "Unexpected historical module dependency")
        return isolated_module(name + "_070_private", "tools/" + filename, contents)

    gateway.load = load
    return gateway.run, binding


def sanitize(value, secrets, private_root):
    if isinstance(value, dict):
        return {key: sanitize(item, secrets, private_root) for key, item in value.items()}
    if isinstance(value, list):
        return [sanitize(item, secrets, private_root) for item in value]
    if isinstance(value, str):
        for secret in sorted(secrets, key=len, reverse=True):
            if secret:
                value = value.replace(secret, "[REDACTED]")
        for spelling, label in ((str(private_root), "${PRIVATE_OUTPUT}"), (str(ROOT), "${PROJECT_ROOT}")):
            value = value.replace(spelling, label).replace(spelling.replace("\\", "/"), label)
    return value


def run(args):
    require(args.execute and os.name == "nt", "Explicit Windows --execute is required")
    for name in ("engine_sha256", "compiled_inputs_sha256"):
        require(re.fullmatch(r"[a-fA-F0-9]{64}", getattr(args, name) or ""), "Invalid explicit SHA-256")
    require(args.engine_sha256.lower() not in {*lifecycle.owned.REFERENCE_HASHES, REFERENCE_560_SHA256},
            "Reference executables are not accepted")
    contents = source_snapshot()
    engine, manifest = lifecycle.qa.regular(args.engine), lifecycle.qa.regular(args.compiled_inputs)
    lifecycle.read_compiled_manifest(manifest, args.compiled_inputs_sha256, args.engine_sha256, engine.stat().st_size)
    output = lifecycle.qa.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    execution = output / "execution"
    execution.mkdir()
    owner = RuntimeOwner(engine, execution)
    report = {"success": False, "schema_version": 1, "version": VERSION, "private": True,
              "engine_sha256": args.engine_sha256.lower(), "compiled_inputs_sha256": args.compiled_inputs_sha256.lower()}
    try:
        baseline, binding = make_runner(contents, owner)
        report = {**report, **baseline(SimpleNamespace(engine=engine, engine_sha256=args.engine_sha256, output=execution / "gateway"))}
        report["adaptation"] = binding
    except Exception as error:
        report.update(success=False, orchestration_error_class=type(error).__name__)
    finally:
        if not owner.finished:
            owner.finish(report, ExitStack(), None, False, False, set(), execution)
        try:
            preserved = all((ROOT / name).read_bytes() == content for name, content in contents.items())
        except OSError:
            preserved = False
        owner.protocol_checks.append({"contract": "harness-input-hashes-preserved", "passed": preserved})
        if owner.cleanup_safe:
            try:
                shutil.rmtree(execution)  # Exactly this run's owned subtree, after Job and fixture confirmation.
            except OSError:
                report["temporary_cleanup_failed"] = True
        removed = not execution.exists()
        owner.protocol_checks.append({"contract": "private-temp-removed", "passed": removed})
        report.update(protocol_checks=owner.protocol_checks, protocol_checks_attempted=owner.protocol_attempted,
                      harness_inputs_sha256=PINNED, private_temp_retained=not removed,
                      external_inference_requested=False, browser_started=False, release_acceptance_claimed=False, os_egress_capture=False,
                      compiled_protocol_ingress_validated=False,
                      expected_contract_counts={"baseline": BASELINE_COUNT, "protocols": PROTOCOL_COUNT})
        report["success"] = bool(report.get("success") and owner.cleanup_safe and owner.protocol_attempted and preserved and removed
            and len(report.get("checks", [])) == BASELINE_COUNT and all(row.get("passed") is True for row in report["checks"])
            and len(owner.protocol_checks) == PROTOCOL_COUNT and all(row["passed"] for row in owner.protocol_checks))
        report["compiled_protocol_ingress_validated"] = report["success"]
        report["limitations"] = ["The original 56 baseline and 54 protocol checks run once, with local Chat/Responses fixtures only.",
            "Windows Job owns the engine; browser routing/proxy trapping is not an OS network sandbox.",
            "HTTP assertions are preserved; lifecycle and disposable environment use explicit 0.7.0 adapters.",
            "Unconfirmed cleanup retains only this run's private subtree, which may contain synthetic credentials; result.json is sanitized.",
            "No remote inference, personal profile, client login, installation or universal parity is established."]
        report = sanitize(report, owner.sensitive, output)
        with (output / "result.json").open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=True, indent=2)
            stream.write("\n")
    return report


def self_test():
    contents = source_snapshot()
    scratch_parent = Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"

    def frozen_function(filename, name, namespace):
        node = next(item for item in ast.parse(contents[filename]).body
                    if isinstance(item, ast.FunctionDef) and item.name == name)
        exec(compile(ast.Module(body=[node], type_ignores=[]), str(ROOT / filename), "exec"), namespace)
        return namespace[name]

    def fixture_environment(root):
        keys = ("HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "OPENCODE_TEST_HOME", "XDG_DATA_HOME",
                "XDG_CONFIG_HOME", "XDG_CACHE_HOME", "XDG_STATE_HOME", "TEMP", "TMP", "OPENCODE_CONFIG",
                "OPENCODE_CONFIG_DIR", "OPENCODE_DB", "CATHORIZON_PROFILE_ROOT")
        return {name: str(root / name.lower()) for name in keys}

    class Guards(unittest.TestCase):
        def setUp(self):
            self.owner = RuntimeOwner(Path("synthetic-engine.exe").absolute(), Path("synthetic-execution").absolute())

        def test_ast_preserves_all_assertion_expressions_and_protocol_function(self):
            gateway, binding = adapt_gateway(contents, self.owner)
            original = ast.parse(contents["tools/check_gateway.py"])
            run_node = next(item for item in original.body if isinstance(item, ast.FunctionDef) and item.name == "run")
            self.assertEqual(binding["assertion_calls_ast_sha256"], digest("\n".join(assertion_nodes(run_node)).encode()))
            self.assertTrue(binding["assertion_calls_unchanged"])
            self.assertEqual(binding["adapted_statement_lines"], [119, 120, 137, 157, 161])
            self.assertIsNotNone(gateway.run)
            self.assertEqual(gateway._execution_plan_snapshot, contents["analysis/v5-smoke-execution-plan.json"])

        def test_private_adaptation_does_not_patch_global_process_or_thread_functions(self):
            import subprocess
            before = subprocess.Popen, threading.Thread
            _, binding = make_runner(contents, self.owner)
            self.assertTrue(binding["protocol_body_extracted_without_changes"])
            self.assertEqual(before, (subprocess.Popen, threading.Thread))

        def test_changed_historical_input_fails_closed(self):
            with tempfile.TemporaryDirectory(prefix="gateway-070-pin-", dir=scratch_parent) as folder:
                root = Path(folder)
                (root / "tools").mkdir()
                (root / "tools/check_gateway.py").write_bytes(b"# changed")
                with self.assertRaisesRegex(AssertionError, "Historical input hash differs"):
                    source_snapshot(root)

        def test_execute_gate_precedes_any_profile_or_process_action(self):
            with mock.patch.object(lifecycle.qa, "private_output") as output, self.assertRaises(AssertionError):
                run(SimpleNamespace(execute=False))
            output.assert_not_called()

        def test_reference_560_refused_before_manifest_or_output(self):
            with mock.patch.object(lifecycle.qa, "regular") as regular, self.assertRaisesRegex(AssertionError, "Reference executables"):
                run(SimpleNamespace(execute=True, engine_sha256=REFERENCE_560_SHA256, compiled_inputs_sha256="a" * 64))
            regular.assert_not_called()

        def test_mocked_dispatch_checks_manifest_counts_cleanup_and_sanitizes_final_receipt(self):
            with tempfile.TemporaryDirectory(prefix="gateway-070-driver-", dir=scratch_parent) as folder:
                root = Path(folder)
                engine, manifest = root / "synthetic-engine.exe", root / "synthetic-manifest.json"
                engine.write_bytes(b"This is synthetic fixture data; never execute.")
                engine_hash = digest(engine.read_bytes())
                verifier = isolated_module("gateway_070_manifest_test", "tools/verify_release.py", contents)
                row = lambda name: {"path": name, "bytes": 0, "sha256": digest(b"")}
                manifest.write_text(json.dumps({"source_root": "source", "version": VERSION,
                    "engine": {"sha256": engine_hash, "bytes": engine.stat().st_size},
                    "source_inputs": [row(name) for name in sorted(verifier.COMPILED_SOURCE_MINIMUM)],
                    "web_inputs": [row(lifecycle.qa.PREFIX + name) for name in sorted(lifecycle.qa.REQUIRED_ASSETS)]}), encoding="utf-8")
                args = SimpleNamespace(execute=True, engine=engine, engine_sha256=engine_hash,
                    compiled_inputs=manifest, compiled_inputs_sha256=digest(manifest.read_bytes()), output=root / "not-created")
                manifest.write_bytes(manifest.read_bytes() + b" ")
                with self.assertRaisesRegex(AssertionError, "Compiled manifest SHA-256 differs"):
                    run(args)
                self.assertFalse(args.output.exists())
                args.compiled_inputs_sha256 = digest(manifest.read_bytes())

                for label, count, safe in (("complete", BASELINE_COUNT, True),
                                           ("partial", BASELINE_COUNT - 1, True), ("unsafe", BASELINE_COUNT, False)):
                    args.output = root / label

                    def fake_runner(snapshot, owner):
                        self.assertEqual(snapshot, contents)

                        def baseline(_):
                            (owner.execution / "private-config.json").write_text("mock-secret", encoding="utf-8")
                            owner.protocol_checks = [{"contract": "synthetic", "passed": True}] * (PROTOCOL_COUNT - 2)
                            owner.protocol_attempted, owner.cleanup_safe, owner.finished = True, safe, True
                            owner.sensitive.add("mock-secret")
                            return {"success": True, "checks": [{"passed": True}] * count,
                                    "synthetic_error": "mock-secret " + str(owner.execution)}

                        return baseline, {"mock_orchestration_only": True}

                    with self.subTest(label=label), mock.patch(__name__ + ".make_runner", side_effect=fake_runner):
                        result = run(args)
                        self.assertEqual(result["success"], count == BASELINE_COUNT and safe)
                        self.assertEqual(result["private_temp_retained"], not safe)
                        receipt = (args.output / "result.json").read_text(encoding="utf-8")
                        self.assertNotIn("mock-secret", receipt)
                        self.assertNotIn(str(args.output), receipt)
                        self.assertEqual(len(result["protocol_checks"]), PROTOCOL_COUNT)

        def test_launch_refuses_foreign_environment_before_process_creation(self):
            with mock.patch.object(lifecycle.owned, "start_owned_engine") as start, self.assertRaises(AssertionError):
                self.owner.launch_engine([str(self.owner.engine), "serve", "--hostname", "127.0.0.1", "--port", "23456"],
                    cwd=self.owner.execution, env={"HOME": str(Path("outside").absolute())}, stdin=None,
                    stdout=None, stderr=None, creationflags=0)
            start.assert_not_called()

        def test_launch_returns_pid_facade_and_delegates_preassigned_job_helper(self):
            env = fixture_environment(self.owner.execution)
            process, job, ready = mock.Mock(), mock.Mock(), mock.Mock()
            with mock.patch.object(lifecycle.owned, "start_owned_engine", return_value=(process, job, ready)) as start:
                facade = self.owner.launch_engine([str(self.owner.engine), "serve", "--hostname", "127.0.0.1", "--port", "23456"],
                    cwd=self.owner.execution, env=env, stdin=None, stdout=None, stderr=None, creationflags=0)
            self.assertIs(facade, self.owner)
            self.assertIs(self.owner.process, process)
            self.assertIs(self.owner.job, job)
            start.assert_called_once()

        def test_real_frozen_launcher_assigns_before_releasing_engine_creation(self):
            events, job, process = [], mock.Mock(job=101), mock.Mock(_handle=202)
            job.kernel.AssignProcessToJobObject.side_effect = lambda *_: events.append("job-assigned") or True
            process.stdin.write.side_effect = lambda *_: events.append("engine-command-released")
            process.stdin.close.side_effect = lambda: events.append("input-closed")

            def private_import(name, *args, **kwargs):
                return SimpleNamespace(WindowsRun=lambda: job) if name == "smoke_native" else builtins.__import__(name, *args, **kwargs)

            namespace = {"__builtins__": {**vars(builtins), "__import__": private_import},
                "os": SimpleNamespace(name="nt"), "sys": SimpleNamespace(executable="python-mock"), "json": json,
                "subprocess": SimpleNamespace(PIPE=-1, CREATE_NO_WINDOW=0, Popen=lambda *a, **k: events.append("blocked-wrapper-created") or process)}
            launch = frozen_function("tools/check_050_infinite.py", "start_owned_engine", namespace)
            returned = launch(["engine-mock"], Path("unused"), {}, Path("unused"), None, None)
            self.assertEqual(events, ["blocked-wrapper-created", "job-assigned", "engine-command-released", "input-closed"])
            self.assertEqual(returned[:2], (process, job))
            job.kernel.AssignProcessToJobObject.return_value = False
            job.kernel.AssignProcessToJobObject.side_effect = lambda *_: False
            events.clear()
            with self.assertRaises(RuntimeError):
                launch(["engine-mock"], Path("unused"), {}, Path("unused"), None, None)
            self.assertNotIn("engine-command-released", events)
            process.kill.assert_called_once()

        def test_environment_adapter_uses_only_disposable_paths_and_disables_ambient_providers(self):
            with tempfile.TemporaryDirectory(prefix="gateway-070-env-", dir=scratch_parent) as folder:
                root = Path(folder)
                # Recover this run's private helper through its injected loader.
                baseline, _ = make_runner(contents, self.owner)
                helpers = baseline.__globals__["load"]("unused", "check_provider_editor_contracts.py").load_helpers()
                plan = json.loads(contents["analysis/v5-smoke-execution-plan.json"])
                environment = helpers.prepare_environment(root, plan, "mock-password")
                self.assertEqual(environment["HOME"], environment["USERPROFILE"])
                self.assertTrue(all(Path(environment[name]).is_relative_to(root) for name in fixture_environment(root)))
                config = json.loads(Path(environment["OPENCODE_CONFIG"]).read_bytes())
                self.assertEqual(config, json.loads(environment["OPENCODE_CONFIG_CONTENT"]))
                self.assertTrue({"-" + name for name in lifecycle.regression.DISABLED_PLUGINS} <= set(config["plugins"]))

        def test_ready_pid_is_engine_child_not_python_wrapper(self):
            self.owner.process, self.owner.job, self.owner.ready_file = mock.Mock(pid=77), mock.Mock(), mock.Mock()
            control = SimpleNamespace(origin="http://127.0.0.1:23456")
            with mock.patch.object(lifecycle, "wait_owned_ready", return_value={"pid": 123, "version": VERSION}) as ready:
                self.owner.wait_ready(control)
            self.assertEqual(self.owner.pid, 123)
            self.assertIs(ready.call_args.args[1], self.owner.process)
            self.assertIs(ready.call_args.args[2], self.owner.job)

        def test_readiness_refuses_bad_http_version_pid_image_and_job_without_network(self):
            exact = {"pid": 123, "version": VERSION}
            variants = [(500, exact, {123}, str(self.owner.engine)),
                        (200, {**exact, "status": "starting"}, {123}, str(self.owner.engine)),
                        (200, {**exact, "pid": 77}, {123}, str(self.owner.engine)),
                        (200, {**exact, "version": "0.6.0"}, {123}, str(self.owner.engine)),
                        (200, exact, {77}, str(self.owner.engine)), (200, exact, {123}, "foreign.exe")]
            real_ready = lifecycle.wait_owned_ready
            for code, info, members, image in variants:
                with self.subTest(code=code, info=info, members=members, image=image):
                    self.owner.process = mock.Mock(pid=77, poll=lambda: None)
                    self.owner.ready_file = mock.Mock(is_file=lambda: True, read_bytes=lambda: b"123", stat=lambda: SimpleNamespace(st_size=3))
                    self.owner.job = mock.Mock(pids=lambda: members, image=lambda _: image)
                    client = mock.Mock(json_req=lambda *a, **k: (code, {}, info))
                    ticks = iter(number / 100 for number in range(100))

                    def bounded_ready(*values):
                        return real_ready(*values, timeout=0.15, clock=lambda: next(ticks), pause=lambda _: None)

                    with mock.patch.object(lifecycle.infra, "LoopbackClient", return_value=client), \
                         mock.patch.object(lifecycle, "wait_owned_ready", side_effect=bounded_ready), \
                         self.assertRaises((AssertionError, TimeoutError)):
                        self.owner.wait_ready(SimpleNamespace(origin="http://127.0.0.1:23456"))
                    self.assertIsNone(self.owner.pid)

        def test_real_frozen_stop_skips_empty_job_and_terminates_live_descendant_after_root_exit(self):
            stop = frozen_function("tools/check_050_infinite.py", "stop_owned_engine", {"time": time})
            for members in ([], [456]):
                with self.subTest(members=members):
                    job = mock.Mock(job=101)
                    job.pids.side_effect = [set(members), set(), set()]
                    process = mock.Mock(poll=lambda: 0)
                    result = stop(process, job)
                    self.assertTrue(result["exited"] and result["tree_termination_confirmed"])
                    self.assertEqual(job.kernel.TerminateJobObject.call_count, int(bool(members)))
                    job.kernel.CloseHandle.assert_called_once_with(101)
                    self.assertIsNone(job.job)

        def test_failed_fixture_start_closes_server_without_shutdown_wait(self):
            server, thread = mock.Mock(), mock.Mock(ident=None)
            server.lock, server.connections, server.handlers = threading.Lock(), set(), set()
            server.calls, server.rejected_routes = [], 0
            self.owner.server = server
            thread.start.side_effect = RuntimeError("synthetic")
            with self.assertRaises(RuntimeError):
                self.owner.start_fixture(server, thread_factory=lambda **_: thread)
            report = {"checks": []}
            self.owner.finish(report, ExitStack(), None, False, False, set(), Path("unused"))
            server.shutdown.assert_not_called()
            server.server_close.assert_called_once()
            self.assertTrue(self.owner.cleanup_safe)

        def test_live_descendant_with_closed_root_cannot_pass_or_remove_profile(self):
            self.owner.process = mock.Mock()
            report = {"checks": [{"passed": True}] * BASELINE_COUNT}
            self.owner.finish(report, ExitStack(), None, False, True, set(), Path("unused"),
                              stop_engine=lambda *_: {"exited": True, "tree_termination_confirmed": False})
            self.assertFalse(report["success"])
            self.assertFalse(self.owner.cleanup_safe)

        def test_cleanup_failure_still_closes_fixture_and_image_resources(self):
            self.owner.process, self.owner.server = mock.Mock(), mock.Mock()
            resources, fixture_close = mock.Mock(), mock.Mock(side_effect=RuntimeError("synthetic-private"))
            report = {"checks": []}
            self.owner.finish(report, resources, None, False, False, set(), Path("unused"),
                stop_engine=mock.Mock(side_effect=RuntimeError("synthetic-private")), stop_fixture=fixture_close)
            fixture_close.assert_called_once()
            resources.close.assert_called_once()
            self.assertFalse(self.owner.cleanup_safe)
            self.assertNotIn("synthetic-private", json.dumps(report))

        def test_partial_assertion_count_never_passes(self):
            report = {"checks": [{"passed": True}] * (BASELINE_COUNT - 1)}
            self.owner.finish(report, ExitStack(), None, False, True, set(), Path("unused"))
            self.assertFalse(report["success"])

        def test_late_fixture_rejection_cannot_keep_success_after_cleanup(self):
            self.owner.pid, self.owner.process, self.owner.server = 123, mock.Mock(), mock.Mock()
            self.owner.server.lock, self.owner.server.handlers, self.owner.server.calls = threading.Lock(), set(), []
            self.owner.server.rejected_routes = 0
            report = {"checks": [{"passed": True}] * BASELINE_COUNT}

            def close(*_):
                self.owner.server.rejected_routes = 1
                return {"server_closed": True}

            self.owner.finish(report, ExitStack(), None, True, True, set(), Path("unused"),
                stop_engine=lambda *_: {"exited": True, "tree_termination_confirmed": True}, stop_fixture=close)
            self.assertEqual(report["unexpected_fixture_routes"], 1)
            self.assertFalse(report["success"])

        def test_sanitization_removes_keys_and_private_paths_before_json_encoding(self):
            output = Path("synthetic-private-output").absolute()
            safe = sanitize({"token": "synthetic-secret", "path": str(output / "profile")}, {"synthetic-secret"}, output)
            self.assertNotIn("synthetic-secret", json.dumps(safe))
            self.assertNotIn(str(output), json.dumps(safe))

    result = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(Guards))
    return int(not result.wasSuccessful())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--execute", action="store_true")
    parser.add_argument("--engine", type=Path)
    parser.add_argument("--engine-sha256", "--sha256", dest="engine_sha256")
    parser.add_argument("--compiled-inputs", type=Path)
    parser.add_argument("--compiled-inputs-sha256")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    for name in ("execute", "engine", "engine_sha256", "compiled_inputs", "compiled_inputs_sha256", "output"):
        if not getattr(args, name):
            parser.error("--" + name.replace("_", "-") + " is required")
    report = run(args)
    print(json.dumps({"success": report["success"], "baseline_checks": len(report.get("checks", [])),
                      "protocol_checks": len(report["protocol_checks"]), "report": str(args.output / "result.json")}))
    return int(not report["success"])


if __name__ == "__main__":
    raise SystemExit(main())
