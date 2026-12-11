#!/usr/bin/env python3
"""Verify one real keyless OVH response from an exact 0.6.0 engine, without fallback.

Uses the preserved transport, identity and owned-process helpers. Its own entry
point requires 0.6.0 compiled-input hashes and a deliberate remote-inference flag.
WARP is read only; no IP rotation, personal configuration or credential is used.
"""
from __future__ import annotations

import argparse
from contextlib import ExitStack
from datetime import datetime, timezone
import hashlib
import http.cookiejar
import json
from pathlib import Path
import secrets
import time

import check_050_infinite as upstream
import check_050_installed_ui as qa


def valid_assistant(text, assistant, count, provider, model):
    return (bool(text.strip()) and isinstance(assistant, dict) and not assistant.get("error") and count == 1
            and upstream.model_identity(assistant.get("model")) == (provider, model)
            and not any(part.get("type") == "tool" for part in assistant.get("content", []) if isinstance(part, dict)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute", action="store_true", required=True)
    parser.add_argument("--allow-remote-inference", action="store_true", required=True)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--engine-sha256", required=True)
    parser.add_argument("--compiled-inputs", type=Path, required=True)
    parser.add_argument("--compiled-inputs-sha256", required=True)
    parser.add_argument("--warp-cli", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--model", choices=tuple(upstream.KEYLESS_MODELS), default="ovhcloud/gpt-oss-20b")
    args = parser.parse_args()
    engine, manifest = qa.regular(args.engine), qa.regular(args.compiled_inputs)
    qa.require(qa.digest(engine) == args.engine_sha256, "Engine identity differs")
    manifest_bytes = manifest.read_bytes()
    qa.require(hashlib.sha256(manifest_bytes).hexdigest() == args.compiled_inputs_sha256, "Compiled manifest identity differs")
    qa.expected_assets(json.loads(manifest_bytes), args.engine_sha256, engine.stat().st_size, "0.6.0")
    output = qa.private_output(args.output)
    output.mkdir(parents=True, exist_ok=False)
    args.require_warp_status = args.require_masque = True
    args.require_warp_proxy = "127.0.0.1:40000"
    provider, model = upstream.parse_model(args.model)
    report = {"version": "0.6.0", "status": "failed", "checks": [],
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "model": args.model,
              "engine_sha256": args.engine_sha256, "compiled_inputs_sha256": args.compiled_inputs_sha256,
              "isolated_profile": True, "personal_credentials_used": False, "rotation_requested": False,
              "real_upstream_response_verified": False, "response_body_retained": False}
    process = job = relay = None

    def check(name, value):
        report["checks"].append({"name": name, "passed": bool(value)})
        qa.require(value, name)

    try:
        report["preflight"] = upstream.warp_preflight(args)
        trace = upstream.trace_observation(upstream.WARP_PROXY)
        check("healthy_warp_transport", trace.get("verified_warp_exit") is True)
        relay = upstream.ProductRelay("inference", None, upstream.WARP_PROXY, model)
        relay.start()
        config = upstream.config_for_model(args.model, relay.origin + "/v1", "inference")
        environment = upstream.isolated_env(output / "profile", config, secrets.token_urlsafe(32), False)
        environment["LARPCODE_WARP_CLI"] = str(args.warp_cli)
        workspace = output / "profile/workspace"
        workspace.mkdir()
        origin = f"http://127.0.0.1:{upstream.reserve_port()}"
        api = upstream.LocalAPI(origin, environment["OPENCODE_SERVER_PASSWORD"], http.cookiejar.CookieJar())
        from smoke_engine import lock_image
        with ExitStack() as stack:
            stack.enter_context(lock_image(engine))
            qa.require(qa.digest(engine) == args.engine_sha256, "Locked engine identity differs")
            stdout = stack.enter_context((output / "stdout.private.log").open("xb"))
            stderr = stack.enter_context((output / "stderr.private.log").open("xb"))
            process, job, ready = upstream.start_owned_engine([str(engine), "serve", "--hostname", "127.0.0.1", "--port", origin.rsplit(":", 1)[1]],
                                                            workspace, environment, output, stdout, stderr)
            deadline = time.monotonic() + 45
            info = {}
            while time.monotonic() < deadline:
                qa.require(process.poll() is None, "Owned engine exited before readiness")
                try:
                    code, _, candidate = api.request("/api/info", timeout=1)
                    if ready.is_file() and code == 200 and candidate.get("pid") == int(ready.read_text()):
                        info = candidate
                        break
                except (OSError, ValueError):
                    pass
                time.sleep(0.1)
            pid = info.get("pid")
            check("owned_engine_pid_and_version", str(info.get("version", "")).split("+")[0] == "0.6.0"
                  and pid in job.pids() and job.image(pid) == str(engine))
            upstream.wait_for_catalog_model(api, process, workspace, provider, model)
            check("exact_selected_catalog_model", True)
            code, _, created = api.request("/api/session", "POST", {"title": "CatHorizon 0.6.0 bounded inference",
                "agent": "build", "location": {"directory": str(workspace)},
                "model": upstream.input_model_ref(provider, model),
                "permissions": [{"action": "*", "resource": "*", "effect": "deny"}]})
            qa.require(code == 200 and isinstance(created.get("data"), dict), "Session creation failed")
            session = created["data"]
            check("session_model_is_exact", upstream.model_identity(session.get("model")) == (provider, model))
            started = time.monotonic()
            code, _, _ = api.request(f"/api/session/{session['id']}/prompt", "POST", {"text": upstream.BENIGN_PROMPT})
            check("prompt_admitted", code == 200)
            text, assistant, count = upstream.wait_for_session_turn(api, process, session["id"], 150)
            report["elapsed_seconds"] = round(time.monotonic() - started, 3)
            check("nonempty_completed_response_with_exact_final_identity", valid_assistant(text, assistant, count, provider, model))
            report["provider_identity"] = upstream.verify_relay_identity(relay.snapshot(), text, model)
            report["response_bytes"] = len(text.encode())
            report["response_sha256"] = hashlib.sha256(text.encode()).hexdigest()
            check("upstream_text_and_model_equal_session", True)
            report["real_upstream_response_verified"] = True
            report["status"] = "passed_real_inference"
    except Exception as error:
        report["error"] = upstream.redacted_error(error)
    finally:
        if process is not None:
            try:
                report["cleanup"] = upstream.stop_owned_engine(process, job)
                if not report["cleanup"].get("tree_termination_confirmed") or not report["cleanup"].get("exited"):
                    report["status"] = "failed"
            except Exception as error:
                report["cleanup_error_class"] = type(error).__name__
                report["status"] = "failed"
        if relay is not None:
            try:
                if relay.thread is not None and relay.thread.is_alive():
                    relay.shutdown()
                elif relay.server is not None:
                    # Thread.start may fail before serve_forever ever runs.
                    relay.server.server_close()
                report["relay"] = relay.snapshot()
            except Exception as error:
                report["relay_cleanup_error_class"] = type(error).__name__
                report["status"] = "failed"
        report["limits"] = ["One explicit keyless model and one prompt; no fallback or automatic retry.",
                            "This does not guarantee remote quotas, availability or universal compatibility.",
                            "Private profile and tool permissions were not used; no WARP rotation was requested."]
        (output / "result.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"status": report["status"], "checks": len(report["checks"]), "report": str(output / "result.json"), "error": report.get("error")}))
    return int(report["status"] != "passed_real_inference")


if __name__ == "__main__":
    raise SystemExit(main())
