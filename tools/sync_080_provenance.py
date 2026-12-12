#!/usr/bin/env python3
"""Plan the additive 0.7.0-to-0.8.0 seal without rewriting published history.

Reuse private instances of the preserved synchronizers. Default: read-only;
--apply --frozen is reserved for the coordinator after all owners freeze.
"""
from __future__ import annotations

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
VERSION, PREVIOUS_VERSION = "0.8.0", "0.7.0"
ENGINE_INPUTS_REPORT = f"analysis/release-{VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_REPORT = f"analysis/release-{PREVIOUS_VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_SHA256 = "8f4983d5f685c9b73cff4b4b4fef5ff371ac02819bc508b45ed48f82b046dc09"
BASELINE_REPORT = "analysis/release-0.8.0-baseline.json"
BASELINE_SHA256 = "a83786b180857e003030f27e0aeac892806c186f2e1ac9519eb9a4b2d8d94445"
BASELINE_DOCUMENTATION_COMMIT = "5207e8c435ad176781b51a719c1fe245b85b3cce"
BASELINE_TAG_COMMIT = "d352f0c4ef403b308da75855d0fd2e1b91a828a3"
SPEC = importlib.util.spec_from_file_location("cathorizon_080_preserved_070", ROOT / "tools/sync_070_provenance.py")
PREVIOUS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PREVIOUS)
BASE = PREVIOUS.BASE
sha, safe_file = PREVIOUS.sha, PREVIOUS.safe_file
INDEPENDENT_METADATA = PREVIOUS.INDEPENDENT_METADATA
REFERENCE_560_RELATIVE = PREVIOUS.REFERENCE_560_RELATIVE
historical_delivery_path = PREVIOUS.historical_delivery_path
reference_560_catalog = PREVIOUS.reference_560_catalog
_InheritedPlan = PREVIOUS.Plan
_check_base_versions = PREVIOUS.PREVIOUS.PREVIOUS.check_versions
_build_plan = PREVIOUS.build_plan
_delivery_plan = PREVIOUS.delivery_plan
_protect_source = PREVIOUS.protect_560_origins
_protect_web = PREVIOUS.protect_560_web_origins
INTEGRATION = "source/packages/v5-recovery/integration.json"

# All imports above are private instances; no historical tool file is edited.
for module in (PREVIOUS, PREVIOUS.PREVIOUS, PREVIOUS.PREVIOUS.PREVIOUS):
    module.VERSION = VERSION
    module.ENGINE_INPUTS_REPORT = ENGINE_INPUTS_REPORT
    if hasattr(module, "PREVIOUS_VERSION"):
        module.PREVIOUS_VERSION = PREVIOUS_VERSION
        module.PREVIOUS_INPUTS_REPORT = PREVIOUS_INPUTS_REPORT


