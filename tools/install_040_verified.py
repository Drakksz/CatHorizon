#!/usr/bin/env python3
"""Install a verified CatHorizon 0.4.0 package and preserve existing preferences.

Requires --execute. The real WebView2 wizard performs installation and
reinstallation. Recovery copies stay under the approved private temp directory;
the public report contains only verification results and fingerprints.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import shutil
import sqlite3
import stat
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import install_real_test
from verify_release import verify_embedded_payload


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def sha(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def fingerprint(path: Path) -> dict:
    return {"exists": path.is_file(), "bytes": path.stat().st_size if path.is_file() else None,
            "sha256": sha(path) if path.is_file() else None}


def regular(path: Path) -> None:
    for candidate in (path, *path.parents):
        try:
            metadata = candidate.lstat()
        except FileNotFoundError:
            continue
        if stat.S_ISLNK(metadata.st_mode) or getattr(metadata, "st_file_attributes", 0) & 0x400:
            raise ValueError("Profile recovery refuses links or junctions")


def restore_network_selection(recovery: Path, target: Path, original_fingerprint: dict) -> bool:
    """Restore only the wizard's network changes, including after a failed run."""
    original_path = recovery / "settings.private"
    if not original_path.is_file() or fingerprint(target) == original_fingerprint:
        return False
    regular(target)
    original_bytes = original_path.read_bytes()
    original = json.loads(original_bytes)
    current_bytes = target.read_bytes()
    current = json.loads(current_bytes)
    network = {"autoRotate", "forceTor", "egress"}
    require({k: v for k, v in original.items() if k not in network} == {
        k: v for k, v in current.items() if k not in network
    }, "A preference outside the wizard's network options changed; concurrent data preserved")
    require(target.read_bytes() == current_bytes, "Concurrent settings update; recovery not applied")
    restored = None
    try:
        with tempfile.NamedTemporaryFile(prefix=".cathorizon-install-restore-", dir=target.parent, delete=False) as stream:
            stream.write(original_bytes)
            restored = Path(stream.name)
        require(target.read_bytes() == current_bytes, "Concurrent settings update; recovery not applied")
        os.replace(restored, target)
    finally:
        if restored is not None:
            restored.unlink(missing_ok=True)
    require(fingerprint(target) == original_fingerprint, "Original network preferences were not restored")
    return True


