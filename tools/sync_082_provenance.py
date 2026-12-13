#!/usr/bin/env python3
"""Plan the additive 0.8.1-to-0.8.2 seal without rewriting published history.

Reuse private instances of the preserved synchronizers (sync_070 -> sync_060 ->
sync_040 -> sync_030) to support full edits across recovered sourceModules,
v5-web assets (NOASSERTION and MIT with authorshipEvidence), independent MIT
browser-external sources, shared tools and versioned 0.8.2 evidence.

Default: read-only; --apply --frozen is reserved for the coordinator after all
owners freeze.
"""
from __future__ import annotations

import copy
from datetime import datetime, timezone
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import uuid

sys.dont_write_bytecode = True

ROOT = Path(__file__).resolve().parents[1]
VERSION, PREVIOUS_VERSION = "0.8.2", "0.8.1"
ENGINE_INPUTS_REPORT = f"analysis/release-{VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_REPORT = f"analysis/release-{PREVIOUS_VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_SHA256 = "ed8a0d7d3ec24491cf9a703b29859ab78aaca16d92b28bf78d1787c4bc181cbb"
BASELINE_REPORT = "analysis/release-0.8.2-baseline.json"
BASELINE_SHA256 = "ad66ad02427a9ea7fd00ebe2b629003cc85a40232574c9a07e5ed4cd7359f93b"
BASELINE_DOCUMENTATION_COMMIT = "1dfae2a239c0df178e7881eb2ae14d8adb3352a8"
BASELINE_TAG_COMMIT = "8176a4a12ffc2480d81df29c5d83625c2fef37d0"
PUBLISHED_DOCS_REPORT = "analysis/release-0.8.1-docs-published.json"
PUBLISHED_DOCS_SHA256 = "e195d100b8174ae2df93ce259d4ebdb4f8c4dbea4f19d6670f74d7e49eeddae4"
BRANCH_DOCUMENTS = (
    "analysis/version-0.8.1-validation.md",
    "analysis/release-0.8.1-release-notes.md",
)
FROZEN_HELPERS = {
    "tools/sync_030_provenance.py": "45591aec7a729544b155206ed9c224c805dabe06e692fa19889268cc7fcc0fca",
    "tools/sync_070_provenance.py": "b007b92d293c3aa27dc8dd8ae0d9af6143c28ac6ce1f5eeecb90e6bb0449acbc",
    "tools/sync_080_provenance.py": "89d7f68618bd6abeb4ddbfc586653fe093c83a7d57c682c8894920971f704ce0",
    "tools/sync_081_provenance.py": "043eba98d279fab84ad16b2f4106a6f9bcd455d55c4127f0785ff794aaad8312",
}
INTEGRATION = "source/packages/v5-recovery/integration.json"
WEB = "source/packages/v5-web/provenance.json"
CURRENT = "source/packages/v5-recovery/current-integration.json"
RECOVERY = "source/packages/v5-recovery/provenance.json"
RESOURCES = "source/packages/v5-recovery/resources.json"
WRITABLE = {INTEGRATION, WEB, CURRENT, RECOVERY, RESOURCES}


def _file_sha256(path: Path) -> str:
    import hashlib
    return hashlib.sha256(path.read_bytes()).hexdigest()


for _helper, _expected_sha in FROZEN_HELPERS.items():
    if _file_sha256(ROOT / _helper) != _expected_sha:
        raise ValueError(f"Frozen historical provenance helper changed: {_helper}")

SPEC = importlib.util.spec_from_file_location("cathorizon_082_preserved_070", ROOT / "tools/sync_070_provenance.py")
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
_base_delivery_records = PREVIOUS.PREVIOUS.original_delivery_records
_build_plan = PREVIOUS.build_plan
_delivery_plan = PREVIOUS.delivery_plan
_protect_source = PREVIOUS.protect_560_origins
_protect_web = PREVIOUS.protect_560_web_origins

# All imports above are private instances; no historical tool file is edited.
for _module in (PREVIOUS, PREVIOUS.PREVIOUS, PREVIOUS.PREVIOUS.PREVIOUS):
    _module.VERSION = VERSION
    _module.ENGINE_INPUTS_REPORT = ENGINE_INPUTS_REPORT
    if hasattr(_module, "PREVIOUS_VERSION"):
        _module.PREVIOUS_VERSION = PREVIOUS_VERSION
        _module.PREVIOUS_INPUTS_REPORT = PREVIOUS_INPUTS_REPORT


def _git_blob(root: Path, commit: str, path: str) -> bytes:
    return subprocess.run(
        ["git", "--no-optional-locks", "--no-replace-objects", "-C", str(root / "github"),
         "cat-file", "blob", f"{commit}:{path}"],
        capture_output=True, check=True, timeout=30,
    ).stdout


def _validate_git_snapshot(entry: object, expected_path: str) -> None:
    if (not isinstance(entry, dict) or entry.get("path") != expected_path
            or not isinstance(entry.get("git_blob"), str)
            or not re.fullmatch(r"[a-f0-9]{40}", entry["git_blob"])):
        raise ValueError(f"Invalid pinned baseline snapshot metadata: {expected_path}")
    PREVIOUS.identity_pair(entry, "sha256", "bytes")


class Plan(_InheritedPlan):
    def __init__(self, root: Path):
        super().__init__(root.resolve())
        # Anchor historical 0.8.1 rows independently before any collector plans writes.
        baseline_raw = self.read(BASELINE_REPORT)
        if sha(baseline_raw) != BASELINE_SHA256:
            raise ValueError("Pinned 0.8.1 history baseline identity differs")
        self.baseline = json.loads(baseline_raw)
        if (self.baseline.get("schema_version") != 1
                or self.baseline.get("version") != VERSION
                or self.baseline.get("previous_product_version") != PREVIOUS_VERSION
                or self.baseline.get("published_documentation_commit") != BASELINE_DOCUMENTATION_COMMIT
                or self.baseline.get("published_tag_commit") != BASELINE_TAG_COMMIT
                or self.baseline.get("previous_compiled_manifest_sha256") != PREVIOUS_INPUTS_SHA256):
            raise ValueError("Invalid published 0.8.1 history baseline metadata")
        _validate_git_snapshot(self.baseline.get("previous_integration"), INTEGRATION)
        _validate_git_snapshot(self.baseline.get("tag_integration"), INTEGRATION)
        _validate_git_snapshot(self.baseline.get("published_docs_receipt"), PUBLISHED_DOCS_REPORT)
        self.pinned_historical_delivery = self.historical_rows(self.baseline.get("deliveryInputs"))
        self.assert_historical_delivery(self.document(INTEGRATION))

        # Validate the immutable 0.8.1 post-publication docs receipt (uses previous_release_subjects).
        docs_raw = self.read(PUBLISHED_DOCS_REPORT)
        if (sha(docs_raw) != PUBLISHED_DOCS_SHA256
                or sha(docs_raw) != self.baseline["published_docs_receipt"]["sha256"]):
            raise ValueError("Pinned 0.8.1 post-publication docs receipt differs")
        self.published_docs = json.loads(docs_raw)
        if (self.published_docs.get("schema_version") != 1
                or self.published_docs.get("version") != PREVIOUS_VERSION
                or self.published_docs.get("success") is not True):
            raise ValueError("Invalid 0.8.1 post-publication docs receipt metadata")
        subjects_by_path = {
            row["path"]: row for row in self.published_docs.get("subjects", [])
            if isinstance(row, dict) and isinstance(row.get("path"), str)
        }
        previous_subjects_by_path = {
            row["path"]: row for row in self.published_docs.get("previous_release_subjects", [])
            if isinstance(row, dict) and isinstance(row.get("path"), str)
        }
        for doc_name in BRANCH_DOCUMENTS:
            current_subject = subjects_by_path.get(doc_name)
            tag_subject = previous_subjects_by_path.get(doc_name)
            pinned_row = self.pinned_historical_delivery.get(doc_name.casefold())
            if current_subject is None or tag_subject is None or pinned_row is None:
                raise ValueError(f"Published 0.8.1 branch document anchor incomplete: {doc_name}")
            if (current_subject.get("sha256"), current_subject.get("bytes")) != (
                    pinned_row["sha256"], pinned_row["bytes"]):
                raise ValueError(f"Post-publication 0.8.1 document identity conflicts with baseline: {doc_name}")

        # Immutable 0.8.1 MIT baselines remain authoritative even when live inventories are already 0.8.2.
        mit_source_rows = self.baseline.get("previous_manual_adaptations_mit")
        mit_web_rows = self.baseline.get("previous_web_mit")
        if not isinstance(mit_source_rows, list) or not isinstance(mit_web_rows, list):
            raise ValueError("Baseline lacks immutable 0.8.1 MIT attribution records")
        self.baseline_mit_source = {row["path"]: row for row in mit_source_rows if isinstance(row, dict) and isinstance(row.get("path"), str)}
        self.baseline_mit_web = {row["path"]: row for row in mit_web_rows if isinstance(row, dict) and isinstance(row.get("path"), str)}

        manifest = self.read(PREVIOUS_INPUTS_REPORT)
        if sha(manifest) != PREVIOUS_INPUTS_SHA256:
            raise ValueError("Preserved 0.8.1 compiled manifest identity differs")
        self.previous_sources, self.previous_web = BASE.VERIFIER.compiled_records(
            json.loads(manifest), PREVIOUS_VERSION)

        # Cross-verify local github/ repository when present (workspace); still works offline in Source ZIPs.
        self.git_cross_verified = False
        if (self.root / "github" / ".git").exists():
            head_integ = _git_blob(self.root, BASELINE_DOCUMENTATION_COMMIT, INTEGRATION)
            tag_integ = _git_blob(self.root, BASELINE_TAG_COMMIT, INTEGRATION)
            head_docs = _git_blob(self.root, BASELINE_DOCUMENTATION_COMMIT, PUBLISHED_DOCS_REPORT)
            if (sha(head_integ) != self.baseline["previous_integration"]["sha256"]
                    or len(head_integ) != self.baseline["previous_integration"]["bytes"]):
                raise ValueError("Git HEAD 0.8.1 integration blob differs from pinned baseline")
            if (sha(tag_integ) != self.baseline["tag_integration"]["sha256"]
                    or len(tag_integ) != self.baseline["tag_integration"]["bytes"]):
                raise ValueError("Git tag v0.8.1 integration blob differs from pinned baseline")
            if sha(head_docs) != PUBLISHED_DOCS_SHA256:
                raise ValueError("Git HEAD 0.8.1 docs-published receipt differs from pinned baseline")
            for doc_name in BRANCH_DOCUMENTS:
                tag_doc = _git_blob(self.root, BASELINE_TAG_COMMIT, doc_name)
                head_doc = _git_blob(self.root, BASELINE_DOCUMENTATION_COMMIT, doc_name)
                tag_subject = previous_subjects_by_path[doc_name]
                head_subject = subjects_by_path[doc_name]
                if (sha(tag_doc), len(tag_doc)) != (tag_subject["sha256"], tag_subject["bytes"]):
                    raise ValueError(f"Git tag v0.8.1 document differs from previous_release_subjects: {doc_name}")
                if (sha(head_doc), len(head_doc)) != (head_subject["sha256"], head_subject["bytes"]):
                    raise ValueError(f"Git HEAD 0.8.1 document differs from subjects: {doc_name}")
            self.git_cross_verified = True

        # Verify frozen helpers whenever they exist in this root.
        for helper_path, expected_hash in FROZEN_HELPERS.items():
            if helper_path.casefold() in self.pinned_historical_delivery:
                helper_data = self.read(helper_path)
                if sha(helper_data) != expected_hash:
                    raise ValueError(f"Frozen historical helper differs from pinned SHA-256: {helper_path}")

        previous = self.document(INTEGRATION)
        if previous.get("version") == PREVIOUS_VERSION:
            if previous.get("sourceArchive", {}).get("compiledInputManifest") != PREVIOUS_INPUTS_REPORT:
                raise ValueError("Expected the preserved 0.8.1 compiled manifest declaration")
        elif previous.get("version") == VERSION:
            snapshot = previous.get("previousProductRelease", {})
            if (snapshot.get("version") != PREVIOUS_VERSION
                    or snapshot.get("integrationSha256") != self.baseline["previous_integration"]["sha256"]
                    or snapshot.get("compiledInputManifest") != PREVIOUS_INPUTS_REPORT
                    or snapshot.get("compiledInputManifestSha256") != sha(manifest)):
                raise ValueError("The 0.8.2 inventory must retain its exact 0.8.1 snapshot")
        else:
            raise ValueError("0.8.2 requires the preserved 0.8.1/0.8.2 integration")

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
        if name in {ENGINE_INPUTS_REPORT, PREVIOUS_INPUTS_REPORT, PUBLISHED_DOCS_REPORT} and data != self.read(name):
            raise ValueError("Compiled input manifests and published receipts cannot be rewritten by the seal")
        if name not in WRITABLE:
            raise ValueError(f"Write outside the five versioned inventories refused: {name}")
        if name == INTEGRATION:
            self.assert_historical_delivery(json.loads(data))
        if data == self.read(name):
            self.writes.pop(name, None)
            return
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
                    "version": PREVIOUS_VERSION,
                    "buildRevision": previous.get("buildRevision"),
                    "integrationSha256": self.baseline["previous_integration"]["sha256"],
                    "compiledInputManifest": PREVIOUS_INPUTS_REPORT,
                    "compiledInputManifestSha256": sha(self.read(PREVIOUS_INPUTS_REPORT)),
                    "evidenceScope": "Post-publication 0.8.1 branch identities; not validation of 0.8.2",
                }
        # Skip only the 0.7.0-specific snapshot writer; preserve the shared writer.
        super(_InheritedPlan, self).put_json(name, data)


