#!/usr/bin/env python3
"""Plan CatHorizon 0.4.0 provenance on the preserved 5.0.1 recovery inventory.

Default: read-only. Apply only after every source/tool owner freezes their work.
The 0.3.0 synchronizer and reports remain historical inputs, not 0.4.0 proof.
The selected engine input manifest is generated after the new build, never here.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import importlib.util
import json
import os
from pathlib import Path
import re
import sys
import tempfile
import uuid


ROOT = Path(__file__).resolve().parents[1]
VERSION = "0.4.0"
ENGINE_INPUTS_REPORT = "analysis/release-0.4.0-engine-inputs.json"
INDEPENDENT_METADATA = {
    "origin": "independent_cathorizon_implementation", "license": "MIT", "licenseFile": "LICENSE",
}
SPEC = importlib.util.spec_from_file_location("cathorizon_040_preserved_030", ROOT / "tools/sync_030_provenance.py")
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)
sha = BASE.sha
safe_file = BASE.safe_file
EXPORTER = BASE.EXPORTER
VERIFIER = BASE.VERIFIER


class Plan(BASE.Plan):
    def put_json(self, name: str, data: dict) -> None:
        if name == "source/packages/v5-recovery/integration.json":
            previous = self.document(name)
            data.setdefault("sourceArchive", {})["compiledInputManifest"] = ENGINE_INPUTS_REPORT
            if previous.get("version") == "0.3.0" and "previousProductRelease" not in data:
                manifest_name = previous.get("sourceArchive", {}).get("compiledInputManifest")
                if manifest_name != "analysis/release-0.3.0-engine-inputs.json":
                    raise ValueError("Expected the preserved 0.3.0 compiled manifest identity")
                previous_manifest = self.read(manifest_name)
                data["previousProductRelease"] = {
                    "version": "0.3.0", "buildRevision": previous.get("buildRevision"),
                    "integrationSha256": sha(self.read(name)),
                    "compiledInputManifest": manifest_name,
                    "compiledInputManifestSha256": sha(previous_manifest),
                    "evidenceScope": "Historical 0.3.0 build and tests; not proof of the 0.4.0 fixes",
                }
        super().put_json(name, data)


def check_versions(plan: Plan, version: str) -> None:
    if version != VERSION:
        raise ValueError("sync_040_provenance.py only seals product version 0.4.0")
    fields = [("source/VERSION", r"^(\d+\.\d+\.\d+)\r?\n?$")]
    for crate in ("desktop", "installer"):
        for extension in ("toml", "lock"):
            fields.append((f"native/{crate}/Cargo.{extension}",
                           rf'name = "cathorizon-{crate}"\r?\nversion = "(\d+\.\d+\.\d+)"'))
    for name in ("tools/build_source.ps1", "tools/build_release.ps1"):
        fields.append((name, r"\[string\]\$Version = '(\d+\.\d+\.\d+)'"))
    for name, pattern in fields:
        matches = re.findall(pattern, plan.read(name).decode("utf-8"), re.MULTILINE)
        if matches != [version]:
            raise ValueError(f"Finalize product version {version} before freezing inputs: {name}; found {matches}")
    # The builder passes OPENCODE_VERSION explicitly; the old standalone fallback
    # is not product identity and is not rewritten by the provenance owner.
    web_builder = plan.read("source/packages/cli/script/v5-web-assets.ts").decode("utf-8")
    if not re.search(r"manifest\.version\s*!==\s*\(process\.env\.OPENCODE_VERSION\s*\?\?", web_builder):
        raise ValueError("The web builder must enforce the explicit OPENCODE_VERSION")


# This is a private import instance. Reuse the 0.3.0 inventory/permission guards
# without editing that historical synchronizer or changing another caller's module.
BASE.Plan = Plan
BASE.check_versions = check_versions
BASE.DELIVERY_INPUTS = {
    **BASE.DELIVERY_INPUTS,
    "tools/sync_040_provenance.py": "0.4.0 additive provenance plan and controlled freeze; no build",
    "tools/test_040_provenance.py": "Synthetic 0.4.0 migration and version-bound engine manifest guards",
    "tools/build_source.ps1": "Explicit version propagation to the new engine and web build",
    "tools/check_040_jb_live.py": "Lead-owned isolated CLI/model validation harness; presence is not proof of a real model run",
    "tools/install_040_verified.py": "Lead-owned setup/payload binding and protected-state installation harness; presence is not proof of installation",
    "tools/check_040_installed_ui.py": "Installed WebView2 menu and access checks, plus the explicitly requested pet activation",
    "tools/check_040_pc_runtime.py": "Compiled canonical PC/browser/permission fixture with private Windows Job ownership",
    "tools/check_040_menus.py": "Repeated embedded-menu and Settings regression checks on a hash-identified engine",
    "tools/check_040_library_ui.py": "Compiled catalog/panel navigation, explicit download consent and preserved composer checks",
    "tools/test_jb_repository.py": "Isolated repository import, exact-model binding, SystemParts and transport contracts",
}
BASE.OPTIONAL_EVIDENCE = {
    **{name: "Historical 0.3.0 evidence: " + reason for name, reason in BASE.OPTIONAL_EVIDENCE.items()},
    "analysis/release-0.4.0-provenance-tests.json": "Synthetic tooling evidence only; not runtime approval",
    "analysis/release-0.4.0-historical-provenance-regression.json": "Synthetic regression of the preserved 0.3.0 contracts with the shared exporter/verifier",
    "analysis/release-0.4.0-provenance-registration-tests.json": "Synthetic independent-source registrations and recovered/derived license protection; no real seal",
    "analysis/version-0.4.0-validation.md": "Current correction scope, unresolved regressions and evidence limits",
}


def include_evidence(names: list[str]) -> None:
    """The coordinator explicitly selects stable public reports after owner freeze."""
    for name in names:
        EXPORTER.delivery_path_parts(name)
        if (not re.fullmatch(r"analysis/release-0\.4\.0-[A-Za-z0-9._-]+\.(?:json|md)", name)
                or name in {ENGINE_INPUTS_REPORT, "analysis/release-0.4.0-team.json"}):
            raise ValueError("Select a stable root 0.4.0 report, excluding team and the generated engine input manifest")
    for name in names:
        BASE.DELIVERY_INPUTS[name] = "Stable public 0.4.0 report explicitly selected by the coordinator at final freeze; retain its recorded scope and failures"


def normalize_registrations(registrations: list[dict]) -> list[dict]:
    """Accept explicit independent metadata, never infer a license from a path."""
    if not isinstance(registrations, list):
        raise ValueError("Adaptation registrations must be a JSON list")
    normalized, seen = [], set()
    for item in registrations:
        if (not isinstance(item, dict) or not isinstance(item.get("path"), str)
                or not isinstance(item.get("reason"), str) or not item["reason"].strip()):
            raise ValueError("Adaptations require path and a nonempty reason")
        name = item["path"].removeprefix("source/")
        if (not name or "\\" in name or any(part in {"", ".", ".."} or ":" in part or part.rstrip(" .") != part
                or any(ord(char) < 32 for char in part) for part in name.split("/"))):
            raise ValueError(f"Unsafe adaptation path: {name!r}")
        if name.casefold() in seen:
            raise ValueError(f"Duplicate adaptation registration: {name}")
        seen.add(name.casefold())
        row = {"path": name, "reason": item["reason"]}
        if INDEPENDENT_METADATA.keys() & item.keys():
            if any(item.get(key) != value for key, value in INDEPENDENT_METADATA.items()):
                raise ValueError("Independent registrations require explicit origin, MIT license and licenseFile=LICENSE")
            row.update(INDEPENDENT_METADATA)
        normalized.append(row)
    return normalized


def registration_metadata(plan: Plan, reference: Path, previous: dict, registrations: list[dict]) -> dict[str, dict]:
    """Protect known recovery and prior product inputs before accepting new authorship."""
    if not registrations:
        return {}
    current = json.loads(plan.effective("source/packages/v5-recovery/current-integration.json"))
    assembly_bytes = safe_file(reference, "source/current-recovery/assembly.json").read_bytes()
    if sha(assembly_bytes) != current["reference_assembly_sha256"]:
        raise ValueError("Reference assembly differs from the preserved import")
    assembly = json.loads(assembly_bytes)
    recovered_origins = {BASE.MODULE_ORIGIN, BASE.RESOURCE_ORIGIN,
                         "current_artifact_generated_web_asset_not_original_tsx"}
    reference_paths, recovered_paths, recovered_hashes = set(), set(), set()
    for row in assembly["files"]:
        name = row["path"]
        if name.startswith("packages/current-web/assets/"):
            name = "packages/v5-web/assets/" + name.removeprefix("packages/current-web/assets/")
        reference_paths.add(name.casefold())
        if row.get("origin") in recovered_origins:
            recovered_paths.add(name.casefold())
            recovered_hashes.add(row.get("sha256"))
    for row in current["files"]:
        reference_paths.add(row["path"].casefold())
        if row.get("origin") in recovered_origins:
            recovered_paths.add(row["path"].casefold())
            recovered_hashes.update((row.get("reference_sha256"), row.get("recovered_sha256"), row.get("final_sha256")))
    prior = {row["path"].casefold(): row for row in previous["manualAdaptations"]}
    web = plan.document("source/packages/v5-web/provenance.json")
    for row in web["files"]:
        name = ("packages/v5-web/assets/" + row["path"]).casefold()
        independent = all(prior.get(name, {}).get(key) == value for key, value in INDEPENDENT_METADATA.items())
        # The base planner conservatively labels new web rows NOASSERTION. A
        # previously verified independent row is not a recovered reference.
        if row.get("sourcePath") or row.get("sourceSha256") or row.get("license") == "NOASSERTION" and not independent:
            recovered_paths.add(("packages/v5-web/assets/" + row["path"]).casefold())
            recovered_hashes.update((row.get("sha256"), row.get("sourceSha256")))
    recovered_paths.update(name for name, row in prior.items() if row.get("license") == "NOASSERTION")
    planned = json.loads(plan.effective("source/packages/v5-recovery/integration.json"))
    recovered_hashes.update(row.get("sha256") for row in previous["manualAdaptations"] + planned["manualAdaptations"]
                            if row.get("license") == "NOASSERTION")
    recovered_hashes.update(row.get("finalSha256") for row in previous["sourceModules"])
    captured = plan.document("analysis/release-0.3.0-engine-inputs.json")
    sources, assets = VERIFIER.compiled_records(captured, "0.3.0")
    previous_paths = {row["path"].casefold() for row in sources + assets + previous["sourceModules"]}
    updates = {}
    for item in registrations:
        name = item["path"]
        data = plan.read("source/" + name)
        recovered = name.casefold() in recovered_paths or sha(data) in recovered_hashes
        if "origin" in item:
            old = prior.get(name.casefold())
            if (recovered or name.casefold() in reference_paths
                    or old is not None and any(old.get(key) != value for key, value in INDEPENDENT_METADATA.items())
                    or old is None and name.casefold() in previous_paths):
                raise ValueError(f"Cannot reclassify recovered, derived or previous product input as independent: {name}")
            license_text = plan.read(item["licenseFile"]).decode("utf-8-sig")
            if ("MIT License" not in license_text
                    or "Permission is hereby granted, free of charge" not in license_text
                    or 'THE SOFTWARE IS PROVIDED "AS IS"' not in license_text):
                raise ValueError("The independent registration must retain the declared MIT license text")
            updates[name] = dict(INDEPENDENT_METADATA)
        elif recovered:
            updates[name] = {"license": "NOASSERTION"}
    return updates


def build_plan(root: Path, reference: Path, version: str, revision: str | None,
               registrations: list[dict]) -> tuple[Plan, dict]:
    current = json.loads(safe_file(root, "source/packages/v5-recovery/integration.json").read_bytes())
    if current.get("version") not in {"0.3.0", VERSION} or current.get("upstreamVersion") != "5.0.1":
        raise ValueError("0.4.0 requires the preserved 0.3.0/0.4.0 inventory on recovery 5.0.1")
    if not revision or revision == current.get("buildRevision") and current.get("version") != VERSION:
        raise ValueError("Provide a new explicit 0.4.0 --build-revision after owners freeze")
    if not re.fullmatch(r"[0-9A-Za-z._-]{1,80}", revision):
        raise ValueError("Invalid build revision")
    registrations = normalize_registrations(registrations)
    plan, report = BASE.build_plan(root, reference, version, revision, registrations)
    updates = registration_metadata(plan, reference, current, registrations)
    if updates:
        name = "source/packages/v5-recovery/integration.json"
        integration = json.loads(plan.effective(name))
        for row in integration["manualAdaptations"]:
            row.update(updates.get(row["path"], {}))
        plan.put_json(name, integration)
        web_name = "source/packages/v5-web/provenance.json"
        web = json.loads(plan.effective(web_name))
        for row in web["files"]:
            metadata = updates.get("packages/v5-web/assets/" + row["path"])
            if metadata and metadata.get("origin") == INDEPENDENT_METADATA["origin"]:
                row.update(metadata)
        plan.put_json(web_name, web)
    report.update({"compiled_input_manifest": ENGINE_INPUTS_REPORT,
                   "compiled_input_manifest_created": False,
                   "previous_product_version": "0.3.0", "product_validation_passed": False})
    return plan, report


def delivery_plan(root: Path, version: str, revision: str | None, compiled_manifest: Path) -> tuple[Plan, dict]:
    plan, report = BASE.delivery_plan(root, version, revision, compiled_manifest)
    integration = plan.document("source/packages/v5-recovery/integration.json")
    if integration.get("sourceArchive", {}).get("compiledInputManifest") != ENGINE_INPUTS_REPORT:
        raise ValueError("Delivery-only requires the 0.4.0 engine manifest path already sealed before build")
    report["compiled_input_manifest"] = ENGINE_INPUTS_REPORT
    return plan, report


def apply(plan: Plan) -> str | None:
    """Preserve 0.4.0 preimages and refuse concurrent source changes."""
    plan.assert_unchanged()
    if not plan.writes:
        return None
    run_id = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:6]
    relative = "analysis/provenance-0.4.0-preimage-" + run_id
    backup = plan.root / relative
    backup.mkdir(parents=True, exist_ok=False)
    records = []
    for name in sorted(plan.writes):
        target = backup / name
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("xb") as stream:
            stream.write(plan.observed[name])
        records.append({"path": name, "size": len(plan.observed[name]), "sha256": sha(plan.observed[name])})
    with (backup / "preimages.json").open("x", encoding="utf-8") as stream:
        json.dump({"files": records, "reference_written": False}, stream, ensure_ascii=False, indent=2)
        stream.write("\n")
    plan.assert_unchanged()
    for name, data in sorted(plan.writes.items()):
        target = safe_file(plan.root, name)
        if target.read_bytes() != plan.observed[name]:
            raise ValueError(f"Concurrent edit preserved; backups available at {relative}: {name}")
        descriptor, temporary = tempfile.mkstemp(prefix=".provenance-040-", dir=target.parent)
        try:
            with os.fdopen(descriptor, "wb") as stream:
                stream.write(data)
                stream.flush()
                os.fsync(stream.fileno())
            os.replace(temporary, target)
        finally:
            if os.path.exists(temporary):
                os.unlink(temporary)
    return relative


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true")
    mode.add_argument("--check-only", action="store_true")
    mode.add_argument("--apply", action="store_true")
    parser.add_argument("--frozen", action="store_true")
    parser.add_argument("--version", default=VERSION, choices=[VERSION])
    parser.add_argument("--build-revision")
    parser.add_argument("--reference", type=Path, default=ROOT.parent / "gambiarra source")
    parser.add_argument("--register-adaptations-from", type=Path)
    parser.add_argument("--include-evidence", action="append", default=[],
                        help="Exact stable root analysis/release-0.4.0-*.json/.md path; repeat after owners freeze")
    parser.add_argument("--delivery-only", action="store_true")
    parser.add_argument("--compiled-inputs", type=Path)
    args = parser.parse_args()
    if args.apply and not args.frozen:
        raise ValueError("--apply requires --frozen; do not seal while owners are editing")
    include_evidence(args.include_evidence)
    registrations = json.loads(args.register_adaptations_from.read_text(encoding="utf-8-sig")) if args.register_adaptations_from else []
    if not isinstance(registrations, list):
        raise ValueError("Adaptation registrations must be a JSON list")
    if args.delivery_only:
        if not args.compiled_inputs or registrations:
            raise ValueError("--delivery-only requires --compiled-inputs and forbids new source adaptations")
        plan, report = delivery_plan(ROOT, args.version, args.build_revision, args.compiled_inputs)
    else:
        if args.compiled_inputs:
            raise ValueError("--compiled-inputs requires --delivery-only")
        plan, report = build_plan(ROOT, args.reference.resolve(), args.version, args.build_revision, registrations)
    report["mode"] = "apply" if args.apply else "check-only" if args.check_only else "dry-run"
    if args.apply:
        if not report["dependency_alignment"]["aligned"]:
            raise ValueError("The plugin manifest and frozen lock must remain aligned before sealing")
        report["preimage_backup"] = apply(plan)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return int(args.check_only and (bool(plan.writes) or not report["dependency_alignment"]["aligned"]))


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
