#!/usr/bin/env python3
"""Plan the 0.8.2-to-0.9.0 provenance seal. Read-only unless --apply --frozen.

Use --build-revision before compilation and --delivery-only --compiled-inputs
afterwards. Only the coordinator applies a plan after all owners freeze.
"""
from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import uuid

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
VERSION, PREVIOUS_VERSION = "0.9.0", "0.8.2"
ENGINE_INPUTS_REPORT = f"analysis/release-{VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_REPORT = f"analysis/release-{PREVIOUS_VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_SHA256 = "e5c9cc69b50db4afe69b4a0293579142dd7eadc33bfc0cab20dd8a6e6d72c5f6"
BASELINE_REPORT = "analysis/release-0.9.0-baseline.json"
BASELINE_SHA256 = "ba766afb494fb77e4b669813d19c029e8fd6405a474b69d08ff23ad1e19106f9"
BASELINE_DOCUMENTATION_COMMIT = "d28bcb6cd935c351435bcdcc99fe7542a7742bb0"
BASELINE_TAG_COMMIT = "55b131339a6ba867a1d7bf7798a4ae0312181989"
PUBLISHED_DOCS_REPORT = "analysis/release-0.8.2-docs-published.json"
PUBLISHED_DOCS_SHA256 = "e84992bed220e50fceab3a3146f3ab328bf8fd94a62deedcf0b0ac43ab4180c4"
FINAL_DOCS_REPORT = "analysis/release-0.8.2-docs-final.json"
PUBLICATION_REPORT = "analysis/release-0.8.2-publication-verification.json"
BRANCH_DOCUMENTS = ("analysis/version-0.8.2-validation.md", "analysis/release-0.8.2-release-notes.md")
PREVIOUS_BASELINE = "analysis/release-0.8.2-baseline.json"
PREVIOUS_AUTHORSHIP = "analysis/release-0.8.2-independent-authorship.json"
TEAM_REPORT = "analysis/release-0.9.0-team.json"
CURRENT_TOOLS = {
    "tools/sync_090_provenance.py": "Additive 0.8.2-to-0.9.0 provenance and historical evidence guards",
    "tools/test_090_provenance.py": "Offline 0.9.0 migration, authorship and delivery regression contracts",
    "tools/check_090_questions.py": "0.9.0 composer question validation harness",
    "tools/check_090_enhancer.py": "0.9.0 composer prompt enhancer validation harness",
    "tools/check_090_visuals.py": "0.9.0 Matrix and pet rendering, persistence and compact viewport checks",
    "tools/test_090_review.cjs": "0.9.0 cancellation, stale response, direct delivery and retry contracts",
}

# The private 082 import also checks 030, 070, 080 and 081 before loading them.
FROZEN_HELPERS = {
    "tools/sync_040_provenance.py": "37bacfdc447450a9c7db822d9bbec0826b32ea7ebda8bbb00dee2c76c07cc2e7",
    "tools/sync_060_provenance.py": "7f65d35f98e40a3d3815436979d42cf0c77bc5421f4b15e90096ffb38f7a7070",
    "tools/sync_082_provenance.py": "5d53d65228a9fbee7e6711860cbd34ecddb0320e1d607f488364a027efa521f1",
}
for _path, _digest in FROZEN_HELPERS.items():
    if hashlib.sha256((ROOT / _path).read_bytes()).hexdigest() != _digest:
        raise ValueError(f"Frozen historical provenance helper changed: {_path}")

SPEC = importlib.util.spec_from_file_location("cathorizon_090_preserved_082", ROOT / "tools/sync_082_provenance.py")
SEAL = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SEAL)
FROZEN_HELPERS.update(SEAL.FROZEN_HELPERS)
PREVIOUS, BASE = SEAL.PREVIOUS, SEAL.BASE
INTEGRATION, WEB, CURRENT, RECOVERY, RESOURCES = SEAL.INTEGRATION, SEAL.WEB, SEAL.CURRENT, SEAL.RECOVERY, SEAL.RESOURCES
WRITABLE, INDEPENDENT_METADATA = SEAL.WRITABLE, SEAL.INDEPENDENT_METADATA
sha, safe_file = SEAL.sha, SEAL.safe_file
historical_delivery_path, reference_560_catalog = SEAL.historical_delivery_path, SEAL.reference_560_catalog
protect_560_origins, protect_560_web_origins = SEAL.protect_560_origins, SEAL.protect_560_web_origins
delivery_records = SEAL.delivery_records
inherited_identity = SEAL.inherited_identity