def check_versions(plan: Plan, version: str) -> None:
    if version != VERSION:
        raise ValueError("sync_082_provenance.py only seals product version 0.8.2")
    _check_base_versions(plan, version)
    builder = plan.read("source/packages/cli/script/v5-web-assets.ts").decode("utf-8")
    if not re.search(r'process\.env\.OPENCODE_VERSION \?\? "0\.8\.2"', builder):
        raise ValueError("The standalone V5 builder must use product version 0.8.2")


def delivery_records(plan: Plan) -> list[dict]:
    """Preserve pinned historical rows verbatim and keep 0.8.2 reasons idempotent."""
    records_by_key: dict[str, dict] = {}
    for row in _base_delivery_records(plan):
        key = row["path"].casefold()
        records_by_key[key] = dict(plan.pinned_historical_delivery.get(key, row))
    previous = plan.document(INTEGRATION)
    for row in previous.get("deliveryInputs", []):
        name = row["path"]
        BASE.EXPORTER.delivery_path_parts(name)
        key = name.casefold()
        if key in records_by_key:
            continue
        if key in plan.pinned_historical_delivery:
            records_by_key[key] = dict(plan.pinned_historical_delivery[key])
            continue
        data = plan.read(name)
        public = BASE.EXPORTER.public_report_content(name, data, root=plan.root)
        reason = row.get("reason", "Previously selected 0.8.2 delivery evidence")
        updated = {
            "path": name, "sha256": sha(public), "bytes": len(public),
            "localSha256": sha(data), "localBytes": len(data),
            "publicReportSanitized": public != data, "reason": reason,
        }
        ordered = {k: updated[k] for k in row if k in updated}
        for k, v in updated.items():
            ordered.setdefault(k, v)
        records_by_key[key] = ordered
    return sorted(records_by_key.values(), key=lambda row: row["path"])


