#!/usr/bin/env python3
"""Re-run the isolated frontend suite and bind its receipt to 0.6.0 sources."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
from pathlib import Path
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "source/packages/v5-web/assets"
SUBJECTS = [
    SOURCE / "_assets" / name for name in (
        "cathorizon-usage.js", "cathorizon-usage.css", "logo-_3Tz97HL.js", "cathorizon-studio.js",
        "cathorizon-studio.css", "cathorizon-onboarding.js", "cathorizon-onboarding.css",
        "index-DwT3m3xH.js", "shell-LvijhyD3.js", "index-DQ8o4doe.js", "shell-CmccDd-N.js",
        "br-CjnH2Nes.js", "br-DHLElVy-.js", "language-BrHO2Rsk.js", "language-B_v-O6-g.js",
    )
]


def fingerprint(paths):
    return {path.relative_to(ROOT).as_posix(): hashlib.sha256(path.read_bytes()).hexdigest() for path in paths}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    if args.report.exists():
        raise FileExistsError("Refusing to overwrite frontend evidence")
    spec = importlib.util.spec_from_file_location("cathorizon_050_frontend_fixture", ROOT / "tools/check_050_frontend.py")
    if spec is None or spec.loader is None:
        raise RuntimeError("Cannot load preserved frontend fixture")
    runner = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(runner)
    before = fingerprint([*SUBJECTS, Path(__file__)])
    temp = Path(tempfile.mkdtemp(prefix="cathorizon-060-frontend-",
        dir=Path(__import__("os").environ.get("LOCALAPPDATA", Path.home() / "AppData/Local")) / "Temp/opencode"))
    raw_report = temp / "frontend-source.json"
    output = temp / "screenshots"
    previous_argv = sys.argv
    try:
        sys.argv = [str(ROOT / "tools/check_050_frontend.py"), "--report", str(raw_report), "--output", str(output)]
        exit_code = runner.main()
    finally:
        sys.argv = previous_argv
    raw = json.loads(raw_report.read_bytes())
    after = fingerprint([*SUBJECTS, Path(__file__)])
    groups = [raw.get("checks", []), raw.get("additional_checks", []), raw.get("regression_checks", [])]
    checks = [row for group in groups for row in group]
    report = {
        "schema_version": 1,
        "version": "0.6.0",
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
        "success": exit_code == 0 and raw.get("status") == "passed_source_frontend_fixture"
            and before == after and all(row.get("passed") is True for row in checks)
            and not raw.get("page_errors") and not raw.get("console_errors") and not raw.get("external_requests"),
        "scope": "0.6.0 source frontend under isolated HTTP fixtures; no compiled product, personal profile, external provider or model inference",
        "checks": len(checks),
        "passed": sum(row.get("passed") is True for row in checks),
        "failed": sum(row.get("passed") is not True for row in checks),
        "groups": {"base": len(groups[0]), "additional": len(groups[1]), "regression": len(groups[2])},
        "page_errors": len(raw.get("page_errors", [])),
        "console_errors": len(raw.get("console_errors", [])),
        "external_requests": raw.get("external_requests", []),
        "screenshots": [{"name": Path(row).name, "sha256": hashlib.sha256((output / row).read_bytes()).hexdigest()}
            for row in raw.get("screenshots", []) if (output / row).is_file()],
        "inputs_before_sha256": before,
        "inputs_after_sha256": after,
        "inputs_unchanged": before == after,
        "raw_fixture_status": raw.get("status"),
        "limits": ["Fixtures validate frontend behavior only; the separately hashed compiled engine and installed application require their own checks.",
                   "Screenshots and raw fixture report remain in the private temporary directory."]
    }
    with args.report.open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    print(json.dumps({"success": report["success"], "checks": report["passed"], "total": report["checks"], "report": str(args.report)}))
    return int(not report["success"])


if __name__ == "__main__":
    raise SystemExit(main())