class Plan(_InheritedPlan):
    def __init__(self, root: Path):
        super().__init__(root)
        # The inherited constructor validates receipt bytes against live rows.
        # Anchor those rows independently before a collector can plan any write.
        baseline = self.read(BASELINE_REPORT)
        if sha(baseline) != BASELINE_SHA256:
            raise ValueError("Pinned 0.7.0 history baseline identity differs")
        self.baseline = json.loads(baseline)
        snapshot = self.baseline.get("previous_integration", {})
        if (self.baseline.get("schema_version") != 1 or self.baseline.get("version") != VERSION
                or self.baseline.get("previous_product_version") != PREVIOUS_VERSION
                or self.baseline.get("published_documentation_commit") != BASELINE_DOCUMENTATION_COMMIT
                or self.baseline.get("published_tag_commit") != BASELINE_TAG_COMMIT
                or self.baseline.get("previous_compiled_manifest_sha256") != PREVIOUS_INPUTS_SHA256
                or snapshot.get("path") != INTEGRATION
                or not isinstance(snapshot.get("git_blob"), str)
                or not re.fullmatch(r"[a-f0-9]{40}", snapshot["git_blob"])):
            raise ValueError("Invalid published 0.7.0 history baseline metadata")
        PREVIOUS.identity_pair(snapshot, "sha256", "bytes")
        self.pinned_historical_delivery = self.historical_rows(self.baseline.get("deliveryInputs"))
        self.assert_historical_delivery(self.document(INTEGRATION))
        manifest = self.read(PREVIOUS_INPUTS_REPORT)
        if sha(manifest) != PREVIOUS_INPUTS_SHA256:
            raise ValueError("Preserved 0.7.0 compiled manifest identity differs")
        self.previous_sources, self.previous_web = BASE.VERIFIER.compiled_records(
            json.loads(manifest), PREVIOUS_VERSION)
        previous = self.document(INTEGRATION)
        if previous.get("version") == PREVIOUS_VERSION:
            if previous.get("sourceArchive", {}).get("compiledInputManifest") != PREVIOUS_INPUTS_REPORT:
                raise ValueError("Expected the preserved 0.7.0 compiled manifest declaration")
        elif previous.get("version") == VERSION:
            snapshot = previous.get("previousProductRelease", {})
            if (snapshot.get("version") != PREVIOUS_VERSION
                    or snapshot.get("integrationSha256") != self.baseline["previous_integration"]["sha256"]
                    or snapshot.get("compiledInputManifest") != PREVIOUS_INPUTS_REPORT
                    or snapshot.get("compiledInputManifestSha256") != sha(manifest)):
                raise ValueError("The 0.8.0 inventory must retain its exact 0.7.0 snapshot")
        else:
            raise ValueError("0.8.0 requires the preserved 0.7.0/0.8.0 integration")

    @staticmethod
    def historical_rows(rows: list[dict]) -> dict[str, dict]:
        if not isinstance(rows, list):
            raise ValueError("Historical delivery list missing from baseline comparison")
        seen, historical = set(), {}
        for row in rows:
            if not isinstance(row, dict) or not isinstance(row.get("path"), str):
                raise ValueError("Invalid delivery row in baseline comparison")
            name = row["path"]
            BASE.EXPORTER.delivery_path_parts(name)
            key = name.casefold()
            if key in seen:
                raise ValueError("Duplicate delivery path in baseline comparison")
            seen.add(key)
            if historical_delivery_path(name):
                PREVIOUS.identity_pair(row, "sha256", "bytes")
                if "localSha256" in row or "localBytes" in row:
                    PREVIOUS.identity_pair(row, "localSha256", "localBytes")
                historical[key] = row
        return historical

    def assert_historical_delivery(self, document: dict) -> None:
        actual = self.historical_rows(document.get("deliveryInputs"))
        expected = self.pinned_historical_delivery
        if actual.keys() != expected.keys():
            raise ValueError("Historical delivery paths differ from pinned baseline: "
                             f"missing={len(expected.keys() - actual.keys())}, "
                             f"added={len(actual.keys() - expected.keys())}")
        for name, row in expected.items():
            # JSON comparison preserves types (True must not compare equal to 1)
            # and checks every published metadata field, including path casing.
            if json.dumps(actual[name], sort_keys=True) != json.dumps(row, sort_keys=True):
                raise ValueError(f"Historical delivery metadata differs from pinned baseline: {row['path']}")

    def put(self, name: str, data: bytes) -> None:
        if name == BASELINE_REPORT and data != self.read(name):
            raise ValueError("Pinned history baseline cannot be rewritten by the seal")
        if name == INTEGRATION:
            self.assert_historical_delivery(json.loads(data))
        if name in {ENGINE_INPUTS_REPORT, PREVIOUS_INPUTS_REPORT} and data != self.read(name):
            raise ValueError("Compiled input manifests cannot be rewritten by the seal")
        super().put(name, data)

    def put_json(self, name: str, data: dict) -> None:
        if name == INTEGRATION:
            previous = self.document(name)
            data.setdefault("sourceArchive", {})["compiledInputManifest"] = ENGINE_INPUTS_REPORT
            if previous.get("version") == PREVIOUS_VERSION:
                history = data.setdefault("historicalProductReleases", [])
                old = previous.get("previousProductRelease")
                if old and old not in history:
                    history.append(old)
                data["previousProductRelease"] = {
                    "version": PREVIOUS_VERSION, "buildRevision": previous.get("buildRevision"),
                    "integrationSha256": self.baseline["previous_integration"]["sha256"],
                    "compiledInputManifest": PREVIOUS_INPUTS_REPORT,
                    "compiledInputManifestSha256": sha(self.read(PREVIOUS_INPUTS_REPORT)),
                    "evidenceScope": "Historical 0.7.0 artifacts and validation; not proof of 0.8.0 changes",
                }
        # Skip only the 0.7.0-specific snapshot writer; preserve the shared writer.
        super(_InheritedPlan, self).put_json(name, data)