def inherited_identity(plan: Plan, source: str, data: bytes, row: dict, *, web: bool = False) -> bool:
    if type(row.get("bytes")) is not int or (row.get("sha256"), row["bytes"]) != (sha(data), len(data)):
        return False
    captured = {item["path"]: item for item in plan.previous_sources + plan.previous_web}
    previous = captured.get(source)
    if previous is None:
        # Exact inventoried tests/docs outside the 0.8.1 compiled graph retain the
        # inheritance rule. Web MIT inheritance also needs compiled proof.
        return not web
    return (previous["sha256"], previous["bytes"]) == (sha(data), len(data))


def authorship_evidence(plan: Plan, source: str, data: bytes, evidence: dict) -> dict:
    if not isinstance(evidence, dict) or not isinstance(evidence.get("path"), str):
        raise ValueError(f"Independent authorship evidence required: {source}")
    name = evidence["path"]
    BASE.EXPORTER.delivery_path_parts(name)
    match = re.fullmatch(r"analysis/release-(\d+\.\d+\.\d+)-[A-Za-z0-9._-]+\.json", name)
    if not match or name in {ENGINE_INPUTS_REPORT, "analysis/release-0.8.2-team.json", BASELINE_REPORT}:
        raise ValueError("Independent authorship evidence must be a public versioned root JSON report")
    historical = match[1] != VERSION
    if historical:
        is_web = source.startswith("packages/v5-web/assets/")
        if is_web:
            relative = source.removeprefix("packages/v5-web/assets/")
            old = plan.baseline_mit_web.get(relative, plan.baseline_mit_source.get(source, {}))
        else:
            old = plan.baseline_mit_source.get(source, {})
        if (tuple(map(int, match[1].split("."))) >= tuple(map(int, VERSION.split(".")))
                or old.get("authorshipEvidence") != evidence
                or not inherited_identity(plan, source, data, old, web=is_web)):
            raise ValueError(f"New or edited independent source requires exact 0.8.2 authorship evidence: {source}")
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
    # Always compare MIT inheritance against the immutable 0.8.1 baseline, even if
    # the live inventories on disk are already at version 0.8.2.
    old_rows = plan.baseline_mit_web if web else plan.baseline_mit_source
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
    # Fix sync_030:471: sync_030 recreates manualAdaptations rows for
    # packages/plugin-browser/src/external/* from scratch, dropping any
    # authorshipEvidence and custom reason already persisted in integration.json.
    previous_adaptations = {row["path"]: row for row in plan.document(INTEGRATION)["manualAdaptations"]}
    registered = {row["path"].removeprefix("source/"): row for row in registrations}
    browser_prefix = BASE.INDEPENDENT_BROWSER_ROOT + "/"
    for row in integration["manualAdaptations"]:
        name = row["path"]
        if name.startswith(browser_prefix):
            prev_row = previous_adaptations.get(name, {})
            if "authorshipEvidence" not in row and "authorshipEvidence" in prev_row:
                row["authorshipEvidence"] = copy.deepcopy(prev_row["authorshipEvidence"])
            if name not in registered and prev_row.get("reason"):
                row["reason"] = prev_row["reason"]
        elif name in registered and name.startswith("packages/v5-web/assets/") and row.get("license") == "NOASSERTION":
            row.setdefault("origin", "cathorizon_adaptation_of_recovered_source")
            row.setdefault("sourceRepresentation", "adapted_generated_web_asset_not_original_tsx")
    check_independent_changes(plan, integration["manualAdaptations"], catalog, registrations)
    return _protect_source(plan, integration, catalog, registrations)


