#!/usr/bin/env python3
"""Seal CatHorizon 0.6.0, preserving the published 0.5.0 identities and licenses.

Read-only by default. Apply only after all source owners have frozen their work.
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
VERSION = "0.6.0"
PREVIOUS_VERSION = "0.5.0"
ENGINE_INPUTS_REPORT = f"analysis/release-{VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_REPORT = f"analysis/release-{PREVIOUS_VERSION}-engine-inputs.json"
SPEC = importlib.util.spec_from_file_location("cathorizon_060_preserved_040", ROOT / "tools/sync_040_provenance.py")
PREVIOUS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PREVIOUS)
BASE = PREVIOUS.BASE
sha = PREVIOUS.sha
safe_file = PREVIOUS.safe_file
INDEPENDENT_METADATA = PREVIOUS.INDEPENDENT_METADATA
PREVIOUS.VERSION = VERSION
PREVIOUS.ENGINE_INPUTS_REPORT = ENGINE_INPUTS_REPORT


class Plan(PREVIOUS.Plan):
    def put_json(self, name: str, data: dict) -> None:
        if name == "source/packages/v5-recovery/integration.json":
            previous = self.document(name)
            data.setdefault("sourceArchive", {})["compiledInputManifest"] = ENGINE_INPUTS_REPORT
            if previous.get("version") == PREVIOUS_VERSION:
                manifest = previous.get("sourceArchive", {}).get("compiledInputManifest")
                if manifest != PREVIOUS_INPUTS_REPORT:
                    raise ValueError("Expected the preserved 0.5.0 compiled manifest identity")
                history = data.setdefault("historicalProductReleases", [])
                old = previous.get("previousProductRelease")
                if old and old not in history:
                    history.append(old)
                data["previousProductRelease"] = {
                    "version": PREVIOUS_VERSION,
                    "buildRevision": previous.get("buildRevision"),
                    "integrationSha256": sha(self.read(name)),
                    "compiledInputManifest": manifest,
                    "compiledInputManifestSha256": sha(self.read(manifest)),
                    "evidenceScope": "Historical 0.5.0 evidence; not validation of the 0.6.0 changes",
                }
        super().put_json(name, data)


def check_versions(plan: Plan, version: str) -> None:
    if version != VERSION:
        raise ValueError("sync_060_provenance.py only seals product version 0.6.0")
    PREVIOUS.check_versions(plan, version)
    builder = plan.read("source/packages/cli/script/v5-web-assets.ts").decode("utf-8")
    if not re.search(r'process\.env\.OPENCODE_VERSION \?\? "0\.6\.0"', builder):
        raise ValueError("The standalone V5 asset builder must use product version 0.6.0")


BASE.Plan = Plan
BASE.check_versions = check_versions
BASE.DELIVERY_INPUTS.update({
    "tools/sync_050_provenance.py": "Historical 0.5.0 provenance migration; preserved unchanged",
    "tools/test_050_provenance.py": "Historical 0.5.0 synthetic migration contracts; preserved unchanged",
    "tools/sync_060_provenance.py": "0.6.0 additive provenance migration and immutable compiled-input contracts",
    "tools/test_060_provenance.py": "Synthetic 0.5.0-to-0.6.0 migration, license and artifact-binding contracts",
    "tools/check_060_session_runtime.py": "0.6.0 exact-engine session/SSE regression using preserved isolated helpers",
    "tools/run_060_installed_ui.py": "0.6.0 owned installed WebView2 regression; private read-only screenshots",
    "tools/check_060_catalogs.py": "0.6.0 isolated public Marketplace and JB catalog regressions",
    "tools/check_060_warp_startup.ps1": "Guarded real WARP GUI startup/reuse QA; never closes a pre-existing GUI",
    "tools/check_060_frontend.py": "0.6.0 source frontend regressions with isolated HTTP fixtures and tracked inputs",
    "tools/check_060_product.py": "Exact compiled-engine docs, three provider protocols, metadata catalogs and isolated relay contracts",
    "tools/check_060_inference.py": "One exact-engine keyless response with HTTPS/WARP upstream identity and text equality; no fallback",
    "tools/test_060_docs_export.py": "Own documentation source export retains guides and excludes generated/private paths",
    "tools/test_060_validation.py": "Reject stale remote evidence, byte overwrites and unproven owned-process cleanup",
    "tools/check_060_stability_ui.py": "Provider, Marketplace and workspace source regressions with isolated browser fixtures",
    "tools/test_060_ui_links.cjs": "Relative documentation URL adapter dispatch and protocol guards",
})
BASE.OPTIONAL_EVIDENCE.update({
    "analysis/version-0.6.0-validation.md": "0.6.0 evidence and limitations; previous results remain historical",
    "analysis/release-0.6.0-release-notes.md": "0.6.0 changes and documented limitations",
})
original_delivery_records = BASE.delivery_records


def delivery_records(plan: Plan) -> list[dict]:
    records = original_delivery_records(plan)
    selected = {row["path"] for row in records}
    previous = plan.document("source/packages/v5-recovery/integration.json")
    for row in previous.get("deliveryInputs", []):
        name = row["path"]
        BASE.EXPORTER.delivery_path_parts(name)
        if name in selected:
            continue
        data = plan.read(name)
        public = BASE.EXPORTER.public_report_content(name, data, root=plan.root)
        reason = row.get("reason", "Previously selected delivery evidence")
        if not reason.startswith("Historical evidence: "):
            reason = "Historical evidence: " + reason
        records.append({"path": name, "sha256": sha(public), "bytes": len(public),
                        "localSha256": sha(data), "localBytes": len(data),
                        "publicReportSanitized": public != data, "reason": reason})
        selected.add(name)
    return sorted(records, key=lambda row: row["path"])


BASE.delivery_records = delivery_records


def include_evidence(names: list[str]) -> None:
    for name in names:
        BASE.EXPORTER.delivery_path_parts(name)
        if (not re.fullmatch(r"analysis/release-0\.6\.0-[A-Za-z0-9._-]+\.(?:json|md)", name)
                or name in {ENGINE_INPUTS_REPORT, "analysis/release-0.6.0-team.json"}):
            raise ValueError("Select a stable root 0.6.0 report, excluding team and the compiled manifest")
    for name in names:
        BASE.DELIVERY_INPUTS[name] = "Public 0.6.0 evidence selected by the coordinator; retain scope and failures"


def build_plan(root: Path, reference: Path, version: str, revision: str | None,
               registrations: list[dict]) -> tuple[Plan, dict]:
    current = json.loads(safe_file(root, "source/packages/v5-recovery/integration.json").read_bytes())
    if current.get("version") not in {PREVIOUS_VERSION, VERSION} or current.get("upstreamVersion") != "5.0.1":
        raise ValueError("0.6.0 requires the preserved 0.5.0/0.6.0 inventory on recovery 5.0.1")
    if not revision or revision == current.get("buildRevision") and current.get("version") != VERSION:
        raise ValueError("Provide a new explicit 0.6.0 --build-revision after owners freeze")
    if not re.fullmatch(r"[0-9A-Za-z._-]{1,80}", revision):
        raise ValueError("Invalid build revision")
    registrations = PREVIOUS.normalize_registrations(registrations)
    plan, report = BASE.build_plan(root, reference, version, revision, registrations)
    if registrations:
        sources, assets = BASE.VERIFIER.compiled_records(plan.document(PREVIOUS_INPUTS_REPORT), PREVIOUS_VERSION)
        previous_paths = {row["path"].casefold() for row in sources + assets}
        old_rows = {row["path"].casefold(): row for row in current["manualAdaptations"]}
        for item in registrations:
            old = old_rows.get(item["path"].casefold())
            if ("origin" in item and item["path"].casefold() in previous_paths
                    and (old is None or any(old.get(key) != value for key, value in INDEPENDENT_METADATA.items()))):
                raise ValueError(f"Cannot reclassify a previous 0.5.0 product input as independent: {item['path']}")
    updates = PREVIOUS.registration_metadata(plan, reference, current, registrations)
    if updates:
        integration_name = "source/packages/v5-recovery/integration.json"
        integration = json.loads(plan.effective(integration_name))
        for row in integration["manualAdaptations"]:
            row.update(updates.get(row["path"], {}))
        plan.put_json(integration_name, integration)
        web_name = "source/packages/v5-web/provenance.json"
        web = json.loads(plan.effective(web_name))
        for row in web["files"]:
            metadata = updates.get("packages/v5-web/assets/" + row["path"])
            if metadata and metadata.get("origin") == INDEPENDENT_METADATA["origin"]:
                row.update(metadata)
        plan.put_json(web_name, web)
    report.update({"compiled_input_manifest": ENGINE_INPUTS_REPORT, "compiled_input_manifest_created": False,
                   "previous_product_version": PREVIOUS_VERSION, "product_validation_passed": False})
    return plan, report


def delivery_plan(root: Path, version: str, revision: str | None,
                  compiled_manifest: Path) -> tuple[Plan, dict]:
    plan, report = BASE.delivery_plan(root, version, revision, compiled_manifest)
    integration = plan.document("source/packages/v5-recovery/integration.json")
    if integration.get("sourceArchive", {}).get("compiledInputManifest") != ENGINE_INPUTS_REPORT:
        raise ValueError("Delivery-only requires the 0.6.0 manifest sealed before compilation")
    report["compiled_input_manifest"] = ENGINE_INPUTS_REPORT
    return plan, report


def apply(plan: Plan) -> str | None:
    """Back up exact preimages and refuse concurrent edits before each replacement."""
    plan.assert_unchanged()
    if not plan.writes:
        return None
    run = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:6]
    relative = "analysis/provenance-0.6.0-preimage-" + run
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
        json.dump({"files": records, "reference_written": False}, stream, indent=2)
        stream.write("\n")
    plan.assert_unchanged()
    for name, data in sorted(plan.writes.items()):
        target = safe_file(plan.root, name)
        if target.read_bytes() != plan.observed[name]:
            raise ValueError(f"Concurrent edit preserved; preimages at {relative}: {name}")
        descriptor, temporary = tempfile.mkstemp(prefix=".provenance-060-", dir=target.parent)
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
    parser.add_argument("--include-evidence", action="append", default=[])
    parser.add_argument("--delivery-only", action="store_true")
    parser.add_argument("--compiled-inputs", type=Path)
    args = parser.parse_args()
    if args.apply and not args.frozen:
        raise ValueError("--apply requires --frozen; do not seal while owners are editing")
    include_evidence(args.include_evidence)
    registrations = json.loads(args.register_adaptations_from.read_text(encoding="utf-8-sig")) if args.register_adaptations_from else []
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
            raise ValueError("The plugin manifest and frozen lock must remain aligned")
        report["preimage_backup"] = apply(plan)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return int(args.check_only and (bool(plan.writes) or not report["dependency_alignment"]["aligned"]))


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
