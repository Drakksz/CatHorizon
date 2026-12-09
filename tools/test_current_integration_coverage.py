#!/usr/bin/env python3
"""Read-only inventory comparison; source and payload coverage are not runtime parity."""
from __future__ import annotations

from collections import Counter
import hashlib
import json
from pathlib import Path


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def normalized(data: bytes) -> bytes:
    return data.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n").encode("utf-8")


def compare(reference: Path, target: Path, relative: str, target_relative: str | None = None) -> dict:
    left, right = reference / relative, target / (target_relative or relative)
    raw = left.read_bytes()
    other = right.read_bytes() if right.is_file() else None
    record = {"path": relative, "target_path": target_relative or relative, "reference_sha256": sha(raw), "reference_bytes": len(raw),
              "target_sha256": sha(other) if other is not None else None, "target_bytes": len(other) if other is not None else None}
    if other is None:
        record["comparison"] = "missing"
    elif raw == other:
        record["comparison"] = "byte_identical"
    else:
        try:
            record["reference_lf_sha256"] = sha(normalized(raw))
            record["target_lf_sha256"] = sha(normalized(other))
            record["comparison"] = "lf_identical" if normalized(raw) == normalized(other) else "different"
        except UnicodeDecodeError:
            record["comparison"] = "different_binary"
    return record


def snapshot(root: Path, relative: str) -> dict:
    file = root / relative
    if not file.is_file():
        return {"missing": True, "models": {}, "sha256": None}
    data = file.read_bytes()
    catalog = json.loads(data)
    models = {}
    for provider, item in catalog.items():
        for model_id, model in item.get("models", {}).items():
            canonical = json.dumps(model, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8")
            models[provider + "/" + model_id] = {"sha256": sha(canonical), "type": model.get("type", "unspecified")}
    return {"missing": False, "sha256": sha(data), "models": models, "providers": len(catalog)}


def audit(project: Path, ast_file: Path) -> dict:
    source = project / "source"
    reference = project.parent / "gambiarra source/source"
    baseline = project.parent / "gambiarra source/reconstruction/source"
    manifest_file = reference / "current-recovery/assembly.json"
    assembly = json.loads(manifest_file.read_bytes())
    origins = {"current_artifact_embedded_source_representation", "current_artifact_text_resource_restored_to_import_path"}
    sources = []
    for row in assembly["files"]:
        if row["origin"] not in origins:
            continue
        compared = compare(reference, source, row["path"])
        compared["origin"] = row["origin"]
        # assembly.json is immutable .1; the sealed .2 source can legitimately differ.
        compared["assembly_original_sha256"] = row["sha256"]
        sources.append(compared)
    text = [row for row in sources if "text_resource" in row["origin"]]
    jb = [row for row in text if "/abliterated-" in row["path"]]
    web_manifest = reference / "current-recovery/web-manifest.json"
    web = json.loads(web_manifest.read_bytes())
    assets = []
    for row in web["files"]:
        compared = compare(reference, source, "packages/current-web/assets/" + row["path"], "packages/v5-web/assets/" + row["path"])
        compared["asset"] = row["path"]
        assets.append(compared)
    relative = "packages/core/src/models-dev/snapshot.txt"
    ref, final, old = snapshot(reference, relative), snapshot(source, relative), snapshot(baseline, relative)
    ref_ids, final_ids, old_ids = set(ref["models"]), set(final["models"]), set(old["models"])
    ast = json.loads(ast_file.read_bytes())
    by_kind = Counter(entry["kind"] for file in ast["files"] for entry in file["reference"]["entries"])
    added_by_kind = Counter(entry["kind"] for file in ast["files"] for entry in file["added_since_scaffold"])
    missing = [{"path": file["path"], **entry} for file in ast["files"] for entry in file["missing_in_target"]]
    for file in ast["files"]:
        for role, root in [("reference", reference), ("target", source), ("baseline", baseline)]:
            path = root / file["path"]
            file[role]["sha256"] = sha(path.read_bytes()) if path.is_file() else None
    return {
        "schema_version": 1,
        "scope": "Static source, declared model IDs, local JB text payloads, text resources and distributed assets; no model request or product execution",
        "assembly_sha256": sha(manifest_file.read_bytes()), "web_manifest_sha256": sha(web_manifest.read_bytes()),
        "normalization": "Raw SHA-256 first; UTF-8 BOM removal and CRLF/CR to LF only for lf_identical. No content, whitespace, case, IDs or prompts rewritten.",
        "source_inventory": {"files": len(sources), "by_origin": dict(Counter(row["origin"] for row in sources)), "comparisons": dict(Counter(row["comparison"] for row in sources)), "records": sources},
        "text_resources": {"files": len(text), "comparisons": dict(Counter(row["comparison"] for row in text)), "records": text},
        "jb_payloads": {"files": len(jb), "comparisons": dict(Counter(row["comparison"] for row in jb)), "records": jb,
                        "scope": "Bundled abliterated payloads only; an external Marketplace catalog is dynamic and was not queried"},
        "web_assets": {"files": len(assets), "comparisons": dict(Counter(row["comparison"] for row in assets)), "records": assets,
                       "runtime_rendered": False, "ui_reachability_verified_by_this_audit": False},
        "models_dev_snapshot": {"reference_sha256": ref["sha256"], "target_sha256": final["sha256"], "baseline_sha256": old["sha256"],
                                "reference_providers": ref.get("providers", 0), "target_providers": final.get("providers", 0),
                                "reference_models": len(ref_ids), "target_models": len(final_ids), "baseline_models": len(old_ids),
                                "missing_in_target": sorted(ref_ids - final_ids), "added_since_scaffold": sorted(ref_ids - old_ids),
                                "extra_in_target": sorted(final_ids - ref_ids),
                                "changed_model_payloads": [key for key in sorted(ref_ids & final_ids) if ref["models"][key] != final["models"][key]],
                                "canonical_record_hash_method": "SHA-256 over UTF-8 JSON with sorted keys and compact separators; models retain provider/model keys and exact case"},
        "static_model_ids": {"by_kind": dict(by_kind), "added_since_scaffold_by_kind": dict(added_by_kind), "missing_in_target": missing,
                             "dynamic_registration_sites": sum(len(file["reference"]["dynamic_registrations"]) for file in ast["files"]), **ast},
        "static_audit": ast.get("static_audit", {}),
        "runtime_parity_verified": False,
        "limitations": ["Source counts are not feature counts", "Models enumerated here are catalog entries, not evidence of availability, account access or inference", "Remote-discovered model/JB catalogs cannot be exhaustively enumerated offline", "Changed source/assets need owner review; equality of bytes does not prove registration, reachability or UI behavior", "Pet movement/closing and native bridge require dedicated behavioral contracts and runtime screenshots"],
    }
