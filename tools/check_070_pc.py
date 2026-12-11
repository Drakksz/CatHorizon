#!/usr/bin/env python3
"""Run focused PC contracts and a private WPF fixture in a Windows Job."""
import argparse
from contextlib import ExitStack
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

import check_050_infinite as owned
import test_current_integration as isolation


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--execute", action="store_true", required=True)
    parser.add_argument("--runtime-only", action="store_true")
    args = parser.parse_args()
    project = Path(__file__).resolve().parents[1]
    temporary = Path(tempfile.mkdtemp(prefix="cathorizon-070-pc-", dir=Path.home() / "AppData/Local/Temp/opencode"))
    report = {"schema_version": 1, "version": "0.7.0", "responsible": "coordinator",
              "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "success": False,
              "personal_profile_used": False, "remote_model_called": False, "runs": []}
    paths = ["source/packages/core/src/pc/windows.ts", "source/packages/core/src/pc/windows-script.ts",
             "source/packages/core/src/tool/plugin/pc.ts", "source/packages/core/test/pc-update.test.ts",
             "tools/check_070_pc.ts", "tools/check_070_pc.py"]
    report["inputs"] = [{"path": name, "sha256": hashlib.sha256((project / name).read_bytes()).hexdigest(),
                         "bytes": (project / name).stat().st_size} for name in paths]
    process = job = None
    try:
        if not args.runtime_only:
            env = isolation.environment(temporary / "unit")
            command = [str(isolation.BUN), "test", "--no-env-file", "--no-install", "--timeout=15000", "--preload",
                       str(project / "tools/test_current_integration.preload.ts"), "./test/pc-tool.test.ts", "./test/pc-update.test.ts"]
            result = subprocess.run(command, cwd=project / "source/packages/core", env=env, capture_output=True, timeout=60)
            (temporary / "unit.log").write_bytes(result.stdout + result.stderr)
            report["runs"].append({"name": "canonical_pc_authorization_and_new_schemas", "exit_code": result.returncode})
            if result.returncode:
                raise AssertionError("Focused PC unit contracts failed; private log retained")
        env = isolation.environment(temporary / "runtime")
        env["CATHORIZON_070_PC_OWNED_JOB"] = "1"
        with ExitStack() as stack:
            stdout = stack.enter_context((temporary / "runtime.log").open("xb"))
            stderr = stack.enter_context((temporary / "runtime-errors.log").open("xb"))
            command = [str(isolation.BUN), "run", "--no-env-file", "--no-install", str(project / "tools/check_070_pc.ts")]
            process, job, ready = owned.start_owned_engine(command, project, env, temporary, stdout, stderr)
            process.wait(timeout=100)
            report["runs"].append({"name": "new_pc_operations_private_wpf", "exit_code": process.returncode})
            report["runtime"] = json.loads((temporary / "runtime/pc-result.json").read_bytes())
            if process.returncode or not report["runtime"].get("success"):
                raise AssertionError("Private PC runtime failed")
        report["success"] = True
    except Exception as error:
        report["error"] = type(error).__name__ + ": " + str(error)[:400]
    finally:
        if process is not None:
            try:
                report["cleanup"] = owned.stop_owned_engine(process, job)
                if not report["cleanup"].get("exited") or not report["cleanup"].get("tree_termination_confirmed"):
                    report["success"] = False
            except Exception as error:
                report.update(success=False, cleanup_error=type(error).__name__)
        report["limits"] = ["Source-runtime WPF fixture; not a compiled-engine or universal UI Automation proof.",
                            "No user app, clipboard, desktop-wide input or foreground activation exercised.",
                            "Scroll proves bounded dispatch; handling depends on the target application's control."]
        (temporary / "result.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"success": report["success"], "report": str(temporary / "result.json"), "error": report.get("error"),
                      "runtime_error": report.get("runtime", {}).get("error")}))
    return int(not report["success"])


if __name__ == "__main__":
    raise SystemExit(main())
