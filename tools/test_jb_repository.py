#!/usr/bin/env python3
"""Run repository-import contracts with neutral fixtures and disposable XDG roots.

No engine, product build, installation, real credentials or remote inference.
The existing offline preload blocks sockets, process starts and outside writes.
"""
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


def digest(file: Path):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--regressions", action="store_true")
    args = parser.parse_args()
    if args.report.exists():
        raise FileExistsError("Choose a new report path; earlier evidence is preserved")
    spec = importlib.util.spec_from_file_location("jb_repository_environment", ROOT / "tools/test_current_integration.py")
    helpers = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(helpers)
    tests = ["tool-autojb.test.ts", "v5-local-features.test.ts"] if args.regressions else ["cathorizon-jb-repository.test.ts"]
    inputs = ["source/packages/core/src/cathorizon-jb-repository-catalog.ts", "source/packages/core/src/cathorizon-jb-repository.ts",
              "source/packages/core/src/gambiarra-jb-store.ts", "source/packages/core/src/larpcode-abliterated.ts",
              "source/packages/core/src/plugin/larpcode-jb-enforce.ts",
              "source/packages/core/src/tool/plugin/autojb.ts", "source/packages/server/src/handlers/cathorizon-jb-repository.ts",
              "source/packages/server/src/handlers/gambiarra-marketplace.ts", "tools/test_jb_repository.py",
              "tools/test_current_integration.py", "tools/test_current_integration.preload.ts"]
    inputs += ["source/packages/core/test/" + name for name in tests]
    before = {name: digest(ROOT / name) for name in inputs}
    runs = []
    with tempfile.TemporaryDirectory(prefix="cathorizon-jb-repository-", dir=helpers.TEMP_PARENT) as temporary:
        base = Path(temporary)
        for name in tests:
            folder = base / name.removesuffix(".test.ts")
            env = helpers.environment(folder)
            env.update(OPENCODE_DISABLE_MODELS_FETCH="1", OPENCODE_DISABLE_AUTOUPDATE="1", OPENCODE_CONFIG_PROJECT_DISABLE="1",
                       OPENCODE_DISABLE_CLAUDE_CODE="1", CATHORIZON_IMPORT_OPENCODE="0", CATHORIZON_BROWSER="off")
            version = subprocess.run([str(helpers.BUN), "--version"], env=env, capture_output=True, text=True, timeout=10, check=True)
            if version.stdout.strip() != "1.4.4":
                raise RuntimeError("Bun 1.4.4 is required")
            argv = [str(helpers.BUN), "test", "--no-env-file", "--no-install", "--timeout=15000", "--preload",
                    str(ROOT / "tools/test_current_integration.preload.ts"), "./test/" + name]
            try:
                completed = subprocess.run(argv, cwd=ROOT / "source/packages/core", env=env, capture_output=True,
                                           encoding="utf-8", errors="replace", timeout=60)
                code = completed.returncode
                output = completed.stdout + completed.stderr
            except subprocess.TimeoutExpired:
                code, output = 124, "Fixture suite exceeded its 60 second bound"
            guard_path = folder / "guard.json"
            guard = json.loads(guard_path.read_bytes()) if guard_path.is_file() else None
            clean = output.replace(str(ROOT), "${PROJECT_ROOT}").replace(str(base), "${TEST_ROOT}")
            counts = {label: int(match.group(1)) if (match := re.search(r"(\d+) " + label + r"\b", output)) else 0
                      for label in ("pass", "fail", "skip")}
            runs.append({"test": "source/packages/core/test/" + name, "exit_code": code, "counts": counts,
                         "guard_present": guard is not None, "blocked": guard.get("blocked") if guard else None,
                         "output_sha256": hashlib.sha256(output.encode()).hexdigest(),
                         "failure_tail": clean[-10000:] if code else None})
            print(json.dumps({"test": name, "exit_code": code, "counts": counts,
                              "failure_tail": clean[-8000:] if code else None}), flush=True)
    changed = [name for name, value in before.items() if digest(ROOT / name) != value]
    passed = not changed and all(row["exit_code"] == 0 and row["counts"]["pass"] > 0
                                 and row["counts"]["fail"] == 0 and row["guard_present"] and row["blocked"] == [] for row in runs)
    report = {"schema_version": 1, "target_version": "0.4.0", "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
              "success": passed, "scope": "Neutral local fixtures; production importer/store/tool/HTTP and AI request serialization; no socket or engine",
              "bun": "1.4.4", "runs": runs, "inputs_sha256": before, "changed_inputs": changed,
              "profile_isolated": True, "real_credentials_used": False, "remote_inference_executed": False,
              "limits": ["Module-level fixture metadata replaces the pinned hashes in the test process only.",
                         "Production catalog hashes are audited separately; no upstream prompt bodies are fixtures or bundled.",
                         "Offline preload is JavaScript interception, not an operating-system network sandbox.",
                         "No compiled product, UI rendering, installation, publication or effectiveness claim."]}
    args.report.parent.mkdir(parents=True, exist_ok=True)
    with args.report.open("x", encoding="utf-8") as target:
        json.dump(report, target, ensure_ascii=False, indent=2)
        target.write("\n")
    print(json.dumps({"success": passed, "report": str(args.report), "sha256": digest(args.report)}))
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