# Only private instances get the new identities. Reuse the collectors, origin
# guards, historical row comparisons and CLI without editing previous releases.
for _module in (SEAL, PREVIOUS, PREVIOUS.PREVIOUS, PREVIOUS.PREVIOUS.PREVIOUS):
    _module.VERSION, _module.ENGINE_INPUTS_REPORT = VERSION, ENGINE_INPUTS_REPORT
    if hasattr(_module, "PREVIOUS_VERSION"):
        _module.PREVIOUS_VERSION, _module.PREVIOUS_INPUTS_REPORT = PREVIOUS_VERSION, PREVIOUS_INPUTS_REPORT
SEAL.BASELINE_REPORT, SEAL.BASELINE_SHA256 = BASELINE_REPORT, BASELINE_SHA256
SEAL.PUBLISHED_DOCS_REPORT, SEAL.PUBLISHED_DOCS_SHA256 = PUBLISHED_DOCS_REPORT, PUBLISHED_DOCS_SHA256
SEAL.PREVIOUS_INPUTS_SHA256 = PREVIOUS_INPUTS_SHA256


def canonical_sha256(value) -> str:
    return sha(json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode("utf-8"))


def check_identity(data: bytes, row: dict) -> None:
    if (sha(data), len(data)) != PREVIOUS.identity_pair(row, "sha256", "bytes"):
        raise ValueError(f"Published 0.8.2 identity differs: {row['path']}")


def _git_blob(root: Path, commit: str, name: str) -> bytes:
    return subprocess.run(
        ["git", "--no-optional-locks", "--no-replace-objects", "--no-lazy-fetch", "-C", str(root / "github"),
         "cat-file", "blob", f"{commit}:{name}"], capture_output=True, check=True, timeout=30,
    ).stdout


