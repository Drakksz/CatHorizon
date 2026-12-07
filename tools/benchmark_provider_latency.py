#!/usr/bin/env python3
"""Measure one CLI run per provider using disposable application roots.

Original: python -B tools/benchmark_provider_latency.py --client original --config PATH
CatHorizon: add --client cathorizon --engine PATH --sha256 APPROVED_SHA256.
Clients run separately; each invocation submits the three fixed models once.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from contextlib import ExitStack
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import queue
import re
import secrets
import subprocess
import tempfile
import threading
import time

ROOT = Path(__file__).absolute().parents[1]
PROMPT = "Responda apenas OK."
MODELS = ("xingchi/gpt-6.1-sol", "freegg/gpt-6.1-sol", "agentrouter-gemini/gemini-4-carbon")
KEY_NAMES = ("XINGCHI_API_KEY", "FREEGG_API_KEY", "AGENTROUTER_API_KEY", "CODEX_GATEWAY_API_KEY")
NEGATIVE_GUARDS = ("-opencode.config.mcp", "-opencode.config.skill", "-opencode.config.command")


def load_helpers():
    spec = importlib.util.spec_from_file_location("provider_latency_helpers", ROOT / "tools/smoke_engine.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def identity(file):
    value = file.stat()
    return value.st_dev, value.st_ino, value.st_size, value.st_mtime_ns


def private_label(directory):
    return "%LOCALAPPDATA%/Temp/opencode/" + directory.name


def path_label(file):
    for base, label in ((ROOT, "${PROJECT_ROOT}"), (Path(os.environ["APPDATA"]), "%APPDATA%")):
        try:
            return label + "/" + file.relative_to(base).as_posix()
        except ValueError:
            pass
    return "${ENGINE_PATH}/" + file.name


def error_summary(value):
    """Keep classifications and status codes, never provider messages or headers."""
    text = json.dumps(value, ensure_ascii=True) if not isinstance(value, str) else value
    lower = text.lower()
    status = None
    match = re.search(r'(?i)(?:status(?:code)?["\s:=]+|http[/\d.]*\s+)([45]\d\d)\b', text)
    if match:
        status = int(match[1])
    category = next((label for label, terms in (
        ("timeout", ("timed out", "timeout", "etimedout")),
        ("authentication", ("unauthorized", "authentication", "invalid api key", "401")),
        ("rate_limit", ("rate limit", "rate_limit", "429")),
        ("content_blocked", ("content-blocked", "content_blocked")),
        ("model_not_found", ("model not found", "modelnotfound", "unknown model")),
        ("connection", ("econnrefused", "econnreset", "connection refused")),
    ) if any(term in lower for term in terms)), "unclassified")
    return {"category": category, "http_status": status}


def environment_for(directory, plan, source, helpers, inherited_keys):
    directory.mkdir()
    environment = helpers.prepare_environment(directory, plan, secrets.token_urlsafe(24))
    # HOME is not among prepare_environment's Windows/XDG roots.
    isolated_home = directory / "home"
    isolated_home.mkdir()
    environment.update(HOME=str(isolated_home), TMPDIR=environment["TEMP"],
        OPENCODE_CONFIG=str(source), CATHORIZON_WARP_AUTOSTART="0", CATHORIZON_LOCAL_PROXY_AUTOSTART="0")
    environment.update(inherited_keys)
    workspace = directory / "workspace"
    workspace.mkdir()
    return environment, workspace


def check_cli(engine, directory, environment, workspace):
    results = {}
    for phase, arguments in (("version", ["--version"]), ("run_help", ["run", "--help"])):
        result = subprocess.run([str(engine), *arguments], cwd=workspace, env=environment,
            stdin=subprocess.DEVNULL, capture_output=True, timeout=30,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
        text = (result.stdout + result.stderr).decode("utf-8", "replace")
        if result.returncode:
            raise ValueError("CLI preflight failed: " + phase)
        if phase == "version":
            match = re.search(r"\b(?:(?:opencode|cathorizon)\s+)?v?(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)\b", text, re.IGNORECASE)
            if not match:
                raise ValueError("CLI did not expose a version")
            results["reported_version"] = match[1]
        else:
            required = ("--standalone", "--format", "--model", "--title", "--archived")
            if not all(flag in text for flag in required):
                raise ValueError("CLI is missing required isolated JSON run flags")
            results["required_flags_confirmed"] = list(required)
    (directory / "preflight.private.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    return results


def measure(engine, model, directory, plan, source, helpers, inherited_keys, timeout):
    environment, workspace = environment_for(directory, plan, source, helpers, inherited_keys)
    command = [str(engine), "run", "--standalone", "--format", "json", "--archived",
        "--title", "Provider latency baseline", "--model", model, PROMPT]
    received = queue.Queue()
    process = None
    threads = []
    start = time.perf_counter()
    result = {"model": model, "passed": False, "request_submissions": 1,
        "first_event_seconds": None, "first_step_event_seconds": None,
        "first_text_event_seconds": None, "first_step_finish_event_seconds": None,
        "total_seconds": None, "provider_first_token_seconds": None,
        "text_events": 0, "text_events_with_end_time": 0, "delta_events": 0,
        "response_nonempty": False, "response_exact_ok": False,
        "event_types": [], "errors": [], "timed_out": False}

    def consume(stream, name):
        try:
            while line := stream.readline():
                received.put((name, time.perf_counter() - start, line))
        finally:
            stream.close()
            received.put((name, time.perf_counter() - start, None))

    text_parts = []
    closed = set()
    stop_reason = None
    try:
        process = subprocess.Popen(command, cwd=workspace, env=environment, stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=0,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
        for name, stream in (("stdout", process.stdout), ("stderr", process.stderr)):
            reader = threading.Thread(target=consume, args=(stream, name), daemon=True)
            reader.start()
            threads.append(reader)
        deadline = start + timeout
        with (directory / "events.private.jsonl").open("x", encoding="utf-8") as diagnostics:
            while len(closed) < 2:
                remaining = deadline - time.perf_counter()
                if remaining <= 0:
                    result["timed_out"] = True
                    stop_reason = "benchmark_wall_clock_timeout"
                    break
                try:
                    stream, elapsed, raw = received.get(timeout=min(remaining, 1))
                except queue.Empty:
                    continue
                if raw is None:
                    closed.add(stream)
                    continue
                record = {"stream": stream, "received_seconds": round(elapsed, 6), "bytes": len(raw)}
                if stream == "stdout":
                    try:
                        event = json.loads(raw)
                    except (ValueError, UnicodeDecodeError):
                        event = {}
                    if not isinstance(event, dict):
                        event = {}
                    kind = event.get("type")
                    if isinstance(kind, str):
                        record["event_type"] = kind
                        result["event_types"].append(kind)
                        if result["first_event_seconds"] is None:
                            result["first_event_seconds"] = round(elapsed, 6)
                        if kind == "step_start" and result["first_step_event_seconds"] is None:
                            result["first_step_event_seconds"] = round(elapsed, 6)
                        if kind == "step_finish" and result["first_step_finish_event_seconds"] is None:
                            result["first_step_finish_event_seconds"] = round(elapsed, 6)
                        part = event.get("part") if isinstance(event.get("part"), dict) else {}
                        content = part.get("text")
                        if kind in {"text", "text_delta"} and isinstance(content, str) and content:
                            text_parts.append(content)
                            result["text_events"] += 1
                            record["text_characters"] = len(content)
                            timing = part.get("time") if isinstance(part.get("time"), dict) else {}
                            if timing.get("end") is not None:
                                result["text_events_with_end_time"] += 1
                            if kind == "text_delta":
                                result["delta_events"] += 1
                            if result["first_text_event_seconds"] is None:
                                result["first_text_event_seconds"] = round(elapsed, 6)
                        if kind in {"error", "retry", "fallback", "tool_use"}:
                            summary = error_summary(event.get("error", {}))
                            result["errors"].append({"event_type": kind, **summary})
                            record["error"] = summary
                            stop_reason = "stopped_on_" + kind
                else:
                    # Raw stderr can contain original configuration or authentication details.
                    # Persist only a hash and a bounded classification, even in private logs.
                    record["sha256"] = hashlib.sha256(raw).hexdigest()
                    summary = error_summary(raw.decode("utf-8", "replace"))
                    if summary["category"] != "unclassified" or summary["http_status"] is not None:
                        record["diagnostic"] = summary
                diagnostics.write(json.dumps(record, ensure_ascii=True) + "\n")
                diagnostics.flush()
                if stop_reason:
                    break
        if stop_reason:
            result["stop_reason"] = stop_reason
            result["cleanup"] = helpers.stop_owned_process(process)
        else:
            process.wait(timeout=max(0.01, deadline - time.perf_counter()))
        result["exit_code"] = process.returncode
        result["total_seconds"] = round(time.perf_counter() - start, 6)
        response = "".join(text_parts).strip()
        result["response_nonempty"] = bool(response)
        result["response_exact_ok"] = response == "OK"
        result["passed"] = process.returncode == 0 and bool(response) and not result["errors"] and not result["timed_out"]
    except subprocess.TimeoutExpired:
        result["timed_out"] = True
        result["stop_reason"] = "benchmark_wall_clock_timeout"
    except Exception as error:
        result["errors"].append({"category": "runner_failure", "type": type(error).__name__})
    finally:
        if process is not None:
            if process.poll() is None:
                result["cleanup"] = helpers.stop_owned_process(process)
            result.setdefault("exit_code", process.returncode)
        for reader in threads:
            reader.join(timeout=3)
        if result["total_seconds"] is None:
            result["total_seconds"] = round(time.perf_counter() - start, 6)
    return result


def save_report(file, report):
    temporary = file.with_name(file.name + "." + str(os.getpid()) + ".tmp")
    try:
        with temporary.open("x", encoding="utf-8") as stream:
            json.dump(report, stream, ensure_ascii=True, indent=2)
            stream.write("\n")
        os.replace(temporary, file)
    finally:
        temporary.unlink(missing_ok=True)


def parser():
    result = argparse.ArgumentParser(description=__doc__)
    result.add_argument("--client", choices=("original", "cathorizon"), required=True)
    result.add_argument("--engine", type=Path)
    result.add_argument("--sha256", help="Required approved engine SHA-256 for CatHorizon")
    result.add_argument("--expected-version", default=(ROOT / "source/VERSION").read_text(encoding="utf-8").strip(),
                        help="Approved CatHorizon product version; defaults to source/VERSION")
    result.add_argument("--config", type=Path, required=True, help="Existing original JSONC, opened read-only")
    result.add_argument("--plan", type=Path, default=ROOT / "analysis/v5-smoke-execution-plan.json")
    result.add_argument("--report", type=Path, default=ROOT / "analysis/provider-latency-baseline.json")
    result.add_argument("--timeout", type=float, default=180, help="CLI wall-clock cutoff; does not override model transport settings")
    return result


def run(args):
    if args.client == "cathorizon" and (not args.engine or not args.sha256):
        raise ValueError("CatHorizon requires the new engine path and approved SHA-256")
    if not 1 <= args.timeout <= 600:
        raise ValueError("Wall-clock timeout must be between 1 and 600 seconds")
    engine = (args.engine or Path(os.environ["APPDATA"]) / "ai.opencode.desktop/cli/2.4.5-x64/opencode-cli.exe").absolute()
    source = args.config.absolute()
    helpers = load_helpers()
    original_hash = helpers.fingerprint(source)
    inherited_keys = {name: os.environ[name] for name in KEY_NAMES if name in os.environ}
    parent_keys = {name: os.environ.get(name) for name in KEY_NAMES}
    plan = json.loads(args.plan.read_text(encoding="utf-8-sig"))
    configuration = plan["configuration"]
    if set(configuration) != {"plugins"} or any(not isinstance(value, str) or not value.startswith("-") for value in configuration["plugins"]):
        raise ValueError("Benchmark configuration must contain only negative plugin guards")
    configuration["plugins"] = list(dict.fromkeys([*configuration["plugins"], *NEGATIVE_GUARDS]))
    report_file = args.report.absolute()
    if report_file.exists():
        report = json.loads(report_file.read_text(encoding="utf-8"))
        if report.get("benchmark") != "provider-cli-latency" or report.get("prompt") != PROMPT:
            raise ValueError("Existing report is not owned by this benchmark")
        if args.client in report["clients"]:
            raise ValueError("This client was already submitted; refusing duplicate provider requests")
        if report["original_configuration_sha256"] != original_hash:
            raise ValueError("Original configuration changed between clients; preserve the baseline")
    else:
        report = {"schema_version": 1, "benchmark": "provider-cli-latency", "prompt": PROMPT,
            "models": list(MODELS), "samples_per_client_and_model": 1, "warmup_requests": 0,
            "maximum_cli_model_submissions": 6, "original_configuration_sha256": original_hash,
            "clients": {}, "pending_clients": {"cathorizon": "awaiting_new_approved_engine_hash"},
            "metrics": {"origin": "Parent monotonic clock immediately before CLI process creation; includes private server startup.",
                "first_step_event_seconds": "Arrival of the first JSON step_start event.",
                "first_text_event_seconds": "Arrival of the first nonempty CLI JSON text event, possibly a completed buffered text part.",
                "total_seconds": "Time until the owned CLI exits, or until its benchmark timeout is handled.",
                "provider_first_token_seconds": "Not measured: CLI events do not prove arrival time of the provider's first token."},
            "limits": ["One sample per model cannot characterize jitter, cache effects or latency percentiles.",
                "Each client runs alone, with three concurrent provider sessions; the clients are never benchmarked in parallel.",
                "A fresh profile/private server adds startup and cache costs. This is not the warm shared service used by the interactive client.",
                "No effort, protocol, headers, headerTimeout or provider/model option is overridden. Original JSONC remains the explicit read-only configuration source.",
                "Retry, fallback and tool events stop the owned CLI; no benchmark resubmission or warmup is performed. Transport-internal attempts are not independently traced.",
                "Raw stdout/stderr and response bodies are not written to the public report. Private diagnostics also retain only event metadata or stderr hashes/classifications."]}
    directory = Path(tempfile.mkdtemp(prefix="provider-latency-" + args.client + "-", dir=Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"))
    with ExitStack() as resources:
        resources.enter_context(helpers.lock_image(engine))
        engine_identity = identity(engine)
        digest = helpers.fingerprint(engine)
        if args.sha256 and digest != args.sha256.lower():
            raise ValueError("Engine does not match the approved SHA-256")
        environment, workspace = environment_for(directory / "preflight", plan, source, helpers, inherited_keys)
        preflight = check_cli(engine, directory / "preflight", environment, workspace)
        if args.client == "original" and preflight["reported_version"] != "2.4.5":
            raise ValueError("Original client must be version 2.4.5")
        if args.client == "cathorizon" and preflight["reported_version"] != args.expected_version:
            raise ValueError("Approved CatHorizon client must be version " + args.expected_version)
        client = {"status": "running", "engine": path_label(engine), "engine_sha256": digest,
            "benchmark_helper_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "engine_size": engine_identity[2], **preflight,
            "started_at_utc": datetime.now(timezone.utc).isoformat(),
            "profile_isolated": True, "standalone": True, "pool_workers": 3,
            "private_directory": private_label(directory), "forwarded_environment_key_names": list(inherited_keys),
            "negative_plugin_guards": configuration["plugins"], "provider_options_overridden": False,
            "wall_clock_timeout_seconds": args.timeout, "results": []}
        report["clients"][args.client] = client
        report["pending_clients"].pop(args.client, None)
        save_report(report_file, report)
        with ThreadPoolExecutor(max_workers=3) as pool:
            tasks = {pool.submit(measure, engine, model, directory / str(index), plan, source,
                helpers, inherited_keys, args.timeout): model for index, model in enumerate(MODELS)}
            for task in as_completed(tasks):
                result = task.result()
                client["results"].append(result)
                print(json.dumps({"client": args.client, **result}), flush=True)
                save_report(report_file, report)
        client["results"].sort(key=lambda item: MODELS.index(item["model"]))
        client["original_configuration_preserved"] = helpers.fingerprint(source) == original_hash
        client["parent_environment_keys_preserved"] = parent_keys == {name: os.environ.get(name) for name in KEY_NAMES}
        client["engine_identity_unchanged"] = identity(engine) == engine_identity
        client["success"] = all(row["passed"] for row in client["results"]) and client["original_configuration_preserved"] and client["parent_environment_keys_preserved"] and client["engine_identity_unchanged"]
        client["status"] = "completed" if client["success"] else "completed_with_failures"
        report["comparison_complete"] = all(name in report["clients"] and report["clients"][name].get("status") in {"completed", "completed_with_failures"} for name in ("original", "cathorizon"))
        report["cli_model_submissions"] = sum(row["request_submissions"] for value in report["clients"].values() for row in value["results"])
        save_report(report_file, report)
    print(json.dumps({"client": args.client, "success": client["success"],
        "cli_model_submissions": report["cli_model_submissions"], "comparison_complete": report["comparison_complete"],
        "pending_clients": report["pending_clients"], "original_configuration_preserved": client["original_configuration_preserved"],
        "parent_environment_keys_preserved": client["parent_environment_keys_preserved"]}), flush=True)
    return 0 if client["success"] else 1


if __name__ == "__main__":
    arguments = parser().parse_args()
    try:
        raise SystemExit(run(arguments))
    except (OSError, ValueError, subprocess.TimeoutExpired) as error:
        print(json.dumps({"status": "benchmark_not_completed", "error_type": type(error).__name__}), flush=True)
        raise SystemExit(1)
