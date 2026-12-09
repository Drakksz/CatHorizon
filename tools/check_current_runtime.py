#!/usr/bin/env python3
"""Check the current prompt-enhancer API in a compiled engine and isolated profile.

Only bypassed, fixed prompts are submitted. No remote model or PC action is
requested. Optional --serve keeps the isolated engine available to the in-app
browser until a bounded deadline or a private stop file appears.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import importlib.util
import json
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import tempfile
import time


ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("studio_contracts", ROOT / "tools/check_studio_020.py")
STUDIO = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(STUDIO)


def run(args: argparse.Namespace) -> dict:
    if args.report.exists():
        raise FileExistsError("Runtime report already exists; choose a new evidence path")
    engine = args.engine.resolve()
    digest = STUDIO.sha256_file(engine)
    if digest != args.sha256.lower():
        raise ValueError("Compiled engine SHA-256 differs")
    if digest in {STUDIO.REFERENCE_SHA256, "769867c4d69ac644710922c4905adfae3286a27b3e615cc6aed64056930c0820"}:
        raise ValueError("Reference executables must not be executed")
    temporary = Path(tempfile.mkdtemp(prefix="cathorizon-current-", dir=Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"))
    profile = temporary / "profile"
    profile.mkdir()
    password = secrets.token_urlsafe(32)
    sensitive = {password}
    port = STUDIO.reserve_loopback_port({4199, 8787})
    origin = f"http://127.0.0.1:{port}"
    client = STUDIO.LoopbackClient(origin, password, sensitive)
    sensitive.add(client.auth_header)
    report = {
        "schema_version": 1, "timestamp": datetime.now(timezone.utc).isoformat(),
        "engine_sha256": digest, "isolated_profile": True, "remote_model_calls": 0,
        "real_pc_actions": 0, "checks": [], "success": False,
    }
    process = None
    owned_ready: Path | None = None

    def check(name: str, condition: bool, detail: dict | None = None) -> None:
        entry = {"name": name, "passed": bool(condition)}
        if detail:
            entry["detail"] = detail
        report["checks"].append(entry)
        if not condition:
            raise AssertionError(name)

    def state(patch: dict | None = None) -> dict:
        code, _, value = client.json_req("/_larpcode/prompt-enhancer", method="POST" if patch is not None else "GET", data=patch)
        check("prompt_enhancer_http_200", code == 200 and isinstance(value, dict) and value.get("ok") is True)
        return value

    try:
        environment = STUDIO.build_isolated_env(profile, password)
        with (temporary / "stdout.log").open("wb") as stdout, (temporary / "stderr.log").open("wb") as stderr:
            process = subprocess.Popen([str(engine), "serve", "--hostname", "127.0.0.1", "--port", str(port)], cwd=profile, env=environment,
                                       stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr,
                                       creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
            deadline = time.monotonic() + 90
            info = {}
            while time.monotonic() < deadline:
                if process.poll() is not None:
                    raise RuntimeError(f"Engine exited with code {process.returncode}")
                try:
                    status, _, info = client.json_req("/api/info", timeout=2)
                    if status == 200 and info.get("pid") == process.pid:
                        break
                except OSError:
                    pass
                time.sleep(0.2)
            check("engine_own_pid_and_version", info.get("pid") == process.pid and str(info.get("version", "")).split("+")[0] == args.version)
            status, _, _ = client.json_req("/_larpcode/prompt-enhancer", authenticated=False)
            check("prompt_settings_require_authentication", status == 401)
            initial = state()
            check("all_four_modes_available", {mode.get("id") for mode in initial.get("modes", [])} == {"auto", "architect", "surgical", "ultra"})
            instructions = "Preserve file paths, code, negations and the requested output format."
            for mode in ("auto", "architect", "surgical", "ultra"):
                updated = state({"enabled": True, "mode": mode, "customInstructions": instructions})
                read_back = state()
                check("mode_and_custom_rules_roundtrip_" + mode, updated.get("mode") == mode and read_back.get("mode") == mode and read_back.get("customInstructions") == instructions)
            for label, text, expected in (("raw", "#raw Explain the purpose of a local unit test.", "Explain the purpose of a local unit test."), ("noenhance", "#noenhance Compare two local text files.", "Compare two local text files."), ("trivial", "ping", "ping")):
                status, _, result = client.json_req("/_larpcode/prompt-enhancer/enhance", method="POST", data={"text": text, "force": False})
                check("bypass_preserves_authored_text_" + label, status == 200 and result.get("skipped") is True and result.get("original") == text and result.get("enhanced") == expected,
                      {"engine": result.get("engine"), "skipped": result.get("skipped")})
            status, _, _ = client.json_req("/_larpcode/prompt-enhancer/enhance", method="POST", data={"text": ""})
            check("empty_prompt_rejected", status == 400)
            disabled = state({"enabled": False, "mode": "auto", "customInstructions": ""})
            check("disabled_choice_roundtrip", disabled.get("enabled") is False and state().get("enabled") is False)
            status, _, pair = client.json_req("/api/pair", method="POST")
            check("local_pairing_preserved", status == 200 and isinstance(pair.get("code"), str) and bool(pair["code"]))
            sensitive.add(pair["code"])
            if args.serve:
                ready = args.ready.resolve()
                if ready.exists():
                    raise FileExistsError("Private browser-ready file already exists")
                ready.parent.mkdir(parents=True, exist_ok=True)
                with ready.open("x", encoding="utf-8") as stream:
                    json.dump({"url": origin + "/auth/connect/" + pair["code"], "pid": process.pid,
                               "pairing_link_valid_seconds": 300,
                               "stop_file": str(ready.with_suffix(".stop"))}, stream)
                owned_ready = ready
                print(json.dumps({"ready": str(ready), "origin": origin, "pid": process.pid}), flush=True)
                deadline = time.monotonic() + min(args.serve, 1800)
                while time.monotonic() < deadline and not ready.with_suffix(".stop").exists():
                    if process.poll() is not None:
                        raise RuntimeError("Engine exited during browser checks")
                    time.sleep(0.25)
            report["success"] = True
    except Exception as error:
        report["error"] = STUDIO.redact_text(f"{type(error).__name__}: {error}", sensitive)
        if (temporary / "stderr.log").is_file():
            report["engine_log_tail"] = STUDIO.redact_text("\n".join((temporary / "stderr.log").read_text(encoding="utf-8", errors="replace").splitlines()[-12:]), sensitive)
    finally:
        if owned_ready is not None:
            owned_ready.unlink(missing_ok=True)
            owned_ready.with_suffix(".stop").unlink(missing_ok=True)
        if process is not None:
            report["cleanup"] = STUDIO.stop_owned_process(process)
            if not report["cleanup"].get("exited") or not report["cleanup"].get("tree_termination_confirmed"):
                report["success"] = False
                report.setdefault("error", "Owned process cleanup was not confirmed")
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(STUDIO.redact_text(json.dumps(report, ensure_ascii=False, indent=2), sensitive) + "\n", encoding="utf-8")
        shutil.rmtree(temporary)
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--version", default="0.3.0")
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--serve", type=int, default=0, help="Keep the isolated engine available to the in-app browser for at most this many seconds")
    parser.add_argument("--ready", type=Path)
    args = parser.parse_args()
    if args.serve and args.ready is None:
        parser.error("--serve requires a private --ready file")
    report = run(args)
    print(json.dumps({"success": report["success"], "checks": len(report["checks"]), "error": report.get("error")}))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