class Plan(SEAL.Plan):
    def __init__(self, root: Path):
        # Use the shared receipt-byte validator, not the 082 constructor tied to
        # the 081 publication schema. Pin every field even without a Git clone.
        SEAL._InheritedPlan.__init__(self, root.resolve())
        raw = self.read(BASELINE_REPORT)
        if sha(raw) != BASELINE_SHA256:
            raise ValueError("Pinned 0.8.2 history baseline identity differs")
        b = self.baseline = json.loads(raw)
        if (b["schema_version"] != 1 or b["product"] != "CatHorizon" or b["version"] != VERSION
                or b["previous_product_version"] != PREVIOUS_VERSION
                or b["published_documentation_commit"] != BASELINE_DOCUMENTATION_COMMIT
                or b["published_tag_commit"] != BASELINE_TAG_COMMIT
                or b["previous_compiled_manifest_sha256"] != PREVIOUS_INPUTS_SHA256):
            raise ValueError("Invalid published 0.8.2 history baseline metadata")
        previous = self.document(INTEGRATION)
        rows = self.pinned_historical_delivery = self.historical_rows(previous["deliveryInputs"])
        if len(rows) != b["historical_delivery_inputs"] or canonical_sha256(rows) != b["historical_delivery_sha256"]:
            raise ValueError("Historical delivery paths or metadata differ from the pinned 0.8.2 baseline")
        for name, expected in FROZEN_HELPERS.items():
            if rows[name.casefold()]["sha256"] != expected:
                raise ValueError(f"Frozen historical helper differs: {name}")

        manifest = self.read(PREVIOUS_INPUTS_REPORT)
        if sha(manifest) != PREVIOUS_INPUTS_SHA256 or len(manifest) != b["previous_compiled_manifest_bytes"]:
            raise ValueError("Preserved 0.8.2 compiled manifest identity differs")
        self.previous_sources, self.previous_web = BASE.VERIFIER.compiled_records(json.loads(manifest), PREVIOUS_VERSION)
        self.snapshot = {
            "version": PREVIOUS_VERSION, "buildRevision": b["previous_build_revision"],
            "integrationSha256": b["previous_integration"]["sha256"], "compiledInputManifest": PREVIOUS_INPUTS_REPORT,
            "compiledInputManifestSha256": PREVIOUS_INPUTS_SHA256,
            "evidenceScope": "Post-publication 0.8.2 branch identities; not validation of 0.9.0",
        }
        self.history = list(previous["historicalProductReleases"])
        if previous["version"] == PREVIOUS_VERSION:
            check_identity(self.read(INTEGRATION), b["previous_integration"])
            check_identity(self.read(WEB), b["previous_web_provenance"])
            self.history.append(previous["previousProductRelease"])
        elif previous["version"] != VERSION or previous.get("previousProductRelease") != self.snapshot:
            raise ValueError("0.9.0 requires its exact 0.8.2 snapshot")
        if (previous["sourceArchive"]["compiledInputManifest"] != BASE.VERIFIER.engine_inputs_report(previous["version"])
                or canonical_sha256(self.history) != b["historical_releases_sha256"]):
            raise ValueError("Historical product releases or compiled manifest declaration changed")
        for release in self.history:
            if sha(self.read(release["compiledInputManifest"])) != release["compiledInputManifestSha256"]:
                raise ValueError(f"Historical compiled manifest changed: {release['version']}")
        self._verify_publication()
        self._restore_mit_baseline()

    def _verify_publication(self) -> None:
        b = self.baseline
        head, tag = BASELINE_DOCUMENTATION_COMMIT, BASELINE_TAG_COMMIT
        self.git_cross_verified = False
        have_git = (self.root / "github/.git").exists()
        for key, name, commit in (
            ("previous_integration", INTEGRATION, head), ("tag_integration", INTEGRATION, tag),
            ("previous_web_provenance", WEB, head), ("published_docs_receipt", PUBLISHED_DOCS_REPORT, head),
            ("pre_publication_freeze", FINAL_DOCS_REPORT, tag), ("publication_receipt", PUBLICATION_REPORT, head),
        ):
            SEAL._validate_git_snapshot(b[key], name)
            if name.startswith("analysis/"):
                check_identity(self.read(name), b[key])
            if have_git:
                check_identity(_git_blob(self.root, commit, name), b[key])

        # docs-published has no success flag. Its previous_release_subjects are
        # 081, so use the 082 tag freeze and the separate publication receipt.
        published = self.published_docs = self.document(PUBLISHED_DOCS_REPORT)
        frozen, receipt = self.document(FINAL_DOCS_REPORT), self.document(PUBLICATION_REPORT)
        link = published["publication"]
        if (any(doc.get("schema_version") != 1 or doc.get("version") != PREVIOUS_VERSION
                for doc in (published, frozen, receipt))
                or b["published_docs_receipt"]["sha256"] != PUBLISHED_DOCS_SHA256
                or published["phase"] != "post-publication-branch-docs" or frozen["phase"] != "pre-publication-freeze"
                or published["pre_publication_freeze"]["path"] != FINAL_DOCS_REPORT
                or receipt.get("success") is not True or receipt["draft"] is not False or receipt["prerelease"] is not False
                or not (link["tag"] == receipt["tag"] == "v0.8.2" and link["commit"] == receipt["commit"] == tag)
                or link["receipt"] != PUBLICATION_REPORT or link["receipt_sha256"] != b["publication_receipt"]["sha256"]
                or not link["assets_verified"] == receipt["assets_matched"] == receipt["assets_count"]):
            raise ValueError("Invalid 0.8.2 publication or documentation receipt")
        check_identity(self.read(FINAL_DOCS_REPORT), published["pre_publication_freeze"])
        for report, commit in ((frozen, tag), (published, head)):
            for name in BRANCH_DOCUMENTS:
                subjects = [item for item in report["subjects"] if item["path"] == name]
                if len(subjects) != 1:
                    raise ValueError(f"Incomplete 0.8.2 document anchor: {name}")
                if commit == head:
                    check_identity(self.read(name), subjects[0])
                if have_git:
                    check_identity(_git_blob(self.root, commit, name), subjects[0])
        self.git_cross_verified = have_git

    def _restore_mit_baseline(self) -> None:
        # Both historical receipts are covered by the delivery digest. Replay
        # the seven changes instead of copying the old 158 KiB baseline again.
        old = self.document(PREVIOUS_BASELINE)
        sources = self.baseline_mit_source = {r["path"]: r for r in old["previous_manual_adaptations_mit"]}
        assets = self.baseline_mit_web = {r["path"]: r for r in old["previous_web_mit"]}
        receipt = self.pinned_historical_delivery[PREVIOUS_AUTHORSHIP]
        proof = {key: receipt[key] for key in ("path", "sha256", "bytes", "localSha256", "localBytes")}
        for row in self.document(PREVIOUS_AUTHORSHIP)["records"]:
            name = row["path"]
            update = {"sha256": row["sha256"], "bytes": row["bytes"], "authorshipEvidence": proof}
            sources[name].update(update, reason=row["basis"])
            if name.startswith("packages/v5-web/assets/"):
                assets[name.removeprefix("packages/v5-web/assets/")].update(update)
        for key, rows in (("previous_manual_adaptations_mit", sources), ("previous_web_mit", assets)):
            if len(rows) != self.baseline[key + "_count"] or canonical_sha256(rows) != self.baseline[key + "_sha256"]:
                raise ValueError(f"Published 0.8.2 MIT baseline differs: {key}")

    def put_json(self, name: str, data: dict) -> None:
        if name == INTEGRATION:
            data["sourceArchive"]["compiledInputManifest"] = ENGINE_INPUTS_REPORT
            data["historicalProductReleases"] = self.history
            data["previousProductRelease"] = self.snapshot
        # Use the shared serializer and 082 write guards, not old snapshot writers.
        super(SEAL._InheritedPlan, self).put_json(name, data)


