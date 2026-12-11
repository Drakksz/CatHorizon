#!/usr/bin/env python3
"""Seal 0.7.0 as an additive update over the preserved 0.6.0 recovery tree.

The original 5.0.1 module origins remain historical. New 5.6.0 behavior is
adapted into editable modules and described by separately selected evidence.
Read-only unless --apply --frozen is supplied after source owners freeze.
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
VERSION, PREVIOUS_VERSION = "0.7.0", "0.6.0"
ENGINE_INPUTS_REPORT = f"analysis/release-{VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_REPORT = f"analysis/release-{PREVIOUS_VERSION}-engine-inputs.json"
SPEC = importlib.util.spec_from_file_location("cathorizon_070_preserved_060", ROOT / "tools/sync_060_provenance.py")
PREVIOUS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PREVIOUS)
BASE = PREVIOUS.BASE
sha, safe_file = PREVIOUS.sha, PREVIOUS.safe_file
INDEPENDENT_METADATA = PREVIOUS.INDEPENDENT_METADATA
REFERENCE_560_SEAL_SHA256 = "0da8e08ce7d18c44bdcf4a5ee529297af0b0827da40e2fec3d171551e837515a"
REFERENCE_560_ENGINE_SHA256 = "4148af9e929976586c9cb7fc6ec8d3261d1dc5ea21f479dd99693cb1129bc28c"
REFERENCE_560_RELATIVE = Path("updates/20261211-reference")
SHA256_PATTERN = re.compile(r"[a-f0-9]{64}\Z", re.ASCII)
DERIVED_REASON = "5.6.0 adaptation:"


def historical_delivery_path(name: str) -> bool:
    """Only explicit older product versions are immutable; shared tools/docs evolve."""
    if not name.startswith(("analysis/", "tools/")):
        return False
    current = tuple(map(int, VERSION.split(".")))
    versions = [tuple(map(int, item)) for item in re.findall(
        r"(?<![0-9.])([0-9]+)\.([0-9]+)\.([0-9]+)(?=$|[-_/.])", name)]
    if name.startswith("tools/"):
        versions.extend(tuple(map(int, item)) for item in re.findall(
            r"(?:^|[_-])([0-9])([0-9])([0-9])(?=[_.-]|$)", Path(name).name))
    return any(version < current for version in versions)


def identity_pair(row: dict, digest_key: str, size_key: str) -> tuple[str, int]:
    digest, size = row.get(digest_key), row.get(size_key)
    if (not isinstance(digest, str) or not SHA256_PATTERN.fullmatch(digest)
            or type(size) is not int or size < 0):
        raise ValueError("Invalid preserved hash/size metadata")
    return digest, size

# The imported synchronizers are private module instances. Their files and the
# already published 0.6.0 manifest remain unchanged.
PREVIOUS.VERSION = VERSION
PREVIOUS.PREVIOUS_VERSION = PREVIOUS_VERSION
PREVIOUS.ENGINE_INPUTS_REPORT = ENGINE_INPUTS_REPORT
PREVIOUS.PREVIOUS_INPUTS_REPORT = PREVIOUS_INPUTS_REPORT
PREVIOUS.PREVIOUS.VERSION = VERSION
PREVIOUS.PREVIOUS.ENGINE_INPUTS_REPORT = ENGINE_INPUTS_REPORT


class Plan(PREVIOUS.PREVIOUS.Plan):
    def __init__(self, root: Path):
        super().__init__(root)
        self.reference_observed: dict[Path, bytes] = {}
        self.historical_delivery: dict[str, dict] = {}
        previous = self.document("source/packages/v5-recovery/integration.json")
        seen = set()
        for row in previous.get("deliveryInputs", []):
            name = row["path"]
            BASE.EXPORTER.delivery_path_parts(name)
            if name.casefold() in seen:
                raise ValueError("Duplicate previous delivery input")
            seen.add(name.casefold())
            if not historical_delivery_path(name):
                continue
            data = self.read(name)
            public_pair = identity_pair(row, "sha256", "bytes")
            local_pair = identity_pair(row, "localSha256", "localBytes") if (
                "localSha256" in row or "localBytes" in row) else public_pair
            exported = BASE.EXPORTER.public_report_content(name, data, root=self.root)
            if ((sha(data), len(data)) not in {public_pair, local_pair}
                    or (sha(exported), len(exported)) != public_pair):
                raise ValueError(f"Historical delivery input changed; preserve the published record: {name}")
            self.historical_delivery[name.casefold()] = dict(row)

    def put(self, name: str, data: bytes) -> None:
        if historical_delivery_path(name) and data != self.read(name):
            raise ValueError(f"Historical delivery input cannot be rewritten: {name}")
        super().put(name, data)

    def assert_unchanged(self) -> None:
        super().assert_unchanged()
        for target, data in self.reference_observed.items():
            if safe_file(target.parent, target.name).read_bytes() != data:
                raise ValueError("New reference index changed after planning")

    def put_json(self, name: str, data: dict) -> None:
        if name == "source/packages/v5-recovery/integration.json":
            previous = self.document(name)
            data.setdefault("sourceArchive", {})["compiledInputManifest"] = ENGINE_INPUTS_REPORT
            if previous.get("version") == PREVIOUS_VERSION:
                manifest = previous.get("sourceArchive", {}).get("compiledInputManifest")
                if manifest != PREVIOUS_INPUTS_REPORT:
                    raise ValueError("Expected the preserved 0.6.0 compiled manifest")
                history = data.setdefault("historicalProductReleases", [])
                old = previous.get("previousProductRelease")
                if old and old not in history:
                    history.append(old)
                data["previousProductRelease"] = {
                    "version": PREVIOUS_VERSION, "buildRevision": previous.get("buildRevision"),
                    "integrationSha256": sha(self.read(name)), "compiledInputManifest": manifest,
                    "compiledInputManifestSha256": sha(self.read(manifest)),
                    "evidenceScope": "Historical 0.6.0 artifacts and validation; not proof of 0.7.0 changes",
                }
        super().put_json(name, data)


def check_versions(plan: Plan, version: str) -> None:
    if version != VERSION:
        raise ValueError("sync_070_provenance.py only seals product version 0.7.0")
    PREVIOUS.PREVIOUS.check_versions(plan, version)
    builder = plan.read("source/packages/cli/script/v5-web-assets.ts").decode("utf-8")
    if not re.search(r'process\.env\.OPENCODE_VERSION \?\? "0\.7\.0"', builder):
        raise ValueError("The standalone V5 builder must use product version 0.7.0")


BASE.Plan = Plan
BASE.check_versions = check_versions
PREVIOUS.check_versions = check_versions
BASE.DELIVERY_INPUTS.update({
    "tools/sync_070_provenance.py": "Additive 0.6.0-to-0.7.0 provenance with unchanged historical origins",
    "tools/test_070_provenance.py": "Historical manifest, licensing and compiled-input preservation counterexamples",
    "tools/check_070_product.py": "Compiled 0.7.0 route, authentication and asset contracts using a private Job/profile",
    "tools/check_070_session_runtime.py": "Fresh exact-engine session/SSE and token regressions",
    "tools/run_070_installed_ui.py": "Actual installed WebView2 proof for the new host/engine identities",
    "tools/test_070_composer_motion.cjs": "Isolated composer animation lifecycle contracts; no reference code execution",
    "tools/check_070_pc.py": "Coordinator-owned Windows PC permission and bounded-window fixture runner",
    "tools/check_070_pc.ts": "Bounded Windows PC action fixtures; no global input or clipboard contract",
})
BASE.OPTIONAL_EVIDENCE.update({
    "analysis/version-0.7.0-validation.md": "New release evidence with explicit runtime limitations",
    "analysis/release-0.7.0-release-notes.md": "Changes and scope of the new release",
})

# The inherited collector also handles paths selected by BASE. Keep verified old
# records byte-identical in meaning instead of minting new hashes/reasons for them.
previous_delivery_records = BASE.delivery_records


def delivery_records(plan: Plan) -> list[dict]:
    return [dict(plan.historical_delivery.get(row["path"].casefold(), row))
            for row in previous_delivery_records(plan)]


BASE.delivery_records = delivery_records


def reference_560_catalog(directory: Path) -> dict:
    directory = directory.absolute()
    observed = {}

    def read(name):
        target = safe_file(directory, name)
        data = target.read_bytes()
        observed[target] = data
        return data

    seal_data = read("delivery-manifest.json")
    if sha(seal_data) != REFERENCE_560_SEAL_SHA256:
        raise ValueError("New 5.6.0 reference seal differs from the reviewed delivery")
    seal = json.loads(seal_data)
    if (seal.get("schema_version") != 1 or seal.get("reference_version") != "5.6.0"
            or seal.get("algorithm") != "sha256" or not isinstance(seal.get("files"), list)
            or seal.get("file_count") != len(seal["files"])):
        raise ValueError("Invalid 5.6.0 reference inventory")
    index = {}
    for row in seal["files"]:
        name = row["path"]
        # Use the same canonical path validation as source registrations, without
        # opening any product, credential, binary or complete reference tree.
        PREVIOUS.PREVIOUS.normalize_registrations([{"path": name, "reason": "inventory"}])
        if name.casefold() in index:
            raise ValueError("Duplicate 5.6.0 reference inventory path")
        identity_pair(row, "sha256", "bytes")
        index[name.casefold()] = row

    def member(name, digest, size=None):
        row = index.get(name.casefold())
        if (row is None or row["path"] != name or row["sha256"] != digest
                or size is not None and row["bytes"] != size):
            raise ValueError("5.6.0 origin/hash differs from the sealed inventory")
        return row

    def document(name):
        data = read(name)
        member(name, sha(data), len(data))
        return json.loads(data)

    assembly = document("source/current-recovery/assembly.json")
    structural = document("analysis/rea/structural-index.json")
    if (assembly.get("schema_version") != 1 or assembly.get("reference_product_version") != "5.6.0"
            or assembly.get("original_ts_tsx_sources_recovered") != 0
            or structural.get("engine_sha256") != REFERENCE_560_ENGINE_SHA256
            or structural.get("original_bun_source_maps") != 0
            or structural.get("original_typescript_recovered") is not False):
        raise ValueError("5.6.0 generated/derived source origins are invalid")
    for row in assembly["files"]:
        if row.get("origin") not in {"current_generated_javascript", "current_stored_resource"}:
            raise ValueError("Unrecognized 5.6.0 recovered origin")
        member("source/" + row["path"], row["sha256"], row["size"])
        member(row["source_path"], row["sha256"], row["size"])
    for row in structural["modules"]:
        member(row["original_js_path"], row["original_sha256"])
        for key in ("derived_js", "derived_map"):
            if key in row:
                output = row[key]
                member(output["path"], output["sha256"], output["size"])
    prefixes = ("raw/generated-js/", "raw/structural-js/", "raw/stored/", "raw/vfs/",
                "raw/web-assets/", "raw/resources/", "source/vfs/", "source/web-assets/")
    recovered = [row for row in index.values() if row["path"].startswith(prefixes)]
    return {"identities": {(row["sha256"], row["bytes"]) for row in recovered},
            "paths": {row["path"].removeprefix("source/").casefold() for row in recovered},
            "observed": observed, "seal_sha256": sha(seal_data)}


def authorship_evidence(plan: Plan, source: str, data: bytes, evidence: dict) -> dict:
    if (not isinstance(evidence, dict) or not isinstance(evidence.get("path"), str)
            or not isinstance(evidence.get("sha256"), str)):
        raise ValueError(f"Independent authorship evidence required: {source}")
    name = evidence["path"]
    BASE.EXPORTER.delivery_path_parts(name)
    if not re.fullmatch(r"analysis/release-0\.7\.0-[A-Za-z0-9._-]+\.json", name):
        raise ValueError("Independent authorship evidence must be a public 0.7.0 JSON report")
    raw = plan.read(name)
    public = BASE.EXPORTER.public_report_content(name, raw, root=plan.root)
    if (sha(raw) not in {evidence["sha256"], evidence.get("localSha256")}
            or "localSha256" in evidence and sha(public) != evidence["sha256"]):
        raise ValueError("Independent authorship evidence hash differs")
    if "localSha256" in evidence or "localBytes" in evidence:
        identity_pair(evidence, "localSha256", "localBytes")
    document = json.loads(raw)
    records = document.get("records")
    matches = [row for row in records if isinstance(row, dict) and row.get("path") == source] if isinstance(records, list) else []
    if document.get("schema_version") != 1 or len(matches) != 1:
        raise ValueError("Independent authorship evidence lacks one exact source record")
    row = matches[0]
    if (any(row.get(key) != value for key, value in INDEPENDENT_METADATA.items())
            or row.get("sha256") != sha(data) or row.get("recoveredCodeCopied") is not False
            or row.get("sourceRepresentation") != "independently_authored_source"
            or not isinstance(row.get("basis"), str) or not row["basis"].strip()):
        raise ValueError("Independent authorship evidence conflicts with source identity/origin")
    return {"path": name, "sha256": sha(public), "bytes": len(public),
            "localSha256": evidence.get("localSha256", sha(raw)),
            "localBytes": evidence.get("localBytes", len(raw))}


def protect_560_origins(plan: Plan, integration: dict, catalog: dict,
                        registrations: list[dict]) -> set[str]:
    registered = {row["path"].removeprefix("source/"): row for row in registrations}
    previous = plan.document("source/packages/v5-recovery/integration.json")
    # Old independently authored inputs remain eligible without a new claim. A
    # newly registered file needs evidence tied to its exact final bytes.
    sources, assets = BASE.VERIFIER.compiled_records(plan.document(PREVIOUS_INPUTS_REPORT), PREVIOUS_VERSION)
    old_paths = {row["path"].casefold() for row in sources + assets}
    old_paths.update(name.casefold() for name in previous.get("independentSources", {}).get("files", []))
    old_rows = {row["path"]: row for row in previous["manualAdaptations"]}
    evidence_names = set()
    for row in integration["manualAdaptations"]:
        name = row["path"]
        registration = registered.get(name, {})
        data = plan.read("source/" + name)
        copied = (sha(data), len(data)) in catalog["identities"] or name.casefold() in catalog["paths"]
        derived = str(row.get("reason", "")).startswith(DERIVED_REASON)
        independent = row.get("license") == "MIT" or row.get("origin") == INDEPENDENT_METADATA["origin"] or "origin" in registration
        if "origin" in registration and (copied or derived):
            raise ValueError(f"Cannot reclassify recovered/derived 5.6.0 material as independent MIT: {name}")
        if copied or derived:
            row.update(license="NOASSERTION", origin="cathorizon_adaptation_of_recovered_source",
                       additionalReferenceVersion="5.6.0",
                       additionalReferenceEvidence="analysis/release-0.7.0-reference-plan.json",
                       sourceRepresentation="adapted_generated_or_structural_javascript_not_original_typescript")
            row.pop("licenseFile", None)
            row.pop("authorshipEvidence", None)
        elif independent:
            inherited = old_rows.get(name, {})
            # Historical tests and documentation may be inventoried without being
            # compiled or part of the browser adapter. Their exact recorded bytes
            # establish inheritance; edited uncaptured files still need evidence.
            exact_inventoried_bytes = (type(inherited.get("bytes")) is int
                                      and inherited["bytes"] == len(data)
                                      and inherited.get("sha256") == sha(data))
            old_independent = (name.casefold() in old_paths or exact_inventoried_bytes) and all(
                inherited.get(key) == value for key, value in INDEPENDENT_METADATA.items())
            evidence = registration.get("authorshipEvidence", row.get("authorshipEvidence"))
            if not old_independent or evidence is not None:
                row["authorshipEvidence"] = authorship_evidence(plan, name, data, evidence)
                evidence_names.add(row["authorshipEvidence"]["path"])
    return evidence_names


def protect_560_web_origins(plan: Plan, web: dict, catalog: dict, registrations: list[dict]) -> set[str]:
    previous = plan.document("source/packages/v5-web/provenance.json")
    old_rows = {row["path"]: row for row in previous["files"]}
    _, captured_web = BASE.VERIFIER.compiled_records(plan.document(PREVIOUS_INPUTS_REPORT), PREVIOUS_VERSION)
    captured_by_path = {row["path"].casefold(): row for row in captured_web}
    old_paths = set(captured_by_path)
    registered = {row["path"].removeprefix("source/"): row for row in registrations}
    evidence_names = set()
    for row in web["files"]:
        name = "packages/v5-web/assets/" + row["path"]
        registration = registered.get(name, {})
        derived = str(registration.get("reason", "")).startswith(DERIVED_REASON)
        if row.get("license") != "MIT" and row.get("origin") != INDEPENDENT_METADATA["origin"] and not derived:
            continue
        data = plan.read("source/" + name)
        copied = (sha(data), len(data)) in catalog["identities"] or name.casefold() in catalog["paths"]
        if "origin" in registration and (copied or derived):
            raise ValueError(f"Cannot reclassify recovered/derived 5.6.0 web material as independent MIT: {name}")
        if copied or derived:
            row.update(license="NOASSERTION", origin="cathorizon_adaptation_of_recovered_source",
                       additionalReferenceVersion="5.6.0",
                       sourceRepresentation="adapted_generated_web_asset_not_original_tsx")
            row.pop("licenseFile", None)
            row.pop("authorshipEvidence", None)
        elif row.get("license") == "MIT" or row.get("origin") == INDEPENDENT_METADATA["origin"] or "origin" in registration:
            inherited = old_rows.get(row["path"], {})
            evidence = registration.get("authorshipEvidence", row.get("authorshipEvidence"))
            old_independent = name.casefold() in old_paths and all(
                inherited.get(key) == value for key, value in INDEPENDENT_METADATA.items())
            # Older own MIT assets predate the canonical independent metadata.
            # Inherit their existing attribution only when both historical
            # inventories bind the exact current bytes, without minting a claim.
            captured = captured_by_path.get(name.casefold(), {})
            exact_legacy_mit = (inherited.get("license") == "MIT"
                                and type(inherited.get("bytes")) is int
                                and type(captured.get("bytes")) is int
                                and inherited["bytes"] == captured["bytes"] == len(data)
                                and inherited.get("sha256") == captured.get("sha256") == sha(data)
                                and all(row.get(key) == inherited.get(key)
                                        for key in ("license", "origin", "transformation", "licenseFile")))
            if not (old_independent or exact_legacy_mit) or evidence is not None:
                row["authorshipEvidence"] = authorship_evidence(plan, name, data, evidence)
                evidence_names.add(row["authorshipEvidence"]["path"])
    return evidence_names


def include_evidence(names: list[str]) -> None:
    for name in names:
        BASE.EXPORTER.delivery_path_parts(name)
        if (not re.fullmatch(r"analysis/release-0\.7\.0-[A-Za-z0-9._-]+\.(?:json|md)", name)
                or name in {ENGINE_INPUTS_REPORT, "analysis/release-0.7.0-team.json"}):
            raise ValueError("Select a stable root 0.7.0 report, excluding team and the compiled manifest")
    for name in names:
        BASE.DELIVERY_INPUTS[name] = "Completed 0.7.0 evidence selected by the coordinator"


def build_plan(root: Path, reference: Path, version: str, revision: str | None,
               registrations: list[dict], *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    # Check history before inherited BASE collectors can refresh any selected row.
    before = Plan(root)
    catalog = reference_560_catalog(new_reference or reference / REFERENCE_560_RELATIVE)
    PREVIOUS.PREVIOUS.normalize_registrations(registrations)
    plan, report = PREVIOUS.build_plan(root, reference, version, revision, registrations)
    # Keep the old module origins and attach the new derivation explicitly. A
    # recovered behavior port does not become independently licensed by renaming.
    name = "source/packages/v5-recovery/integration.json"
    integration = json.loads(plan.effective(name))
    evidence_names = protect_560_origins(plan, integration, catalog, registrations)
    web_name = "source/packages/v5-web/provenance.json"
    web = json.loads(plan.effective(web_name))
    evidence_names.update(protect_560_web_origins(plan, web, catalog, registrations))
    delivery_paths = {row["path"] for row in integration["deliveryInputs"]}
    for evidence in sorted(evidence_names - delivery_paths):
        data = plan.read(evidence)
        public = BASE.EXPORTER.public_report_content(evidence, data, root=root)
        integration["deliveryInputs"].append({"path": evidence, "sha256": sha(public), "bytes": len(public),
            "localSha256": sha(data), "localBytes": len(data), "publicReportSanitized": public != data,
            "reason": "Exact-source independent authorship evidence; not a recovered-source license"})
        integration["sourceArchive"]["requiredInputFiles"] += 1
        report["required_inputs"] += 1
    integration["deliveryInputs"].sort(key=lambda row: row["path"])
    plan.put_json(name, integration)
    # Keep web licensing consistent when copied/derived UI material is registered.
    adaptations = {row["path"]: row for row in integration["manualAdaptations"]}
    for row in web["files"]:
        adaptation = adaptations.get("packages/v5-web/assets/" + row["path"], {})
        if adaptation.get("additionalReferenceVersion") == "5.6.0" and adaptation.get("license") == "NOASSERTION":
            row.update(license="NOASSERTION", additionalReferenceVersion="5.6.0",
                       sourceRepresentation="adapted_generated_web_asset_not_original_tsx")
            if row.get("origin") == INDEPENDENT_METADATA["origin"]:
                row["origin"] = "cathorizon_adaptation_of_recovered_source"
            row.pop("licenseFile", None)
    plan.put_json(web_name, web)
    plan.reference_observed.update(catalog["observed"])
    for observed_name, data in before.observed.items():
        if plan.read(observed_name) != data:
            raise ValueError("Historical inputs changed during full planning")
    report.update(historical_delivery_inputs_verified=len(plan.historical_delivery),
                  new_reference_seal_sha256=catalog["seal_sha256"],
                  delivery_inputs=len(integration["deliveryInputs"]), planned_writes=sorted(plan.writes))
    return plan, report


def delivery_plan(root: Path, version: str, revision: str | None, compiled_manifest: Path,
                  *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    before = Plan(root)
    catalog = reference_560_catalog(new_reference or root.parent / "gambiarra source" / REFERENCE_560_RELATIVE)
    integration = before.document("source/packages/v5-recovery/integration.json")
    web = before.document("source/packages/v5-web/provenance.json")
    original = json.dumps(integration, sort_keys=True)
    original_web = json.dumps(web, sort_keys=True)
    protect_560_origins(before, integration, catalog, [])
    protect_560_web_origins(before, web, catalog, [])
    if json.dumps(integration, sort_keys=True) != original or json.dumps(web, sort_keys=True) != original_web:
        raise ValueError("5.6.0 source provenance changed after compilation; rebuild required")
    plan, report = PREVIOUS.delivery_plan(root, version, revision, compiled_manifest)
    for name, data in before.observed.items():
        if plan.read(name) != data:
            raise ValueError("Historical inputs changed during delivery planning")
    plan.reference_observed.update(catalog["observed"])
    report.update(historical_delivery_inputs_verified=len(plan.historical_delivery),
                  new_reference_seal_sha256=catalog["seal_sha256"])
    return plan, report


def apply(plan: Plan) -> str | None:
    plan.assert_unchanged()
    if not plan.writes:
        return None
    relative = "analysis/provenance-0.7.0-preimage-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:6]
    backup = plan.root / relative
    backup.mkdir(parents=True, exist_ok=False)
    records = []
    for name in sorted(plan.writes):
        target = backup / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(plan.observed[name])
        records.append({"path": name, "size": len(plan.observed[name]), "sha256": sha(plan.observed[name])})
    (backup / "preimages.json").write_text(json.dumps({"files": records, "reference_written": False}, indent=2) + "\n", encoding="utf-8")
    plan.assert_unchanged()
    for name, content in sorted(plan.writes.items()):
        target = safe_file(plan.root, name)
        if target.read_bytes() != plan.observed[name]:
            raise ValueError(f"Concurrent edit preserved; preimages at {relative}: {name}")
        descriptor, temporary = tempfile.mkstemp(prefix=".provenance-070-", dir=target.parent)
        try:
            with os.fdopen(descriptor, "wb") as stream:
                stream.write(content)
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
    for action in ("dry-run", "check-only", "apply"):
        mode.add_argument("--" + action, action="store_true")
    parser.add_argument("--frozen", action="store_true")
    parser.add_argument("--version", default=VERSION, choices=[VERSION])
    parser.add_argument("--build-revision")
    parser.add_argument("--reference", type=Path, default=ROOT.parent / "gambiarra source")
    parser.add_argument("--new-reference", type=Path,
                        help="Read-only sealed 5.6.0 root; defaults to <reference>/updates/20261211-reference")
    parser.add_argument("--register-adaptations-from", type=Path)
    parser.add_argument("--include-evidence", action="append", default=[])
    parser.add_argument("--delivery-only", action="store_true")
    parser.add_argument("--compiled-inputs", type=Path)
    args = parser.parse_args()
    if args.apply and not args.frozen:
        raise ValueError("--apply requires --frozen")
    include_evidence(args.include_evidence)
    registrations = json.loads(args.register_adaptations_from.read_bytes()) if args.register_adaptations_from else []
    if args.delivery_only:
        if not args.compiled_inputs or registrations:
            raise ValueError("Delivery-only requires compiled inputs and forbids new source registrations")
        plan, report = delivery_plan(ROOT, args.version, args.build_revision, args.compiled_inputs,
                                    new_reference=args.new_reference or args.reference / REFERENCE_560_RELATIVE)
    else:
        if args.compiled_inputs:
            raise ValueError("--compiled-inputs requires --delivery-only")
        plan, report = build_plan(ROOT, args.reference.resolve(), args.version, args.build_revision, registrations,
                                 new_reference=args.new_reference)
    report.update(mode="apply" if args.apply else "check-only" if args.check_only else "dry-run",
                  previous_product_version=PREVIOUS_VERSION,
                  historical_recovery_origin="5.0.1-recovered.2; new 5.6.0 adaptations have separate evidence")
    if args.apply:
        if not report["dependency_alignment"]["aligned"]:
            raise ValueError("Frozen plugin dependencies differ")
        report["preimage_backup"] = apply(plan)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return int(args.check_only and (bool(plan.writes) or not report["dependency_alignment"]["aligned"]))


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
