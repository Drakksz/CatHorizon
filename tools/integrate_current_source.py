#!/usr/bin/env python3
"""Integrate the sealed 5.0.1 source recovery without replacing CatHorizon changes.

The default prints a read-only plan. --apply preserves every previous input in a
new local evidence directory, then imports only uncontested source modules and
text resources. Adapted files remain assigned to their individual merge owners.
The reference, its frozen scaffold, and previous releases are never written.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path, PurePosixPath
import sys


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "source"
ORIGINS = {
    "current_artifact_embedded_source_representation",
    "current_artifact_text_resource_restored_to_import_path",
}
EXTRA_INPUTS = {"bun.lock", "packages/plugin/package.json"}
BUILD_OWNED = {
    "packages/cli/src/index.ts",
    "packages/cli/src/services/update-preflight.tsx",
    "packages/plugin/src/runtime-modules.ts",
}


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def safe_file(root: Path, relative: str) -> Path:
    parts = PurePosixPath(relative).parts
    if not parts or PurePosixPath(relative).is_absolute() or any(
        part in {".", ".."} or ":" in part or "\\" in part for part in parts
    ):
        raise ValueError(f"Unsafe relative input: {relative}")
    result = root.joinpath(*parts)
    for path in [result, *result.parents]:
        if path.exists() or path.is_symlink():
            info = path.lstat()
            if path.is_symlink() or getattr(info, "st_file_attributes", 0) & 0x400:
                raise ValueError(f"Linked input refused: {relative}")
    if not result.resolve().is_relative_to(root.resolve()):
        raise ValueError(f"Input escapes its root: {relative}")
    return result


def json_bytes(value: object) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def plan(reference: Path) -> dict:
    reference_source = reference / "source"
    scaffold = reference / "reconstruction" / "source"
    assembly_bytes = safe_file(reference_source, "current-recovery/assembly.json").read_bytes()
    assembly = json.loads(assembly_bytes)
    seal_path = safe_file(reference, "delivery-manifest-5.0.1-recovered.2.json")
    seal_bytes = seal_path.read_bytes()
    seal = json.loads(seal_bytes)
    if seal.get("revision") != "5.0.1-recovered.2":
        raise ValueError("The selected delivery is not the sealed recovery revision .2")
    sealed = {row["path"]: row for row in seal["files"]}
    old = json.loads((SOURCE / "packages/v5-recovery/integration.json").read_bytes())
    protected = {row["path"] for row in old["manualAdaptations"]}
    protected.update(
        row["path"] for row in old["sourceModules"]
        if row.get("finalSha256") != row.get("integratedSha256")
    )
    protected.update(BUILD_OWNED)
    protected.update({"packages/core/src/models-dev.ts", "packages/server/src/routes.ts", "packages/core/src/session/prompt.ts"})
    # The current generated TUI is imported as a whole, then rebranded by its UI
    # owner. Its original TSX must not be transformed by the compiler a second time.
    protected = {name for name in protected if not name.startswith("packages/tui/")}
    selected = {
        row["path"]: row for row in assembly["files"] if row["origin"] in ORIGINS
    }
    for relative in EXTRA_INPUTS:
        selected.setdefault(relative, {"path": relative, "origin": "reconciled_frozen_dependency_input"})
    rows = []
    for relative, origin in sorted(selected.items()):
        incoming = safe_file(reference_source, relative).read_bytes()
        expected = sealed.get("source/" + relative)
        if not expected or expected["sha256"] != digest(incoming) or expected["size"] != len(incoming):
            raise ValueError(f"Reference differs from its sealed delivery: {relative}")
        target = safe_file(SOURCE, relative)
        previous = target.read_bytes() if target.exists() else None
        baseline = safe_file(scaffold, relative)
        base_hash = digest(baseline.read_bytes()) if baseline.is_file() else None
        before_hash = digest(previous) if previous is not None else None
        if before_hash == digest(incoming):
            action = "identical"
        elif relative in protected:
            action = "deferred_adaptation"
        elif before_hash is None or before_hash == base_hash:
            action = "import"
        else:
            action = "deferred_local_change"
        rows.append({
            "path": relative,
            "origin": origin["origin"],
            "license": origin.get("license_status", "NOASSERTION_unless_specific_notice_identified"),
            "recovered_sha256": origin.get("sha256"),
            "reference_sha256": digest(incoming),
            "reference_bytes": len(incoming),
            "before_sha256": before_hash,
            "scaffold_sha256": base_hash,
            "action": action,
        })
    return {
        "schema_version": 1,
        "product": "CatHorizon",
        "version": "0.3.0",
        "reference_version": "5.0.1",
        "reference_revision": "5.0.1-recovered.2",
        "reference_assembly_sha256": digest(assembly_bytes),
        "reference_seal_sha256": digest(seal_bytes),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "counts": dict(Counter(row["action"] for row in rows)),
        "transformed_jsx_files": assembly["transformed_jsx_files"],
        "files": rows,
        "reference_read_only": True,
        "runtime_parity_verified": False,
    }


def apply(reference: Path, result: dict) -> None:
    evidence = ROOT / "analysis" / "integration-0.3.0"
    manifest = SOURCE / "packages/v5-recovery/current-integration.json"
    if evidence.exists() or manifest.exists():
        raise ValueError("Integration evidence already exists; refusing to overwrite a previous run")
    # Verify the entire preimage before the first source write. An external editor
    # must never have its changes replaced by a stale integration plan.
    for row in result["files"]:
        target = safe_file(SOURCE, row["path"])
        actual = digest(target.read_bytes()) if target.exists() else None
        if actual != row["before_sha256"]:
            raise ValueError(f"Target changed after planning: {row['path']}")
    evidence.mkdir(parents=True)
    for row in result["files"]:
        target = safe_file(SOURCE, row["path"])
        if row["before_sha256"] is not None:
            backup = evidence / "before" / "source" / row["path"]
            backup.parent.mkdir(parents=True, exist_ok=True)
            with backup.open("xb") as stream:
                stream.write(target.read_bytes())
    for row in result["files"]:
        if row["action"] != "import":
            continue
        target = safe_file(SOURCE, row["path"])
        incoming = safe_file(reference / "source", row["path"]).read_bytes()
        if digest(incoming) != row["reference_sha256"]:
            raise ValueError(f"Reference changed after planning: {row['path']}")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(incoming)
        if digest(target.read_bytes()) != row["reference_sha256"]:
            raise ValueError(f"Imported source read-back differs: {row['path']}")
    result["applied"] = True
    (evidence / "source-import.json").write_bytes(json_bytes(result))
    manifest.write_bytes(json_bytes(result))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reference", type=Path, default=ROOT.parent / "gambiarra source")
    parser.add_argument("--apply", action="store_true")
    args = parser.parse_args()
    reference = args.reference.resolve()
    if reference == ROOT or reference.is_relative_to(ROOT):
        raise ValueError("The reference must remain outside the destination")
    result = plan(reference)
    if args.apply:
        apply(reference, result)
    print(json.dumps({
        "applied": args.apply,
        "counts": result["counts"],
        "transformed_jsx": len(result["transformed_jsx_files"]),
        "deferred": [row["path"] for row in result["files"] if row["action"].startswith("deferred")],
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError) as error:
        print(str(error), file=sys.stderr)
        raise SystemExit(1)