def check_versions(plan: Plan, version: str) -> None:
    if version != VERSION:
        raise ValueError("sync_080_provenance.py only seals product version 0.8.0")
    _check_base_versions(plan, version)
    builder = plan.read("source/packages/cli/script/v5-web-assets.ts").decode("utf-8")
    if not re.search(r'process\.env\.OPENCODE_VERSION \?\? "0\.8\.0"', builder):
        raise ValueError("The standalone V5 builder must use product version 0.8.0")


def inherited_identity(plan: Plan, source: str, data: bytes, row: dict, *, web: bool = False) -> bool:
    if type(row.get("bytes")) is not int or (row.get("sha256"), row["bytes"]) != (sha(data), len(data)):
        return False
    captured = {item["path"]: item for item in plan.previous_sources + plan.previous_web}
    previous = captured.get(source)
    if previous is None:
        # Exact inventoried tests/docs outside the old compiled graph retain the
        # 0.7.0 inheritance rule. Web MIT inheritance also needs compiled proof.
        return not web
    return (previous["sha256"], previous["bytes"]) == (sha(data), len(data))


def authorship_evidence(plan: Plan, source: str, data: bytes, evidence: dict) -> dict:
    if not isinstance(evidence, dict) or not isinstance(evidence.get("path"), str):
        raise ValueError(f"Independent authorship evidence required: {source}")
    name = evidence["path"]
    BASE.EXPORTER.delivery_path_parts(name)
    match = re.fullmatch(r"analysis/release-(\d+\.\d+\.\d+)-[A-Za-z0-9._-]+\.json", name)
    if not match or name in {ENGINE_INPUTS_REPORT, "analysis/release-0.8.0-team.json"}:
        raise ValueError("Independent authorship evidence must be a public versioned root JSON report")
    historical = match[1] != VERSION
    if historical:
        old = next((row for row in plan.document(INTEGRATION)["manualAdaptations"]
                    if row["path"] == source), {})
        if source.startswith("packages/v5-web/assets/"):
            relative = source.removeprefix("packages/v5-web/assets/")
            old = next((row for row in plan.document("source/packages/v5-web/provenance.json")["files"]
                        if row["path"] == relative), old)
        if (tuple(map(int, match[1].split("."))) >= tuple(map(int, VERSION.split(".")))
                or old.get("authorshipEvidence") != evidence
                or not inherited_identity(plan, source, data, old, web=source.startswith("packages/v5-web/assets/"))):
            raise ValueError(f"New or edited independent source requires exact 0.8.0 authorship evidence: {source}")
    raw = plan.read(name)
    public = BASE.EXPORTER.public_report_content(name, raw, root=plan.root)
    if (sha(raw) not in {evidence.get("sha256"), evidence.get("localSha256")}
            or "localSha256" in evidence and sha(public) != evidence.get("sha256")):
        raise ValueError("Independent authorship evidence hash differs")
    if "localSha256" in evidence or "localBytes" in evidence:
        PREVIOUS.identity_pair(evidence, "localSha256", "localBytes")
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
    if historical:
        return dict(evidence)
    return {"path": name, "sha256": sha(public), "bytes": len(public),
            "localSha256": evidence.get("localSha256", sha(raw)), "localBytes": evidence.get("localBytes", len(raw))}


def check_independent_changes(plan: Plan, rows: list[dict], catalog: dict,
                              registrations: list[dict], *, web: bool = False) -> None:
    previous = plan.document("source/packages/v5-web/provenance.json" if web else INTEGRATION)
    old_rows = {row["path"]: row for row in previous["files" if web else "manualAdaptations"]}
    registered = {row["path"].removeprefix("source/"): row for row in registrations}
    for row in rows:
        name = "packages/v5-web/assets/" + row["path"] if web else row["path"]
        registration = registered.get(name, {})
        reason = registration.get("reason", "") if web else row.get("reason", "")
        data = plan.read("source/" + name)
        if (str(reason).startswith(PREVIOUS.DERIVED_REASON)
                or (sha(data), len(data)) in catalog["identities"] or name.casefold() in catalog["paths"]):
            continue  # The inherited recovered/derived guard has precedence over MIT.
        if row.get("license") != "MIT" and row.get("origin") != INDEPENDENT_METADATA["origin"] and "origin" not in registration:
            continue
        old = old_rows.get(row["path"], {})
        exact = inherited_identity(plan, name, data, old, web=web) and all(
            row.get(key) == old.get(key) for key in ("license", "origin", "licenseFile", "authorshipEvidence"))
        if not exact or "authorshipEvidence" in registration:
            authorship_evidence(plan, name, data, registration.get("authorshipEvidence", row.get("authorshipEvidence")))


