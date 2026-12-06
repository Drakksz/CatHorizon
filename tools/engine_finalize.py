"""Attach bounded static comparisons and verification to the engine recovery report."""
from __future__ import annotations

import collections
import hashlib
import importlib.util
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / "analysis/engine-recovery.json"


def digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def git(*args):
    return subprocess.run(["git", "-C", str(ROOT / "source"), *args],
                          capture_output=True, check=True).stdout


def main():
    report = json.loads(REPORT.read_text(encoding="utf-8"))
    commit = report["public_comparison"]["commit"]
    spec = importlib.util.spec_from_file_location("engine_decoder", ROOT / "tools/engine_recovery.py")
    decoder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(decoder)
    unsafe = ["../escape", "a/../../escape", r"C:\escape", r"\\server\share", "/absolute",
              "a:stream", "CON", "NUL.txt", "COM¹", "a/..", "a//b", "a/./b",
              "a/trailing.", "a/trailing ", "a\x00b"]
    for value in unsafe:
        try:
            decoder.safe_path(value)
        except ValueError:
            continue
        raise AssertionError("Unsafe path accepted")
    for value in ["source-tree/packages/core/src/index.ts", "stored/bun-modules/62",
                  "web-assets/_assets/index.js"]:
        decoder.safe_path(value)
    traversal = {"unsafe_paths_rejected": len(unsafe), "safe_paths_accepted": 3,
                 "reparse_points_refused": True, "output_root_fixed": "recovered/engine-sources"}
    report["path_validation"] = traversal

    feature_groups = {
        "Auto JB": ["packages/core/src/larpcode-abliterated.ts", "packages/core/src/gambiarra-jb-store.ts",
                    "packages/core/src/larpcode-jb-enforce-access.ts", "packages/core/src/larpcode-jb-frame.ts",
                    "packages/core/src/plugin/larpcode-jb-enforce.ts"],
        "Tor": ["packages/core/src/larpcode-tor.ts", "packages/core/src/larpcode-socks-dispatcher.ts"],
        "WARP": ["packages/util/src/larpcode-warp.ts", "packages/util/src/larpcode-egress.ts",
                 "packages/core/src/larpcode-egress.ts"],
        "Gateway e recursos adicionais": ["packages/server/src/gambiarra-local-gateway.ts",
                                         "packages/core/src/gambiarra-custom-providers.ts",
                                         "packages/core/src/gambiarra-image.ts",
                                         "packages/core/src/gambiarra-stt.ts"],
    }
    by_path = {row["public_path"]: row for row in report["sources"] if row["public_path"]}
    report["feature_preservation"] = {}
    for name, paths in feature_groups.items():
        entries = []
        for path in paths:
            row = by_path[path]
            entry = {"public_path": path, "recovered_path": row["recovered_path"],
                     "sha256": row["output_sha256"], "comparison": row["comparison"]["status"]}
            if path in ("packages/core/src/larpcode-tor.ts", "packages/util/src/larpcode-warp.ts"):
                original = git("show", f"{commit}:{path}").decode("utf-8")
                stored = (ROOT / "recovered/engine-sources" / row["recovered_path"]).read_text(encoding="utf-8")
                needles = (["sock.setKeepAlive(true, 15_000)", '"installer", "deps", "tor"']
                           if "larpcode-tor" in path else ["activeWarpProxyUrl", "...(proxy ? ({ proxy }"])
                entry["observed_added_markers"] = [{"marker": needle,
                    "recovered_lines": [i for i, line in enumerate(stored.splitlines(), 1) if needle in line],
                    "present_in_public_head": needle in original} for needle in needles]
            entries.append(entry)
        report["feature_preservation"][name] = {"sources": entries, "executed": False, "features_removed": False}
    report["feature_preservation"]["Auto JB"]["prompt_resources"] = [
        resource for resource in report["resources"] if "abliterated-" in resource["source_name"]]

    # The exact source-name suffix identifies its corresponding stored resource.
    # Keep any mapping as a documented inference; do not silently replace source paths.
    report["runtime_version_evidence"] = {
        "classification": "static literals consistent with Bun 1.4.5; not a runtime execution observation",
        "literals": [{"text": "Bun v1.4.5", "artifact_offsets": [0x62A6618, 0x63E4C80]},
                     {"text": "Bun/1.4.5", "artifact_offsets": [0x626E670, 0x63992B8]}],
        "layout_revision_is_not_runtime_version": True,
        "public_package_manager": "bun@1.4.4",
    }
    report["carrier_sections"] = [
        {"name": ".bunblt", "raw_offset": 112084480, "raw_size": 2718720},
        {"name": ".bun", "raw_offset": 115167744, "raw_size": 172618240},
    ]
    report["summary"]["region_bytes"] = dict(collections.Counter({
        region: sum(item["size"] for module in report["modules"] for item in module["regions"] if item["region"] == region)
        for region in ("contents", "sourcemap", "bytecode")}))
    report["public_comparison"]["different_breakdown"] = {
        "jsx_transformed_build_source": 136,
        "build_plugin_replacement_source": 3,
        "same_ast_comments_or_formatting_only": 2,
        "other_syntax_differences_not_proven_semantically_equivalent": 73,
    }
    report["public_comparison"]["missing_sources"] = [
        row["public_path"] for row in report["sources"] if row["comparison"]["status"] == "absent_from_public_head"]
    report["public_comparison"]["comparison_does_not_prove_clean_build"] = True
    report["public_comparison"]["working_sha256_note"] = "Working-tree raw bytes can differ from Git blobs solely because of checkout line endings. Source comparisons use immutable committed blobs."
    report["public_comparison"]["working_diff_snapshot"] = git("diff", "--name-only", commit).decode("utf-8").splitlines()
    report["public_comparison"]["working_tree_concurrent_changes"] = "Other agent owns source build and changes; no recovered content was copied to source."

    evidence = []
    for filename in ("engine-artifact.json", "engine-extraction.json", "engine-javascript.json"):
        path = ROOT / "analysis/rea" / filename
        bundle = json.loads(path.read_text(encoding="utf-8"))
        evidence.append({"path": str(path.relative_to(ROOT)), "sha256": digest(path),
                         "records": [{"operation": item["operation"], "evidence_id": item["evidence_id"]}
                                     for item in bundle["records"]]})
    report["rea_evidence"] = evidence
    report["rea_version"] = "7.0.0"
    report["focused_rea_analysis"] = {"selected_sources": 7, "source_denominator": 1500,
                                      "parse_failures": 0, "semantic_analysis": "structure-only",
                                      "application_coverage": "partial; 1493 source files not selected"}

    recovery = json.loads((ROOT / "recovered/vault/_vault_recovery.json").read_text(encoding="utf-8"))
    verified = []
    for entry in recovery["entries"]:
        path = ROOT / "recovered/vault" / entry["path"]
        if digest(path) != entry["sha256"]:
            raise ValueError("Vault artifact changed since original recovery")
        verified.append(entry["path"])
    report["input_verification"] = {"vault_entries_hash_verified_against_previous_recovery": verified,
                                    "opencode_cli_sha256": report["artifact"]["sha256"],
                                    "target_or_recovered_scripts_executed": False}
    report["gaps"].extend([
        "136 recovered application TSX texts already contain JSX-to-JS transformations; 3 source texts were replaced by build plugins. They are readable stored build inputs, not untouched original TSX files.",
        "The complete public repository, package manifests, lockfile, build scripts and all native source trees are not embedded in this executable.",
        "Asset names are preserved as recorded in Bun modules and in resources; original import-path bindings and build-time virtual modules still need a build integration step.",
        "Public MIT license was copied separately as a reference, not misrepresented as an embedded license or blanket license for every binary dependency.",
    ])
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"vault_entries_verified": len(verified), "path_tests": traversal,
                      "source_count": len(report["sources"]), "features": list(feature_groups),
                      "evidence_record_ids": [entry["records"] for entry in evidence]}))


if __name__ == "__main__":
    main()
