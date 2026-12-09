#!/usr/bin/env python3
"""Inventory one source-built Bun engine and verify its embedded worker regions.

Uses an existing REA installation; never installs software or executes the engine.
The complete Evidence bundle and bounded report are separate immutable outputs.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess


def sha_file(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def inspect(args: argparse.Namespace) -> dict:
    engine = args.engine.resolve()
    if args.report.exists() or args.evidence.exists():
        raise FileExistsError("Choose new report and Evidence paths")
    if sha_file(engine) != args.sha256.lower():
        raise ValueError("Engine digest differs before inventory")
    args.evidence.parent.mkdir(parents=True, exist_ok=True)
    command = [str(args.node), str(args.rea), "inspect-artifact", str(engine), "--json", "--no-retain", "--detail", "summary", "--evidence_output", str(args.evidence.resolve())]
    result = subprocess.run(command, cwd=engine.parent, capture_output=True, text=True, encoding="utf-8", timeout=180, check=False)
    if result.returncode:
        raise RuntimeError("REA inventory failed: " + result.stderr[-1500:] + result.stdout[-1500:])
    bundle = json.loads(args.evidence.read_text(encoding="utf-8-sig"))
    inventory = next(row for row in bundle["records"] if row["operation"] == "inventory_artifact")
    data = inventory["normalized_result"]
    root = next(row for row in data["occurrences"] if row["logical_path"] == ".")
    if root["format_metadata"]["kind"] != "bun-standalone" or data["manifest"]["root_sha256"] != args.sha256.lower():
        raise ValueError("Evidence does not describe this Bun engine")
    nodes = {row["artifact_id"]: row for row in data["nodes"]}
    modules = {}
    regions = 0
    with engine.open("rb") as stream:
        if stream.read(2) != b"MZ":
            raise ValueError("Missing PE header")
        stream.seek(0x3C)
        offset = struct.unpack("<I", stream.read(4))[0]
        stream.seek(offset)
        if stream.read(4) != b"PE\0\0" or struct.unpack("<H", stream.read(2))[0] != 0x8664:
            raise ValueError("Engine is not PE x64")
        for row in data["occurrences"]:
            metadata = row.get("format_metadata", {})
            if metadata.get("kind") != "bun-standalone-entry":
                continue
            module = modules.setdefault(metadata["index"], {"index": metadata["index"], "source_name": metadata["source_name"], "regions": []})
            location = row["source_location"]
            stream.seek(location["offset"])
            remaining = location["length"]
            digest = hashlib.sha256()
            while remaining:
                block = stream.read(min(remaining, 1024 * 1024))
                if not block:
                    raise ValueError("Truncated embedded region")
                digest.update(block)
                remaining -= len(block)
            expected = nodes[row["artifact_id"]]["sha256"]
            if digest.hexdigest() != expected:
                raise ValueError("Embedded region digest differs")
            module["regions"].append({"kind": metadata["region"], "offset": location["offset"], "bytes": location["length"], "sha256": expected})
            regions += 1
    worker = [module for module in modules.values() if module["source_name"].replace("\\", "/").endswith("/packages/cli/src/photon-worker.js")]
    wasm = [module for module in modules.values() if "photon_rs_bg" in module["source_name"] and module["source_name"].endswith(".wasm")]
    archives = [module for module in modules.values() if "bun-app-archive" in module["source_name"] and module["source_name"].endswith(".bin")]
    if len(worker) != 1 or not wasm or not archives:
        raise ValueError("Worker, Photon WASM or web archive missing from final engine")
    if sha_file(engine) != args.sha256.lower():
        raise ValueError("Engine changed during inventory")
    return {
        "success": True, "engine_sha256": args.sha256.lower(), "engine_bytes": engine.stat().st_size,
        "evidence_id": inventory["evidence_id"], "evidence_file": args.evidence.name, "evidence_sha256": sha_file(args.evidence),
        "format": root["format_metadata"], "pe_x64_verified": True,
        "modules": len(modules), "verified_regions": regions, "all_module_region_digests_verified": True,
        "worker": worker[0], "photon_wasm": wasm, "web_archives": archives,
        "engine_executed": False, "runtime_parity_verified": False,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, required=True)
    parser.add_argument("--sha256", required=True)
    parser.add_argument("--report", type=Path, required=True)
    parser.add_argument("--evidence", type=Path, required=True)
    parser.add_argument("--node", type=Path, default=Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "nodejs/node.exe")
    parser.add_argument("--rea", type=Path, default=Path(os.environ["APPDATA"]) / "npm/node_modules/rea-agents/scripts/rea.mjs")
    args = parser.parse_args()
    report = inspect(args)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    with args.report.open("x", encoding="utf-8") as stream:
        json.dump(report, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    print(json.dumps({"success": True, "modules": report["modules"], "verified_regions": report["verified_regions"], "worker_embedded": True, "photon_wasm_embedded": True, "web_archive_embedded": True}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