def check_versions(plan: Plan, version: str) -> None:
    if version != VERSION:
        raise ValueError("sync_090_provenance.py only seals product version 0.9.0")
    SEAL._check_base_versions(plan, version)
    builder = plan.read("source/packages/cli/script/v5-web-assets.ts").decode("utf-8")
    if re.findall(r'manifest\.version\s*!==\s*\(process\.env\.OPENCODE_VERSION\s*\?\?\s*"([^"]+)"', builder) != [VERSION]:
        raise ValueError("The standalone V5 builder must use product version 0.9.0")


def authorship_evidence(plan: Plan, source: str, data: bytes, evidence: dict) -> dict:
    if not isinstance(evidence, dict) or not isinstance(evidence.get("path"), str):
        raise ValueError(f"Independent authorship evidence required: {source}")
    name = evidence["path"]
    BASE.EXPORTER.delivery_path_parts(name)
    match = re.fullmatch(r"analysis/release-(\d+\.\d+\.\d+)-[A-Za-z0-9._-]+\.json", name)
    if not match or name.casefold() in {TEAM_REPORT, BASELINE_REPORT, ENGINE_INPUTS_REPORT}:
        raise ValueError("Independent authorship evidence must be a public versioned root JSON report")
    historical = match[1] != VERSION
    if historical:
        web = source.startswith("packages/v5-web/assets/")
        old = plan.baseline_mit_source.get(source, {})
        if web:
            old = plan.baseline_mit_web.get(source.removeprefix("packages/v5-web/assets/"), old)
        if (name.casefold() not in plan.pinned_historical_delivery or old.get("authorshipEvidence") != evidence
                or not inherited_identity(plan, source, data, old, web=web)):
            raise ValueError(f"New or edited independent source requires exact {VERSION} authorship evidence: {source}")

    raw = plan.read(name)
    public = BASE.EXPORTER.public_report_content(name, raw, root=plan.root)
    observed, exported = (sha(raw), len(raw)), (sha(public), len(public))
    local = observed
    if "localSha256" in evidence or "localBytes" in evidence:
        local = PREVIOUS.identity_pair(evidence, "localSha256", "localBytes")
        if (PREVIOUS.identity_pair(evidence, "sha256", "bytes") != exported or observed not in {local, exported}
                or local[0] == observed[0] and local != observed):
            raise ValueError("Independent authorship evidence hash or size differs")
    elif (evidence.get("sha256") != observed[0]
          or "bytes" in evidence and PREVIOUS.identity_pair(evidence, "sha256", "bytes") != observed):
        raise ValueError("Independent authorship evidence hash or size differs")
    document = json.loads(raw)
    if (not isinstance(document, dict) or type(document.get("schema_version")) is not int
            or document["schema_version"] != 1 or document.get("version", match[1]) != match[1]
            or not isinstance(document.get("records"), list)):
        raise ValueError("Invalid independent authorship evidence metadata")
    matches = [r for r in document["records"] if isinstance(r, dict) and r.get("path") == source]
    if len(matches) != 1:
        raise ValueError("Independent authorship evidence lacks one exact source record")
    row = matches[0]
    if (any(row.get(key) != value for key, value in INDEPENDENT_METADATA.items())
            or PREVIOUS.identity_pair(row, "sha256", "bytes") != (sha(data), len(data))
            or row.get("recoveredCodeCopied") is not False or row.get("sourceRepresentation") != "independently_authored_source"
            or not isinstance(row.get("basis"), str) or not row["basis"].strip()):
        raise ValueError(f"Independent authorship evidence conflicts with source identity/origin: {source}")
    if historical:
        return dict(evidence)
    return {"path": name, "sha256": exported[0], "bytes": exported[1], "localSha256": local[0], "localBytes": local[1]}