def install_preserving_network(exe: Path, expected: str, output: Path, label: str,
                               version: str, recovery: Path, settings: Path,
                               settings_before: dict, report: dict) -> dict:
    """Keep the installation evidence even when recovery itself fails."""
    first = label == "01-install"
    report["installation_attempted" if first else "reinstallation_attempted"] = True
    completed_key = "installation_executed" if first else "reinstallation_executed"
    # A failed wizard may have published some files. Do not claim no effect.
    report[completed_key] = None
    recorded = {"phase": label, "success": False}
    report["runs"].append(recorded)
    try:
        result = install_real_test.install(exe, expected, output, label, version)
        recorded.update({key: result.get(key) for key in
                         ("phase", "success", "progress", "cleanup", "error")})
        if result.get("success"):
            report[completed_key] = True
        return result
    except Exception as error:
        recorded["harness_error"] = type(error).__name__ + ": " + str(error)[:300]
        raise
    finally:
        try:
            recorded["network_selection_restored"] = restore_network_selection(recovery, settings, settings_before)
        except Exception as error:
            recorded["network_recovery_error"] = type(error).__name__ + ": " + str(error)[:300]
            raise


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--exe", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--payload", type=Path, required=True)
    parser.add_argument("--payload-sha256", required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--version", default="0.4.0")
    parser.add_argument("--execute", action="store_true", required=True)
    args = parser.parse_args()
    exe, payload = args.exe.resolve(), args.payload.resolve()
    require(sha(exe) == args.sha256.lower(), "Setup identity differs from the approved release")
    require(sha(payload) == args.payload_sha256.lower(), "Payload identity differs from the approved release")
    embedding = verify_embedded_payload(exe, payload)
    with zipfile.ZipFile(payload) as archive:
        manifest_bytes = archive.read("package-manifest.json")
    manifest = json.loads(manifest_bytes)
    require(manifest["name"] == "CatHorizon" and manifest["version"] == args.version, "Payload product identity differs")
    require(bool(manifest["files"]) and len({row["path"] for row in manifest["files"]}) == len(manifest["files"]),
            "Payload file inventory is empty or ambiguous")
    installed_host = Path(os.environ["LOCALAPPDATA"]) / "Programs/CatHorizon/CatHorizon.exe"
    installed_engine = installed_host.parent / "engine/opencode-cli.exe"
    observed = subprocess.run([
        str(Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"),
        "-NoProfile", "-NonInteractive", "-Command",
        "Get-CimInstance Win32_Process -Filter \"Name = 'CatHorizon.exe' OR Name = 'opencode-cli.exe'\" | Select-Object -ExpandProperty ExecutablePath",
    ], capture_output=True, text=True, timeout=15,
        creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0)
    require(observed.returncode == 0, "Could not inspect application ownership before installation")
    owned_images = {os.path.normcase(str(installed_host)), os.path.normcase(str(installed_engine))}
    require(not any(os.path.normcase(line.strip()) in owned_images
                    for line in observed.stdout.splitlines()), "Close the installed CatHorizon window and its engine before installation")
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=False)
    temp_root = Path(os.environ["LOCALAPPDATA"]) / "Temp/opencode"
    recovery = Path(tempfile.mkdtemp(prefix="cathorizon040-install-recovery-", dir=temp_root))
    profile = Path(os.environ["LOCALAPPDATA"]) / "CatHorizon"
    destination = Path(os.environ["LOCALAPPDATA"]) / "Programs/CatHorizon"
    paths = {
        "original-opencode-jsonc": Path(os.environ["USERPROFILE"]) / ".config/opencode/opencode.jsonc",
        "integrations": profile / "integrations.json",
        "settings": profile / "data/opencode/larpcode-settings.json",
        "autojb": profile / "data/opencode/larpcode-abliterated.json",
        "studio": profile / "data/opencode/cathorizon-studio.json",
        "prompt-enhancer": profile / "data/opencode/gambiarra-prompt-enhancer.json",
        "configuration": profile / "config/opencode/opencode.json",
        "configuration-jsonc": profile / "config/opencode/opencode.jsonc",
        "provider-editor": profile / "data/opencode/custom-provider-keys.json",
        "legacy-auth": profile / "data/opencode/auth.json",
        "window": profile / "config/window.json",
    }
    jb = profile / "data/opencode/jb"
    if jb.is_dir():
        regular(jb)
        for path in sorted(jb.iterdir()):
            regular(path)
            if path.is_file() and path.suffix.lower() in (".json", ".md", ".txt"):
                paths["local-jb/" + path.name] = path
    before = {}
    for label, path in paths.items():
        regular(path)
        before[label] = fingerprint(path)
        if path.is_file():
            private_copy = recovery / (label + ".private")
            private_copy.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, private_copy)
    databases = {p.name: p for p in (profile / "data/opencode").glob("*.db") if p.is_file()}
    database_paths = {}
    for name, database in databases.items():
        for suffix in ("", "-wal"):
            path = database.with_name(database.name + suffix)
            regular(path)
            database_paths[path.name] = path
        with sqlite3.connect(database.as_uri() + "?mode=ro", uri=True, timeout=10) as incoming:
            with sqlite3.connect(recovery / (name + ".private.sqlite")) as outgoing:
                incoming.backup(outgoing)
    db_before = {label: fingerprint(path) for label, path in database_paths.items()}
    # Include private values only in recovery, never in the public report.
    private_state = {"profile": str(profile), "protected": before,
                     "databases": db_before, "recovery": str(recovery)}
    (recovery / "recovery-manifest.private.json").write_text(json.dumps(private_state, indent=2), encoding="utf-8")
    report = {
        "schema_version": 1, "version": args.version,
        "recorded_at_utc": datetime.now(timezone.utc).isoformat(), "success": False,
        "setup_sha256": args.sha256.lower(), "payload_sha256": args.payload_sha256.lower(),
        "expected_payload_files": len(manifest["files"]),
        "manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest(),
        "setup_payload_embedding_verified": embedding["exact_bytes_embedded"],
        "installation_executed": False, "reinstallation_executed": False,
        "installation_attempted": False, "reinstallation_attempted": False,
        "real_webview2_button_clicks": True, "runs": [], "preservation": [],
        "private_recovery_created": True, "model_request": False,
        "limits": ["Shortcut targets are verified; this does not measure every transient console window.",
                   "WARP installation and connectivity follow the real wizard options; an existing installation is not proof of a fresh MSI install.",
                   "Database comparison applies before opening the updated application.",
                   "No remote model or antivirus test is performed by this installer harness."],
    }
    try:
        for label in ("01-install", "02-reinstall"):
            run = install_preserving_network(exe, args.sha256.lower(), output, label, args.version,
                                              recovery, paths["settings"], before["settings"], report)
            if not run.get("success"):
                raise ValueError("Real installation failed: " + str(run.get("error", "unknown")))
            require((destination / "package-manifest.json").read_bytes() == manifest_bytes, "Installed manifest differs from approved payload")
            validation = install_real_test.validate_installed(destination, manifest)
            require(validation["verified_files"] == len(manifest["files"]), "Installed payload file count differs")
            report["runs"][-1]["validation"] = validation
            report["runs"][-1]["approved_payload_binding"] = True
            # The wizard owns only these network fields. Restore the operator's
            # previous network choice after each run and preserve its exact bytes.
            protected = [{"file": name, "exists_before": original["exists"],
                          "unchanged": fingerprint(paths[name]) == original} for name, original in before.items()]
            require(all(row["unchanged"] for row in protected), "A protected configuration changed during installation")
            require({name: fingerprint(path) for name, path in database_paths.items()} == db_before, "Session database changed during installation")
            report["preservation"].append({"phase": label, "files": protected, "database_and_wal_unchanged": True})
            cleanup = run.get("cleanup", {})
            require(cleanup.get("root_stopped") is True, "Installer process did not stop")
        report["success"] = True
    except Exception as error:
        report["error"] = type(error).__name__ + ": " + str(error)[:400]
    finally:
        try:
            report["network_recovery_after_workflow"] = restore_network_selection(recovery, paths["settings"], before["settings"])
        except Exception as error:
            report["success"] = False
            report["network_recovery_error"] = type(error).__name__ + ": " + str(error)[:300]
        (output / "result.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"success": report["success"], "version": args.version,
                      "runs": [{k: r.get(k) for k in ("phase", "success", "progress")} for r in report["runs"]],
                      "payload_files": len(manifest["files"]), "error": report.get("error")}, ensure_ascii=False))
    return 0 if report["success"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
