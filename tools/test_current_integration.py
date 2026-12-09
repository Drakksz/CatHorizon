#!/usr/bin/env python3
"""Run the new 0.3.0 source contracts with disposable roots and fixture effects.

No product executable, build, installation, browser, or model is started. JavaScript
interception is a test boundary, not an operating-system sandbox.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time

PROJECT = Path(__file__).resolve().parents[1]
SOURCE = PROJECT / "source"
TOOLS = PROJECT / "tools"
TEMP_PARENT = Path(r"C:\Users\Drakksz\AppData\Local\Temp\opencode")
BUN = Path(r"C:\Users\Drakksz\AppData\Local\npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe")


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def environment(root: Path) -> dict[str, str]:
    env = {key: value for key, value in os.environ.items() if key.upper() in {
        "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS", "OS", "SYSTEMDRIVE",
    }}
    env["PATH"] = str(BUN.parent) + os.pathsep + str(Path(os.environ.get("SystemRoot", r"C:\Windows")) / "System32")
    for key, relative in {
        "HOME": "home", "USERPROFILE": "home", "OPENCODE_TEST_HOME": "home",
        "APPDATA": "home/AppData/Roaming", "LOCALAPPDATA": "home/AppData/Local",
        "XDG_CONFIG_HOME": "home/.config", "XDG_DATA_HOME": "home/.local/share",
        "XDG_CACHE_HOME": "home/.cache", "XDG_STATE_HOME": "home/.local/state",
        "OPENCODE_CONFIG_DIR": "home/.config/opencode", "TEMP": "tmp", "TMP": "tmp", "TMPDIR": "tmp",
        "BUN_RUNTIME_TRANSPILER_CACHE_PATH": "transpiler", "BUN_INSTALL_CACHE_DIR": "install-cache",
    }.items():
        directory = root / relative
        directory.mkdir(parents=True, exist_ok=True)
        env[key] = str(directory)
    env.update({
        "CATHORIZON_CURRENT_TEST_ROOT": str(root), "CATHORIZON_PROFILE_ROOT": str(root / "profile"),
        "OPENCODE_DB": str(root / "test.sqlite"), "CI": "1", "DO_NOT_TRACK": "1", "NPM_CONFIG_OFFLINE": "true",
        "NPM_CONFIG_AUDIT": "false", "NO_COLOR": "1", "FORCE_COLOR": "0", "GAMBIARRA_GATEWAY_ENABLED": "0",
        "LARPCODE_RICH_PRESENCE": "0", "LARPCODE_AUTO_ROTATE": "0", "LARPCODE_WARP_ROTATE": "0",
        "GAMBIARRA_NATIVE_RUST": "0", "GAMBIARRA_HOST_PID": "0",
    })
    return env


def review_origins() -> dict:
    plan_file = PROJECT / "analysis/integration-0.3.0/source-import.json"
    # The post-sync provenance manifest changes as adapters are registered.
    # Keep overwrite protection anchored to the immutable pre-integration copy.
    old_file = PROJECT / "analysis/integration-0.3.0/version-provenance-before/source/packages/v5-recovery/integration.json"
    current_file = SOURCE / "packages/v5-recovery/integration.json"
    plan = json.loads(plan_file.read_bytes())
    old = json.loads(old_file.read_bytes())
    current_manifest = json.loads(current_file.read_bytes())
    protected = {row["path"] for row in old["manualAdaptations"]}
    protected.update(row["path"] for row in old["sourceModules"] if row.get("finalSha256") != row.get("integratedSha256"))
    protected.update({"packages/core/src/session/prompt.ts", "packages/server/src/routes.ts", "packages/core/src/models-dev.ts"})
    rows = plan["files"]
    counts = Counter(row["origin"] for row in rows)
    protected_overwrites = [row["path"] for row in rows if row["action"] == "import" and row["path"] in protected and not row["path"].startswith("packages/tui/")]
    remaining = []
    changed = []
    missing = []
    for row in rows:
        file = SOURCE / row["path"]
        if not file.is_file():
            missing.append(row["path"])
            continue
        actual_hash = digest(file)
        if row["action"].startswith("deferred") and actual_hash == row["before_sha256"]:
            remaining.append(row["path"])
        if actual_hash != row["reference_sha256"]:
            changed.append({"path": row["path"], "action": row["action"], "reference_sha256": row["reference_sha256"], "current_sha256": actual_hash})
    manifest_drift = []
    for row in old["sourceModules"] + old["manualAdaptations"]:
        target = SOURCE / row["path"]
        expected = row.get("finalSha256", row.get("sha256"))
        actual = digest(target) if target.is_file() else None
        if actual != expected:
            manifest_drift.append({"path": row["path"], "recorded_sha256": expected, "current_sha256": actual})
    current_manifest_drift = []
    for row in current_manifest["sourceModules"] + current_manifest["manualAdaptations"]:
        target = SOURCE / row["path"]
        expected = row.get("finalSha256", row.get("sha256"))
        actual = digest(target) if target.is_file() else None
        if actual != expected:
            current_manifest_drift.append({"path": row["path"], "recorded_sha256": expected, "current_sha256": actual})
    return {
        "import_plan_sha256": digest(plan_file),
        "protected_preimage_path": old_file.relative_to(PROJECT).as_posix(),
        "protected_preimage_sha256": digest(old_file),
        "current_provenance_path": current_file.relative_to(PROJECT).as_posix(),
        "current_provenance_sha256": digest(current_file),
        "current_provenance_version": current_manifest.get("version"),
        "origin_counts": dict(counts), "action_counts": dict(Counter(row["action"] for row in rows)),
        "unique_casefold_paths": len({row["path"].casefold() for row in rows}) == len(rows),
        "expected_origin_counts": counts.get("current_artifact_embedded_source_representation") == 1517
        and counts.get("current_artifact_text_resource_restored_to_import_path") == 22,
        "protected_non_tui_overwrites": protected_overwrites, "missing_origin_inputs": missing,
        "tui_adaptations_assigned_to_ui_owner": [row["path"] for row in rows if row["action"] == "import" and row["path"] in protected and row["path"].startswith("packages/tui/")],
        "deferred_still_at_preimage": remaining,
        "deferred_preimage_interpretation": "An unchanged deferred file needs an owner decision; this list alone does not prove a missing feature.",
        "current_differences_from_reference": changed,
        "preimage_manifest_drift": manifest_drift,
        "current_manifest_hash_mismatches": current_manifest_drift,
        "manual_adaptations_outside_origin_list": sorted({row["path"] for row in old["manualAdaptations"]} - {row["path"] for row in rows}),
        "behavioral_coverage_percentage_claimed": False,
    }


def review_routes_and_build(static_audit: dict) -> dict:
    marketplace = (SOURCE / "packages/server/src/handlers/gambiarra-marketplace.ts").read_text("utf-8")
    routes = re.findall(r'router\.add\(\s*["\']([A-Z]+)["\']\s*,\s*["\']([^"\']+)', marketplace)
    forbidden = [route for method, route in routes if route.startswith("/_larpcode/auth/")]
    build = (SOURCE / "packages/cli/script/build.ts").read_text("utf-8")
    browser_connection = (SOURCE / "packages/plugin-browser/src/connection.ts").read_text("utf-8")
    browser_runtime = (SOURCE / "packages/plugin-browser/src/external/runtime.ts").read_text("utf-8")
    native_smoke = (TOOLS / "smoke_native.py").read_text("utf-8")
    return {
        "kind": "static source inspection, not executed route or compiled-worker proof",
        "marketplace_declared_routes": len(routes), "discord_login_routes": forbidden,
        "public_jb_routes_preserved": any(route == "/_larpcode/marketplace/jailbreaks" for method, route in routes),
        "build_contains_current_integration_manifest": "current-integration.json" in build,
        "build_contains_transformed_jsx_loader": "transformed_jsx_files" in build,
        "build_contains_photon_define": "OPENCODE_PHOTON_WORKER_PATH" in build,
        "browser_namespace_export": {
            "consumer_imports_module_namespace": 'import * as ExternalBrowser from "./external/runtime.js"' in browser_connection,
            "consumer_imports_named_namespace": 'import { ExternalBrowser } from "./external/runtime.js"' in browser_connection,
            "runtime_exports_namespace": 'export * as ExternalBrowser' in browser_runtime,
            "runtime_exports_make": 'export function make(' in browser_runtime,
        },
        "native_smoke_version_contract": {
            "expected_engine_option": '"--expected-engine-version"' in native_smoke,
            "route_check_still_hardcodes_v5": 'snapshot["native"].get("version", "")).split("+")[0] == "5.0.0"' in native_smoke,
            "lead_owns_file": True,
        },
        "documentation_asset_inspection": static_audit["documentation_build_inspection"],
        "documentation_ast_fixtures": static_audit["documentation_inspection_fixtures"],
    }


def photon_evidence() -> dict | None:
    file = PROJECT / "analysis/release-0.3.0-photon-contract.json"
    if not file.is_file():
        return None
    evidence = json.loads(file.read_bytes())
    mismatches = []
    for row in evidence["compile"]["inputs"]:
        source = PROJECT / row["path"]
        if not source.is_file() or digest(source) != row["sha256"]:
            mismatches.append(row["path"])
    return {
        "path": file.relative_to(PROJECT).as_posix(), "sha256": digest(file),
        "scope": evidence["scope"], "runtime": evidence["runtime"],
        "fixture_adaptation": evidence["compile"].get("fixtureAdaptation"),
        "current_input_mismatches": mismatches,
        "product_binary_validated": False, "executed_by_this_runner": False,
    }


def unchanged_baseline(file: Path | None, selected: set[str]) -> dict | None:
    if file is None:
        return None
    baseline = json.loads(file.read_bytes())
    reused = []
    rejected = []
    for run in baseline["runs"]:
        if run["test_file"] in selected or run["exit_code"] != 0:
            continue
        guard = run.get("guard") or {}
        imports = guard.get("imports", {})
        changes = [name for name, metadata in imports.items()
                   if not Path(name).is_file() or digest(Path(name)) != metadata["sha256"]]
        test_file = PROJECT / run["test_file"]
        if not test_file.is_file() or digest(test_file) != run["test_sha256"]:
            changes.append(run["test_file"])
        if changes or guard.get("blocked") or not run["contracts"]:
            rejected.append({"test_file": run["test_file"], "changed_inputs": changes})
        else:
            reused.append({"test_file": run["test_file"], "contracts": [row["id"] for row in run["contracts"] if row["status"] == "passed"],
                           "loaded_source_hashes_verified": len(imports), "executed_again": False})
    return {"path": str(file), "sha256": digest(file), "unchanged_passed_suites": reused,
            "not_reused": rejected, "scope": "Historical passes with identical audited source/test bytes; not new executions"}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, default=PROJECT / "analysis/release-0.3.0-source-tests.json")
    parser.add_argument("--only", action="append", help="Run selected new test filenames; repeat for several families, or use guards")
    parser.add_argument("--baseline-report", type=Path, help="Reference unchanged passed suites without executing them again")
    args = parser.parse_args()
    coverage_target = args.report.with_name(args.report.stem + "-coverage.json")
    if args.report.exists() or coverage_target.exists():
        raise FileExistsError("Choose a new report path; previous source-test evidence is preserved")
    run_root = Path(tempfile.mkdtemp(prefix="cathorizon-current-", dir=TEMP_PARENT))
    test_files = sorted((SOURCE / "packages/core/test").glob("cathorizon-current-*.test.ts"))
    if args.only:
        test_files = [file for file in test_files if any(pattern in file.name for pattern in args.only)]
    version = subprocess.check_output([str(BUN), "--version"], cwd=run_root, env=environment(run_root / "version"), text=True, timeout=15).strip()
    if version != "1.4.4":
        raise RuntimeError(f"Expected Bun 1.4.4; observed {version}")
    started = datetime.now(timezone.utc).isoformat()
    runs = []
    catalog_root = run_root / "static-catalog"
    catalog_env = environment(catalog_root)
    catalog_file = catalog_root / "model-ids.json"
    catalog_command = [str(BUN), "run", "--no-env-file", "--no-install", str(TOOLS / "test_current_integration_catalog.ts"),
                       str(PROJECT.parent / "gambiarra source/source"), str(SOURCE),
                       str(PROJECT.parent / "gambiarra source/reconstruction/source"), str(catalog_file)]
    catalog_run = subprocess.run(catalog_command, cwd=catalog_root, env=catalog_env, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=45)
    (catalog_root / "stdout.log").write_text(catalog_run.stdout, "utf-8")
    (catalog_root / "stderr.log").write_text(catalog_run.stderr, "utf-8")
    coverage = None
    if catalog_run.returncode == 0:
        spec = importlib.util.spec_from_file_location("current_static_coverage", TOOLS / "test_current_integration_coverage.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        coverage = module.audit(PROJECT, catalog_file)
        coverage_file = args.report.with_name(args.report.stem + "-coverage.json")
        coverage_file.parent.mkdir(parents=True, exist_ok=True)
        coverage_file.write_text(json.dumps(coverage, ensure_ascii=False, indent=2) + "\n", "utf-8")
        print(json.dumps({"coverage": str(coverage_file), "models_snapshot": coverage["models_dev_snapshot"]["reference_models"],
                          "missing_static_model_ids": len(coverage["static_model_ids"]["missing_in_target"]),
                          "jb_payloads": coverage["jb_payloads"]["comparisons"], "web_assets": coverage["web_assets"]["comparisons"]}), flush=True)
    else:
        print(json.dumps({"catalog_error": (catalog_run.stdout + "\n" + catalog_run.stderr)[-2500:]}), flush=True)
    guard_contracts = None
    if args.only is None or "guards" in args.only:
        temporary = run_root / "importer-guards"
        env = environment(temporary)
        env["CATHORIZON_REFERENCE_CATALOG"] = str(catalog_file)
        guard_report = temporary / "result.json"
        command = [sys.executable, "-B", "-I", str(TOOLS / "test_current_integration_guards.py"), "--report", str(guard_report)]
        completed = subprocess.run(command, cwd=temporary, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=30)
        (temporary / "stdout.log").write_text(completed.stdout, "utf-8")
        (temporary / "stderr.log").write_text(completed.stderr, "utf-8")
        guard_contracts = json.loads(guard_report.read_bytes()) if guard_report.is_file() else {"passed": False}
        guard_contracts.update({"exit_code": completed.returncode, "command_argv": command, "temporary_root": str(temporary)})
        if completed.returncode:
            guard_contracts["failure_tail"] = (completed.stdout + "\n" + completed.stderr)[-6000:]
        print(json.dumps({"importer_guards": guard_contracts.get("tests_run"), "passed": guard_contracts["passed"], "skipped": len(guard_contracts.get("skipped", []))}), flush=True)
    for test_file in test_files:
        temporary = run_root / test_file.stem
        env = environment(temporary)
        env["CATHORIZON_REFERENCE_CATALOG"] = str(catalog_file)
        command = [str(BUN), "test", "--no-env-file", "--no-install", "--timeout=15000", "--preload", str(TOOLS / "test_current_integration.preload.ts"), "./test/" + test_file.name]
        clock = time.monotonic()
        try:
            completed = subprocess.run(command, cwd=test_file.parent.parent, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60)
            code, stdout, stderr = completed.returncode, completed.stdout, completed.stderr
        except subprocess.TimeoutExpired as error:
            code = None
            stdout = (error.stdout or b"").decode("utf-8", errors="replace")
            stderr = (error.stderr or b"").decode("utf-8", errors="replace") + "\nOuter 60-second deadline expired."
        (temporary / "stdout.log").write_text(stdout, "utf-8")
        (temporary / "stderr.log").write_text(stderr, "utf-8")
        guard_file, contracts_file = temporary / "guard.json", temporary / "contracts.json"
        guard = json.loads(guard_file.read_bytes()) if guard_file.is_file() else None
        contracts = json.loads(contracts_file.read_bytes())["records"] if contracts_file.is_file() else []
        imports = guard["imports"] if guard else {}
        changed_imports = [file for file, record in imports.items() if not Path(file).is_file() or digest(Path(file)) != record["sha256"]]
        combined = stdout + "\n" + stderr
        summary = {key: int(match.group(1)) if (match := re.search(r"(?m)^\s*(\d+) " + key + r"\b", combined)) else 0 for key in ["pass", "fail", "skip"]}
        result = {
            "test_file": test_file.relative_to(PROJECT).as_posix(), "test_sha256": digest(test_file),
            "command_argv": command, "cwd": str(test_file.parent.parent), "exit_code": code,
            "elapsed_seconds": round(time.monotonic() - clock, 3), "summary": summary, "contracts": contracts,
            "guard": guard, "changed_loaded_sources": changed_imports,
            "temporary_root": str(temporary), "stdout_sha256": digest(temporary / "stdout.log"), "stderr_sha256": digest(temporary / "stderr.log"),
            "failure_tail": combined[-6000:] if code != 0 else None,
        }
        runs.append(result)
        print(json.dumps({"test": test_file.name, "exit_code": code, "summary": summary, "records": len(contracts), "blocked": guard["blocked"] if guard else None, "changed_sources": len(changed_imports)}, ensure_ascii=False), flush=True)
    origin = review_origins()
    static = review_routes_and_build(coverage["static_audit"]) if coverage else {"discord_login_routes": [], "catalog_inspection": "unavailable"}
    observed = {}
    source_changes = []
    for run in runs:
        for file, record in (run["guard"] or {}).get("imports", {}).items():
            previous = observed.setdefault(file, record["sha256"])
            if previous != record["sha256"]:
                source_changes.append({"path": file, "reason": "Different bytes loaded by separate test processes"})
    for file, expected in observed.items():
        if not Path(file).is_file() or digest(Path(file)) != expected:
            source_changes.append({"path": file, "reason": "Source changed after its test process finished"})
    passed = bool(runs or guard_contracts) and all(run["exit_code"] == 0 and run["contracts"] and run["guard"] and not run["guard"]["blocked"] and not run["changed_loaded_sources"] for run in runs)
    docs_gate = bool(coverage and coverage["static_audit"]["documentation_gate_passed"] and
                     all(coverage["static_audit"]["documentation_build_inspection"]["integrity_guards"].values()) and
                     not coverage["static_audit"]["documentation_build_inspection"]["contains_emitted_stub"])
    passed = passed and not source_changes and (guard_contracts is None or guard_contracts["passed"]) and catalog_run.returncode == 0 and docs_gate
    passed = passed and origin["unique_casefold_paths"] and origin["expected_origin_counts"] and not origin["protected_non_tui_overwrites"] and not origin["missing_origin_inputs"] and not static["discord_login_routes"]
    provenance_current = origin["current_provenance_version"] == "0.3.0" and not origin["current_manifest_hash_mismatches"]
    report = {
        "schema_version": 1, "version": "0.3.0", "status": "passed_source_contracts" if passed else "failed_or_incomplete",
        "started": started, "finished": datetime.now(timezone.utc).isoformat(), "temporary_root": str(run_root),
        "bun": {"path": str(BUN), "version": version, "sha256": digest(BUN)},
        "runs": runs, "unique_contracts": sum(len(run["contracts"]) for run in runs),
        "source_integration_review": origin, "static_routes_and_build": static,
        "current_provenance_verified": provenance_current,
        "release_acceptance_claimed": False,
        "baseline_evidence": unchanged_baseline(args.baseline_report, {run["test_file"] for run in runs}),
        "source_integrity": {"unique_loaded_modules": len(observed), "changes": source_changes},
        "importer_guard_contracts": guard_contracts, "independent_photon_evidence": photon_evidence(),
        "static_coverage_audit": {"exit_code": catalog_run.returncode, "command_argv": catalog_command,
                                  "report": str(coverage_file) if coverage else None,
                                  "report_sha256": digest(coverage_file) if coverage else None,
                                  "error_tail": (catalog_run.stdout + "\n" + catalog_run.stderr)[-3500:] if catalog_run.returncode else None},
        "harness_sha256": {file.name: digest(file) for file in TOOLS.glob("test_current_integration*") if file.is_file()},
        "scope": {"models_called": False, "product_binary_executed": False, "build_started": False,
                  "browser_or_youtube_opened": False, "personal_config_used": False,
                  "fixtures_are_inference": False, "runtime_parity_verified": False,
                  "all_features_behaviorally_tested": False},
        "limitations": ["Source contracts with HTTP and synthetic-session fixtures; no remote inference or UI proof.",
                        "No compiled artifact is validated by this report.", "JavaScript interception does not instrument Bun.fetch/Bun.dns or enforce an OS sandbox.",
                        "Deferred and manually changed inputs still require independent owner review and final provenance synchronization.",
                        "Native smoke host-version assertion and plugin-browser namespace export are reported as static findings; this harness does not edit either implementation."],
    }
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", "utf-8")
    print(json.dumps({"status": report["status"], "unique_contracts": report["unique_contracts"], "report": str(args.report), "sha256": digest(args.report)}, ensure_ascii=False))
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
