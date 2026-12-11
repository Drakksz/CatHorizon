#!/usr/bin/env python3
"""Run isolated 0.6.0 catalog fixtures without product, sockets or real profiles."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
TESTS = ("cathorizon-public-catalogs.test.ts", "cathorizon-jb-repository.test.ts", "tool-autojb.test.ts")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    if args.report.exists():
        raise FileExistsError("A previous report must not be replaced")
    spec = importlib.util.spec_from_file_location("catalog_fixture_environment", ROOT / "tools/test_current_integration.py")
    helpers = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helpers)
    inputs = [*ROOT.glob("source/packages/core/src/cathorizon-jb-repository*.ts"),
              ROOT / "source/packages/core/src/gambiarra-jb-catalog.ts", ROOT / "source/packages/core/src/gambiarra-jb-store.ts",
              ROOT / "source/packages/server/src/handlers/cathorizon-jb-repository.ts",
              ROOT / "source/packages/server/src/handlers/gambiarra-marketplace.ts", Path(__file__),
              *(ROOT / "source/packages/core/test" / name for name in TESTS)]
    digest = lambda file: hashlib.sha256(file.read_bytes()).hexdigest()
    before = {file.relative_to(ROOT).as_posix(): digest(file) for file in inputs}
    runs = []
    with tempfile.TemporaryDirectory(prefix="cathorizon-060-catalogs-", dir=helpers.TEMP_PARENT) as folder:
        for name in TESTS:
            env = helpers.environment(Path(folder) / name.removesuffix(".test.ts"))
            env.update(OPENCODE_DISABLE_MODELS_FETCH="1", OPENCODE_DISABLE_AUTOUPDATE="1", CATHORIZON_IMPORT_OPENCODE="0",
                       OPENCODE_DISABLE_CLAUDE_CODE="1", CATHORIZON_BROWSER="off")
            version = subprocess.run([str(helpers.BUN), "--version"], env=env, capture_output=True, text=True, check=True, timeout=10)
            if version.stdout.strip() != "1.4.4":
                raise RuntimeError("Bun 1.4.4 is required")
            argv = [str(helpers.BUN), "test", "--no-env-file", "--no-install", "--timeout=15000", "--preload",
                    str(ROOT / "tools/test_current_integration.preload.ts"), "./test/" + name]
            try:
                result = subprocess.run(argv, cwd=ROOT / "source/packages/core", env=env, capture_output=True,
                                        encoding="utf-8", errors="replace", timeout=30)
                code, output = result.returncode, result.stdout + result.stderr
            except subprocess.TimeoutExpired as error:
                def text(value):
                    return value.decode("utf-8", errors="replace") if isinstance(value, bytes) else value or ""
                code, output = 124, text(error.stdout) + text(error.stderr) + "\nFixture exceeded its 30 second bound"
            counts = {label: int(match.group(1)) if (match := re.search(r"(\d+) " + re.escape(label), output)) else 0
                      for label in ("pass", "fail", "skip", "expect() calls")}
            audit = Path(env["CATHORIZON_CURRENT_TEST_ROOT"]) / "guard.json"
            guard = json.loads(audit.read_bytes()) if audit.exists() else {}
            run = {"test": name, "exit_code": code, "counts": counts, "guard_present": audit.exists(),
                   "blocked": guard.get("blocked"), "output_sha256": hashlib.sha256(output.encode()).hexdigest()}
            if code:
                run["failure_tail"] = output[-10000:].replace(str(ROOT), "${PROJECT_ROOT}").replace(folder, "${TEST_ROOT}")
            runs.append(run)
            print(json.dumps(run), flush=True)
    changed = [name for name, value in before.items() if digest(ROOT / name) != value]
    success = not changed and all(row["exit_code"] == 0 and row["counts"]["pass"] > 0 and row["guard_present"] and row["blocked"] == [] for row in runs)
    report = {"version": "0.6.0", "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "success": success,
              "runs": runs, "inputs_sha256": before, "changed_inputs": changed, "profile_isolated": True,
              "remote_inference_executed": False, "product_executed": False,
              "limits": ["Neutral synthetic fixtures; fetch is replaced and sockets/processes are intercepted in JavaScript.",
                         "Interception is not an operating-system sandbox; no compiled product or external provider availability is proven.",
                         "No external prompt bodies, credentials or personal profile are fixtures."]}
    args.report.parent.mkdir(parents=True, exist_ok=True)
    with args.report.open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    print(json.dumps({"success": success, "report": str(args.report), "sha256": digest(args.report)}))
    return int(not success)


if __name__ == "__main__":
    raise SystemExit(main())