def include_evidence(names: list[str]) -> None:
    for name in names:
        BASE.EXPORTER.delivery_path_parts(name)
        if (not re.fullmatch(r"analysis/(?:release-0\.9\.0-[A-Za-z0-9._-]+\.(?:json|md)|version-0\.9\.0-validation\.md)"
                             r"|tools/(?:check|test|run)_090_[A-Za-z0-9._-]+\.(?:py|cjs|ts|ps1)", name)
                or name.casefold() in {TEAM_REPORT, ENGINE_INPUTS_REPORT}):
            raise ValueError("Select a stable 0.9.0 root report or 090 tool, excluding team and compiled inputs")
    for name in names:
        BASE.DELIVERY_INPUTS.setdefault(name, "Completed 0.9.0 evidence selected by the coordinator; retain scope and failures")


def delivery_plan(root: Path, version: str, revision: str | None, compiled_manifest: Path,
                  *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    if compiled_manifest.absolute() != (root / ENGINE_INPUTS_REPORT).absolute():
        raise ValueError(f"Delivery-only requires {ENGINE_INPUTS_REPORT}")
    return SEAL.delivery_plan(root, version, revision, compiled_manifest, new_reference=new_reference)


def apply(plan: Plan) -> str | None:
    """Preserve exact preimages, stage replacements and roll back only our bytes."""
    plan.assert_unchanged()
    if not plan.writes:
        return None
    if not plan.writes.keys() <= WRITABLE:
        raise ValueError("Write outside the five versioned inventories refused")
    run = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:6]
    relative = f"analysis/provenance-{VERSION}-preimage-{run}"
    backup = plan.root / relative
    backup.mkdir(exist_ok=False)
    records, staged, replaced = [], [], []
    try:
        for name in sorted(plan.writes):
            target = backup / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open("xb") as stream:
                stream.write(plan.observed[name])
            records.append({"path": name, "size": len(plan.observed[name]), "sha256": sha(plan.observed[name])})
            staged.append((name, SEAL._stage_file(safe_file(plan.root, name), plan.writes[name], ".provenance-090-")))
        with (backup / "preimages.json").open("x", encoding="utf-8") as stream:
            json.dump({"files": records, "reference_written": False}, stream, indent=2)
            stream.write("\n")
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
                rollback = SEAL._stage_file(target, plan.observed[name], ".provenance-090-rollback-")
                try:
                    os.replace(rollback, target)
                finally:
                    rollback.unlink(missing_ok=True)
        raise
    finally:
        for _, temporary in staged:
            temporary.unlink(missing_ok=True)
    return relative


for _module in (PREVIOUS, PREVIOUS.PREVIOUS, BASE):
    _module.Plan = Plan
    _module.check_versions = check_versions
SEAL.authorship_evidence = PREVIOUS.authorship_evidence = authorship_evidence
PREVIOUS.include_evidence = include_evidence
PREVIOUS.delivery_plan = delivery_plan
PREVIOUS.apply = apply
PREVIOUS.__doc__ = __doc__
BASE.DELIVERY_INPUTS.update(CURRENT_TOOLS)
BASE.DELIVERY_INPUTS[BASELINE_REPORT] = "Pinned published 0.8.2 branch, tag, history and MIT identities for 0.9.0"
BASE.OPTIONAL_EVIDENCE.update({
    "analysis/version-0.9.0-validation.md": "0.9.0 validation evidence with explicit scope and limitations",
    "analysis/release-0.9.0-release-notes.md": "0.9.0 changes and explicit limits",
})
build_plan, main = SEAL.build_plan, SEAL.main


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(json.dumps({"ok": False, "version": VERSION, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
