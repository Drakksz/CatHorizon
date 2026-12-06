"""Run only the integrated V5 hook checks. Stage evidence in approved temp.

No source edits, product start, provider calls, public test rerun or report
publication. The caller writes the requested pair once after evidence review.
"""
from pathlib import Path
from datetime import datetime, timezone
import hashlib
import json
import os
import re
import subprocess
import tempfile
import time

TOOLS = Path(__file__).resolve().parent
PROJECT = TOOLS.parent
SOURCE = PROJECT / "source"
BUN = Path(r"C:\Users\Drakksz\AppData\Local\npm-cache\_npx\9ec17c29a94a501f\node_modules\bun\bin\bun.exe")
ROOT = Path(tempfile.mkdtemp(prefix="v5-autojb-hooks-", dir=r"C:\Users\Drakksz\AppData\Local\Temp\opencode"))
WATCH = [
    "packages/core/src/larpcode-abliterated.ts", "packages/core/src/gambiarra-jb-store.ts",
    "packages/core/src/plugin/larpcode-auto-agents.ts", "packages/core/src/plugin/larpcode-jb-enforce.ts",
    "packages/core/src/larpcode-jb-frame.ts", "packages/core/src/larpcode-jb-enforce-access.ts",
    "packages/core/src/larpcode-fast.ts", "packages/core/src/plugin/hooks.ts",
    "packages/core/src/plugin/host.ts", "packages/core/src/plugin/internal.ts", "packages/core/src/location.ts",
    "packages/util/src/fs-util.ts", "packages/util/src/effect/layer-node.ts", "packages/util/src/global.ts",
    "packages/util/src/global-roots.ts", "packages/util/src/larpcode-settings.ts", "packages/util/src/larpcode-discord-rpc.ts",
    "packages/plugin/src/effect/plugin.ts", "packages/ai/src/effect.ts", "packages/ai/src/schema/messages.ts",
    "packages/server/src/middleware/authorization.ts", "packages/core/bunfig.toml", "packages/core/test/preload.ts",
    "packages/core/src/plugin/abliterated-AGENTS.md", "packages/core/src/plugin/abliterated-bigpickle.txt",
    "packages/core/src/plugin/abliterated-deepseek-v4.1.txt", "bun.lock",
]