def protect_560_origins(plan: Plan, integration: dict, catalog: dict, registrations: list[dict]) -> set[str]:
    check_independent_changes(plan, integration["manualAdaptations"], catalog, registrations)
    return _protect_source(plan, integration, catalog, registrations)


def protect_560_web_origins(plan: Plan, web: dict, catalog: dict, registrations: list[dict]) -> set[str]:
    check_independent_changes(plan, web["files"], catalog, registrations, web=True)
    return _protect_web(plan, web, catalog, registrations)


def include_evidence(names: list[str]) -> None:
    for name in names:
        BASE.EXPORTER.delivery_path_parts(name)
        if (not re.fullmatch(r"analysis/release-0\.8\.0-[A-Za-z0-9._-]+\.(?:json|md)", name)
                or name in {ENGINE_INPUTS_REPORT, "analysis/release-0.8.0-team.json"}):
            raise ValueError("Select a stable root 0.8.0 report, excluding team and the compiled manifest")
    for name in names:
        BASE.DELIVERY_INPUTS[name] = "Completed 0.8.0 evidence selected by the coordinator; retain scope and failures"


def build_plan(root: Path, reference: Path, version: str, revision: str | None,
               registrations: list[dict], *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    plan, report = _build_plan(root, reference, version, revision, registrations, new_reference=new_reference)
    report.update(previous_product_version=PREVIOUS_VERSION, previous_compiled_manifest_sha256=PREVIOUS_INPUTS_SHA256,
                  previous_source_inputs=len(plan.previous_sources), previous_web_inputs=len(plan.previous_web),
                  historical_baseline_sha256=BASELINE_SHA256,
                  baseline_previous_integration_sha256=plan.baseline["previous_integration"]["sha256"])
    return plan, report


def delivery_plan(root: Path, version: str, revision: str | None, compiled_manifest: Path,
                  *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    plan, report = _delivery_plan(root, version, revision, compiled_manifest, new_reference=new_reference)
    report.update(previous_product_version=PREVIOUS_VERSION, previous_compiled_manifest_sha256=PREVIOUS_INPUTS_SHA256,
                  historical_baseline_sha256=BASELINE_SHA256,
                  baseline_previous_integration_sha256=plan.baseline["previous_integration"]["sha256"])
    return plan, report


def apply(plan: Plan) -> str | None:
    plan.assert_unchanged()
    if not plan.writes:
        return None
    relative = "analysis/provenance-0.8.0-preimage-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:6]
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
        descriptor, temporary = tempfile.mkstemp(prefix=".provenance-080-", dir=target.parent)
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


for module in (PREVIOUS, PREVIOUS.PREVIOUS, BASE):
    module.Plan = Plan
    module.check_versions = check_versions
PREVIOUS.authorship_evidence = authorship_evidence
PREVIOUS.protect_560_origins = protect_560_origins
PREVIOUS.protect_560_web_origins = protect_560_web_origins
PREVIOUS.include_evidence = include_evidence
PREVIOUS.build_plan = build_plan
PREVIOUS.delivery_plan = delivery_plan
PREVIOUS.apply = apply
PREVIOUS.__doc__ = __doc__
BASE.DELIVERY_INPUTS.update({
    "tools/sync_080_provenance.py": "Additive 0.7.0-to-0.8.0 provenance and immutable historical evidence",
    "tools/test_080_provenance.py": "Small isolated 0.8.0 history, authorship and compiled-input regression fixtures",
})
BASE.OPTIONAL_EVIDENCE.update({
    "analysis/version-0.8.0-validation.md": "0.8.0 validation evidence with its own limitations",
    "analysis/release-0.8.0-release-notes.md": "0.8.0 changes and explicit limits",
})
main = PREVIOUS.main


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