def protect_560_web_origins(plan: Plan, web: dict, catalog: dict, registrations: list[dict]) -> set[str]:
    check_independent_changes(plan, web["files"], catalog, registrations, web=True)
    return _protect_web(plan, web, catalog, registrations)


def include_evidence(names: list[str]) -> None:
    evidence_pattern = re.compile(
        r"analysis/(?:release-0\.8\.2-[A-Za-z0-9._-]+\.(?:json|md)|version-0\.8\.2-validation\.md)"
        r"|tools/(?:check|test|run)_082_[A-Za-z0-9._-]+\.(?:py|cjs|ts|ps1)"
    )
    for name in names:
        BASE.EXPORTER.delivery_path_parts(name)
        if (not evidence_pattern.fullmatch(name)
                or name in {ENGINE_INPUTS_REPORT, "analysis/release-0.8.2-team.json"}):
            raise ValueError("Select a stable root 0.8.2 report or 082 tool, excluding team and the compiled manifest")
    for name in names:
        BASE.DELIVERY_INPUTS[name] = "Completed 0.8.2 evidence selected by the coordinator; retain scope and failures"


def build_plan(root: Path, reference: Path, version: str, revision: str | None,
               registrations: list[dict], *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    plan, report = _build_plan(root, reference, version, revision, registrations, new_reference=new_reference)
    report.update(
        previous_product_version=PREVIOUS_VERSION,
        previous_compiled_manifest_sha256=PREVIOUS_INPUTS_SHA256,
        previous_source_inputs=len(plan.previous_sources),
        previous_web_inputs=len(plan.previous_web),
        historical_baseline_sha256=BASELINE_SHA256,
        baseline_previous_integration_sha256=plan.baseline["previous_integration"]["sha256"],
        baseline_tag_integration_sha256=plan.baseline["tag_integration"]["sha256"],
        published_docs_receipt_sha256=PUBLISHED_DOCS_SHA256,
        git_cross_verified=plan.git_cross_verified,
    )
    return plan, report


def delivery_plan(root: Path, version: str, revision: str | None, compiled_manifest: Path,
                  *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    plan, report = _delivery_plan(root, version, revision, compiled_manifest, new_reference=new_reference)
    report.update(
        previous_product_version=PREVIOUS_VERSION,
        previous_compiled_manifest_sha256=PREVIOUS_INPUTS_SHA256,
        historical_baseline_sha256=BASELINE_SHA256,
        baseline_previous_integration_sha256=plan.baseline["previous_integration"]["sha256"],
        baseline_tag_integration_sha256=plan.baseline["tag_integration"]["sha256"],
        published_docs_receipt_sha256=PUBLISHED_DOCS_SHA256,
        git_cross_verified=plan.git_cross_verified,
    )
    return plan, report


def _stage_file(target: Path, content: bytes, prefix: str = ".provenance-082-") -> Path:
    descriptor, temporary = tempfile.mkstemp(prefix=prefix, dir=target.parent)
    try:
        with os.fdopen(descriptor, "wb") as stream:
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
        return Path(temporary)
    except BaseException:
        Path(temporary).unlink(missing_ok=True)
        raise


def apply(plan: Plan) -> str | None:
    plan.assert_unchanged()
    if not plan.writes:
        return None
    relative = "analysis/provenance-0.8.2-preimage-" + datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:6]
    backup = plan.root / relative
    backup.mkdir(parents=True, exist_ok=False)
    records = []
    staged: list[tuple[str, Path]] = []
    replaced: list[str] = []
    try:
        for name in sorted(plan.writes):
            target = backup / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as stream:
                stream.write(plan.observed[name])
            records.append({"path": name, "size": len(plan.observed[name]), "sha256": sha(plan.observed[name])})
            staged.append((name, _stage_file(safe_file(plan.root, name), plan.writes[name])))
        (backup / "preimages.json").write_text(
            json.dumps({"files": records, "reference_written": False}, indent=2) + "\n",
            encoding="utf-8",
        )
        plan.assert_unchanged()
        for name, temporary in staged:
            target = safe_file(plan.root, name)
            if target.read_bytes() != plan.observed[name]:
                raise ValueError(f"Concurrent edit preserved; preimages at {relative}: {name}")
            os.replace(temporary, target)
            replaced.append(name)
    except BaseException:
        for name in reversed(replaced):
            target = safe_file(plan.root, name)
            if target.read_bytes() == plan.writes[name]:
                rollback = _stage_file(target, plan.observed[name], prefix=".provenance-082-rollback-")
                os.replace(rollback, target)
        raise
    finally:
        for _, temporary in staged:
            temporary.unlink(missing_ok=True)
    return relative


for _module in (PREVIOUS, PREVIOUS.PREVIOUS, BASE):
    _module.Plan = Plan
    _module.check_versions = check_versions
BASE.delivery_records = delivery_records
PREVIOUS.authorship_evidence = authorship_evidence
PREVIOUS.protect_560_origins = protect_560_origins
PREVIOUS.protect_560_web_origins = protect_560_web_origins
PREVIOUS.include_evidence = include_evidence
PREVIOUS.build_plan = build_plan
PREVIOUS.delivery_plan = delivery_plan
PREVIOUS.apply = apply
PREVIOUS.__doc__ = __doc__
BASE.DELIVERY_INPUTS.update({
    BASELINE_REPORT: "Pinned immutable 0.8.1 branch and tag baseline for 0.8.2 provenance",
    "tools/sync_082_provenance.py": "Additive 0.8.1-to-0.8.2 provenance and immutable historical evidence",
    "tools/test_082_provenance.py": "Offline 0.8.2 history, authorship, browser-external and verifier regression fixtures",
    "tools/check_082_chat_ui.py": "0.8.2 chat UI validation harness",
})
BASE.OPTIONAL_EVIDENCE.update({
    "analysis/version-0.8.2-validation.md": "0.8.2 validation evidence with explicit scope and limitations",
    "analysis/release-0.8.2-release-notes.md": "0.8.2 changes and explicit limits",
})
main = PREVIOUS.main


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(json.dumps({"ok": False, "version": VERSION, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