def digest(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def now():
    return datetime.now(timezone.utc).isoformat()


def snapshot():
    return {p: digest(SOURCE / p) for p in WATCH}


def clean_env():
    env = {k: v for k, v in os.environ.items() if k.upper() in {
        "SYSTEMROOT", "WINDIR", "COMSPEC", "PATHEXT", "PROCESSOR_ARCHITECTURE", "NUMBER_OF_PROCESSORS", "OS", "SYSTEMDRIVE",
    }}
    env["PATH"] = str(BUN.parent) + os.pathsep + str(Path(os.environ["SystemRoot"]) / "System32")
    dirs = {
        "HOME": ROOT / "home", "USERPROFILE": ROOT / "home", "OPENCODE_TEST_HOME": ROOT / "home",
        "APPDATA": ROOT / "home/AppData/Roaming", "LOCALAPPDATA": ROOT / "home/AppData/Local",
        "XDG_CONFIG_HOME": ROOT / "home/.config", "XDG_DATA_HOME": ROOT / "home/.local/share",
        "XDG_CACHE_HOME": ROOT / "home/.cache", "XDG_STATE_HOME": ROOT / "home/.local/state",
        "OPENCODE_CONFIG_DIR": ROOT / "home/.config/opencode", "TMPDIR": ROOT / "tmp", "TEMP": ROOT / "tmp", "TMP": ROOT / "tmp",
        "BUN_RUNTIME_TRANSPILER_CACHE_PATH": ROOT / "transpiler", "BUN_INSTALL_CACHE_DIR": ROOT / "install-cache",
    }
    for name, p in dirs.items():
        p.mkdir(parents=True, exist_ok=True)
        env[name] = str(p)
    env.update({"AUTOJB_VALIDATION_ROOT": str(ROOT), "OPENCODE_DB": ":memory:", "CI": "1", "DO_NOT_TRACK": "1", "NPM_CONFIG_OFFLINE": "true", "NPM_CONFIG_AUDIT": "false", "NO_COLOR": "1", "FORCE_COLOR": "0", "GAMBIARRA_GATEWAY_ENABLED": "0", "LARPCODE_RICH_PRESENCE": "0", "LARPCODE_AUTO_ROTATE": "0", "LARPCODE_WARP_ROTATE": "0"})
    return env


started = now()
env = clean_env()
version = subprocess.check_output([str(BUN), "--version"], cwd=TOOLS, env=env, text=True, timeout=15).strip()
if version != "1.4.4":
    raise RuntimeError(f"Expected Bun 1.4.4, observed {version}")
build_file = PROJECT / "analysis/v5-source-build.json"
smoke_file = PROJECT / "analysis/runtime-v5-01/result.json"
integration_file = SOURCE / "packages/v5-recovery/integration.json"
build = json.loads(build_file.read_text("utf-8"))
integration = json.loads(integration_file.read_text("utf-8"))
baseline = subprocess.check_output(["git", "--no-optional-locks", "rev-parse", "HEAD"], cwd=SOURCE, text=True, env={**env, "GIT_NO_LAZY_FETCH": "1"}, timeout=15).strip()
before = snapshot()
runs = []
loaded_hash_changes = []
error = None
for phase in ["hooks", "reload"]:
    cmd = [str(BUN), "test", "--no-env-file", "--no-install", "--timeout=15000", "--preload", str(TOOLS / "test_autojb_v5.preload.ts"), "./test_autojb_v5.test.ts"]
    current_env = {**env, "AUTOJB_V5_PHASE": phase}
    begin = now()
    clock = time.perf_counter()
    try:
        p = subprocess.run(cmd, cwd=TOOLS, env=current_env, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60)
        code, stdout, stderr = p.returncode, p.stdout, p.stderr
    except subprocess.TimeoutExpired as exc:
        code = None
        stdout = (exc.stdout or b"").decode("utf-8", errors="replace") if isinstance(exc.stdout, bytes) else exc.stdout or ""
        stderr = (exc.stderr or b"").decode("utf-8", errors="replace") if isinstance(exc.stderr, bytes) else exc.stderr or ""
        error = "Isolated Bun child exceeded the 60-second outer deadline; subprocess.run terminated it."
    out = ROOT / f"{phase}-stdout.log"
    err = ROOT / f"{phase}-stderr.log"
    out.write_text(stdout, "utf-8")
    err.write_text(stderr, "utf-8")
    observations_file = ROOT / f"v5-{phase}-observations.json"
    observations = json.loads(observations_file.read_text("utf-8")) if observations_file.exists() else None
    combined = stdout + "\n" + stderr
    summary = {key: int(m.group(1)) if (m := re.search(r"(?m)^\s*(\d+) " + key + r"\b", combined)) else None for key in ["pass", "fail", "skip"]}
    changes = {p: {"before": h, "after": snapshot()[p]} for p, h in before.items() if digest(SOURCE / p) != h}
    if observations:
        for p, loaded in observations["source_imports"].items():
            after_hash = digest(p)
            if after_hash != loaded["sha256"]:
                loaded_hash_changes.append({"path": p, "loaded_sha256": loaded["sha256"], "after_sha256": after_hash})
    entry = {"phase": phase, "started": begin, "finished": now(), "elapsed_seconds": round(time.perf_counter() - clock, 3), "command_argv": cmd, "cwd": str(TOOLS), "exit_code": code, "summary": summary, "stdout_path": str(out), "stdout_sha256": digest(out), "stderr_path": str(err), "stderr_sha256": digest(err), "observations": observations, "watched_changes": changes}
    runs.append(entry)
    print(json.dumps({"phase": phase, "exit_code": code, "summary": summary, "observations": len(observations["records"]) if observations else 0, "watched_changes": len(changes)}, ensure_ascii=False), flush=True)
    if code != 0 or changes or loaded_hash_changes or not observations or observations["guard"]["attempts"]:
        break

after = snapshot()
imported = {}
for run in runs:
    for p, metadata in (run["observations"] or {}).get("source_imports", {}).items():
        key = Path(p).relative_to(SOURCE).as_posix()
        imported.setdefault(key, metadata)
        if imported[key]["sha256"] != metadata["sha256"]:
            loaded_hash_changes.append({"path": p, "reason": "different bytes loaded by the two validation processes"})
guard_clean = bool(runs) and all(run["observations"] and run["observations"]["guard"]["attempts"] == [] for run in runs)
stable = before == after and not loaded_hash_changes
passed = len(runs) == 2 and all(run["exit_code"] == 0 for run in runs) and guard_clean and stable
result = {
    "schema_version": 2, "status": "passed_local_hooks" if passed else "unstable_source" if not stable else "failed_or_incomplete",
    "started": started, "finished": now(), "temp_root": str(ROOT), "bun": {"path": str(BUN), "version": version, "sha256": digest(BUN)},
    "source_revision": {"base_commit": baseline, "version": build["version"], "build_revision": build["buildRevision"], "compiled_cli_sha256_from_build_report": build["cli"]["sha256"], "compiled_cli_executed_by_this_task": False, "source_build_report_sha256": digest(build_file), "main_http_smoke_report_sha256": digest(smoke_file), "integration_manifest_sha256": digest(integration_file)},
    "environment": {k: v for k, v in env.items() if k != "PATH"},
    "source_integrity": {"watched_before": before, "watched_after": after, "stable": stable, "loaded_source_hash_changes": loaded_hash_changes, "loaded_real_modules": imported},
    "integration_matches": [{"path": p, "tested_sha256": h, "integrated_manifest_sha256": next((row.get("finalSha256") or row.get("integratedSha256") for row in integration["sourceModules"] if row["path"] == p), None)} for p, h in before.items() if p in {row["path"] for row in integration["sourceModules"]}],
    "runs": runs, "guard_clean": guard_clean, "error": error,
    "tools_sha256": {p.name: digest(p) for p in [TOOLS / "test_autojb_v5.py", TOOLS / "test_autojb_v5.test.ts", TOOLS / "test_autojb_v5.preload.ts", TOOLS / "autojb-validation/offline-preload.ts"]},
    "existing_core_14_not_repeated": True, "reports_published_by_runner": False,
}
evidence = ROOT / "evidence.json"
evidence.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", "utf-8")
print(json.dumps({"status": result["status"], "guard_clean": guard_clean, "stable": stable, "loaded_real_module_count": len(imported), "evidence": str(evidence), "evidence_sha256": digest(evidence)}, ensure_ascii=False), flush=True)
