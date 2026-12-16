#!/usr/bin/env python3
"""Plan the 0.10.0 to 0.10.1 migration. Read-only unless --apply --frozen.

Before compilation use --build-revision and --register-adaptations-from. After
compilation use --delivery-only --compiled-inputs analysis/release-0.10.1-engine-inputs.json.
Repeat --include-evidence for each additional frozen report or 0101 tool.
Select run_0101_evidence.py and check_0101_cleanup.py only in delivery mode.
The explicitly listed desktop host, test, bridge and Cargo inputs are pinned automatically;
--register-adaptations-from accepts only paths under source/.
"""
from __future__ import annotations

from copy import copy
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
VERSION, PREVIOUS_VERSION = "0.10.1", "0.10.0"
ENGINE_INPUTS_REPORT = f"analysis/release-{VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_REPORT = f"analysis/release-{PREVIOUS_VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_SHA256 = "611ee8d169a0049c78ab8644ee7b1df3de353f7b2d6ce2363af9107eec54250a"
BASELINE_REPORT = "analysis/release-0.10.1-baseline.json"
BASELINE_SHA256 = "1d5fc5c8b37b16746d9f2a8c648df598183de541d6d8f056a61491ec99f8feac"
BASELINE_DOCUMENTATION_COMMIT = "912fde58df3c5b7edea42d72311c7dd75fe7d21e"
BASELINE_TAG_COMMIT = "65ac91141a94386aac0f016d7d8388ed890bdb9b"
PUBLISHED_DOCS_REPORT = "analysis/release-0.10.0-docs-published.json"
PUBLISHED_DOCS_SHA256 = "e327efcad1e6010dab67dfdee335ce5155f6eda3d321b5d24452da2f83ecacee"
FINAL_DOCS_REPORT = "analysis/release-0.10.0-docs-final.json"
PUBLICATION_REPORT = "analysis/release-0.10.0-publication-verification.json"
PREVIOUS_BASELINE = "analysis/release-0.10.0-baseline.json"
PREVIOUS_AUTHORSHIP = "analysis/release-0.10.0-independent-authorship.json"
PREVIOUS_ADAPTATIONS = "analysis/release-0.10.0-adaptations.json"
TEAM_REPORT = "analysis/release-0.10.1-team.json"
ADAPTATIONS_REPORT = "analysis/release-0.10.1-adaptations.json"
DELIVERY_ONLY_TOOLS = {"tools/run_0101_evidence.py", "tools/check_0101_cleanup.py"}
CURRENT_TOOLS = {
    "tools/sync_0101_provenance.py": "Additive 0.10.0 to 0.10.1 migration and historical identity guards",
    "tools/test_0101_provenance.py": "Offline 0.10.1 provenance, authorship and delivery regression contracts",
    "tools/test_0101_effort.cjs": "Offline 0.10.1 effort picker, selection and keyboard regression contracts",
    "tools/register_0101_inputs.py": "Review 0.10.1 package changes and generate hash-confirmed adaptation and authorship records",
    "tools/check_0101_baseline.py": "Read-only 0.10.0 publication and documentation Git baseline verifier",
    "tools/check_0101_build.py": "0.10.1 native build input and artifact verification harness",
    "tools/check_0101_hosted.py": "Hosted Windows 0.10.1 native regression harness",
    "tools/check_0101_ui.py": "0.10.1 user interface validation harness",
    "tools/check_0101_tabs.py": "0.10.1 tab regression checks",
    "tools/check_0101_enhancer.py": "0.10.1 prompt enhancer regression checks",
    "tools/check_0101_runtime.py": "0.10.1 runtime validation harness",
    "tools/check_0101_native.py": "0.10.1 native Windows host validation harness",
    "tools/check_0101_publication.py": "Compare remote 0.10.1 publication assets with the frozen export",
    "tools/check_0101_updater.ts": "Offline 0.10.1 updater manifest regression checks",
    "tools/run_0101_ci.py": "Prepare reviewed native QA inputs without pushing or uploading",
    "tools/run_0101_delivery.py": "Offline 0.10.1 release verification and attachment staging",
    "tools/run_0101_hosted.ps1": "Disposable hosted Windows runner for native 0.10.1 checks",
    "tools/desktop-0101.yml.template": "Pinned workflow template for isolated Windows 0.10.1 native QA",
}
NATIVE_DESKTOP_INPUTS = (
    "native/desktop/Cargo.lock",
    "native/desktop/Cargo.toml",
    "native/desktop/src/bridge.js",
    "native/desktop/src/desktop.rs",
    "native/desktop/src/instance.rs",
    "native/desktop/src/lib.rs",
    "native/desktop/src/main.rs",
    "native/desktop/src/taskbar.rs",
)
NATIVE_DESKTOP_TEST_INPUTS = (
    "native/desktop/tests/bridge.cjs",
    "native/desktop/tests/contracts.rs",
    "native/desktop/tests/window_controls.py",
)


def _load(name: str):
    spec = importlib.util.spec_from_file_location("cathorizon_0101_" + name, ROOT / "tools" / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# Only this private import graph receives new bindings. The 0100 helper checks
# its own frozen dependencies before loading them.
FROZEN_HELPERS = {"tools/sync_0100_provenance.py": "612369f109d9a3b64661f624b83d07bbd1d4b88333db54f9798a7c42bf986efd"}
for _name, _digest in FROZEN_HELPERS.items():
    if hashlib.sha256((ROOT / _name).read_bytes()).hexdigest() != _digest:
        raise ValueError(f"Frozen historical provenance helper changed: {_name}")
PRIOR = _load("sync_0100_provenance")
CHECK = _load("check_0101_baseline")
FROZEN_HELPERS.update(PRIOR.FROZEN_HELPERS)
SEAL, PREVIOUS, BASE = PRIOR.SEAL, PRIOR.PREVIOUS, PRIOR.BASE
INTEGRATION, WEB, CURRENT, RECOVERY, RESOURCES = PRIOR.INTEGRATION, PRIOR.WEB, PRIOR.CURRENT, PRIOR.RECOVERY, PRIOR.RESOURCES
WRITABLE, INDEPENDENT_METADATA = PRIOR.WRITABLE, PRIOR.INDEPENDENT_METADATA
sha, canonical_sha256, safe_file = PRIOR.sha, PRIOR.canonical_sha256, PRIOR.safe_file
historical_delivery_path, BRANCH_DOCUMENTS = CHECK.historical_delivery_path, CHECK.BRANCH_DOCUMENTS
WEB_PREFIX = PRIOR.WEB_PREFIX


def check_identity(data: bytes, row: dict) -> None:
    if (sha(data), len(data)) != PREVIOUS.identity_pair(row, "sha256", "bytes"):
        raise ValueError(f"Published 0.10.0 identity differs: {row['path']}")
    if "git_blob" in row and CHECK.snapshot(row["path"], data)["git_blob"] != row["git_blob"]:
        raise ValueError(f"Published 0.10.0 Git blob differs: {row['path']}")


class Plan(PRIOR.Plan):
    def __init__(self, root: Path):
        # Retain the byte journal and comparison of public/local historical
        # inputs, skipping constructors tied to earlier publication schemas.
        SEAL._InheritedPlan.__init__(self, root.resolve())
        raw = self.read(BASELINE_REPORT)
        if sha(raw) != BASELINE_SHA256:
            raise ValueError("Pinned 0.10.0 history baseline identity differs")
        b = self.baseline = json.loads(raw)
        if (b["schema_version"] != 1 or b["product"] != "CatHorizon" or b["version"] != VERSION
                or b["previous_product_version"] != PREVIOUS_VERSION
                or b["published_documentation_commit"] != BASELINE_DOCUMENTATION_COMMIT
                or b["published_tag_commit"] != BASELINE_TAG_COMMIT
                or b["previous_compiled_manifest_sha256"] != PREVIOUS_INPUTS_SHA256):
            raise ValueError("Invalid published 0.10.0 history baseline metadata")
        previous = self.document(INTEGRATION)
        rows = self.pinned_historical_delivery = self.historical_rows(previous["deliveryInputs"])
        if len(rows) != b["historical_delivery_inputs"] or canonical_sha256(rows) != b["historical_delivery_sha256"]:
            raise ValueError("Historical delivery paths or metadata differ from the pinned 0.10.0 baseline")
        for name, expected in FROZEN_HELPERS.items():
            if rows[name.casefold()]["sha256"] != expected:
                raise ValueError(f"Frozen historical helper differs: {name}")
        manifest = self.read(PREVIOUS_INPUTS_REPORT)
        check_identity(manifest, {"path": PREVIOUS_INPUTS_REPORT, "sha256": PREVIOUS_INPUTS_SHA256,
                                  "bytes": b["previous_compiled_manifest_bytes"], "git_blob": b["previous_compiled_manifest_git_blob"]})
        compiled = json.loads(manifest)
        self.previous_sources, self.previous_web = BASE.VERIFIER.compiled_records(compiled, PREVIOUS_VERSION)
        self.historical_engines = {compiled["engine"]["sha256"].lower()}
        self.snapshot = {
            "version": PREVIOUS_VERSION, "buildRevision": b["previous_build_revision"],
            "integrationSha256": b["previous_integration"]["sha256"], "compiledInputManifest": PREVIOUS_INPUTS_REPORT,
            "compiledInputManifestSha256": PREVIOUS_INPUTS_SHA256,
            "evidenceScope": "Post-publication 0.10.0 branch identities; not validation of 0.10.1",
        }
        self.history = list(previous["historicalProductReleases"])
        if previous["version"] == PREVIOUS_VERSION:
            check_identity(self.read(INTEGRATION), b["previous_integration"])
            check_identity(self.read(WEB), b["previous_web_provenance"])
            self.history.append(previous["previousProductRelease"])
        elif previous["version"] != VERSION or previous.get("previousProductRelease") != self.snapshot:
            raise ValueError("0.10.1 requires its exact 0.10.0 snapshot")
        if (previous["sourceArchive"]["compiledInputManifest"] != BASE.VERIFIER.engine_inputs_report(previous["version"])
                or canonical_sha256(self.history) != b["historical_releases_sha256"]):
            raise ValueError("Historical product releases or compiled manifest declaration changed")
        for release in self.history:
            old_manifest = self.read(release["compiledInputManifest"])
            if sha(old_manifest) != release["compiledInputManifestSha256"]:
                raise ValueError(f"Historical compiled manifest changed: {release['version']}")
            self.historical_engines.add(json.loads(old_manifest)["engine"]["sha256"].lower())
        self._verify_publication()
        self._restore_mit_baseline()

    def _verify_publication(self) -> None:
        b = self.baseline
        docs, tag = BASELINE_DOCUMENTATION_COMMIT, BASELINE_TAG_COMMIT
        self.git_cross_verified = self.local_tag_ref_verified = False
        blobs = None
        if (self.root / "github/.git").exists():
            blobs, self.local_tag_ref_verified = CHECK.git_snapshots(self.root)
            if canonical_sha256(CHECK.project(blobs)) != canonical_sha256(b):
                raise ValueError("Published Git identities differ from the pinned 0.10.0 baseline")
        for key, name in (("previous_integration", INTEGRATION), ("tag_integration", INTEGRATION),
                          ("previous_web_provenance", WEB), ("published_docs_receipt", PUBLISHED_DOCS_REPORT),
                          ("pre_publication_freeze", FINAL_DOCS_REPORT), ("publication_receipt", PUBLICATION_REPORT)):
            SEAL._validate_git_snapshot(b[key], name)
            if name.startswith("analysis/"):
                check_identity(self.read(name), b[key])
        published = self.published_docs = self.document(PUBLISHED_DOCS_REPORT)
        frozen, receipt = self.document(FINAL_DOCS_REPORT), self.document(PUBLICATION_REPORT)
        link = published["publication"]
        if (any(doc.get("schema_version") != 1 or doc.get("version") != PREVIOUS_VERSION
                for doc in (published, frozen, receipt))
                or b["published_docs_receipt"]["sha256"] != PUBLISHED_DOCS_SHA256
                or published["phase"] != "post-publication-branch-docs" or frozen["phase"] != "pre-publication-freeze"
                or published["pre_publication_freeze"]["path"] != FINAL_DOCS_REPORT
                or receipt.get("success") is not True or receipt["draft"] is not False or receipt["prerelease"] is not False
                or receipt.get("downloaded_manifests_byte_equal") is not True or receipt.get("is_latest") is not True
                or not (link["tag"] == receipt["tag"] == "v0.10.0" and link["commit"] == receipt["commit"] == tag)
                or link["receipt"] != PUBLICATION_REPORT or link["receipt_sha256"] != b["publication_receipt"]["sha256"]
                or not link["assets_verified"] == receipt["assets_matched"] == receipt["assets_count"] == 28):
            raise ValueError("Invalid 0.10.0 publication or documentation receipt")
        check_identity(self.read(FINAL_DOCS_REPORT), published["pre_publication_freeze"])
        # Root and docs/ files, including a shorter README, evolve with the
        # product. Only compare their *historical* bytes inside the two commits.
        for report, commit in ((frozen, tag), (published, docs)):
            subjects = {row["path"]: row for row in report["subjects"]}
            if len(subjects) != len(report["subjects"]) or set(subjects) != {*BRANCH_DOCUMENTS, *CHECK.SHARED_DOCUMENTS}:
                raise ValueError("Incomplete or duplicate 0.10.0 documentation anchors")
            for name, row in subjects.items():
                if commit == docs and name in BRANCH_DOCUMENTS:
                    check_identity(self.read(name), row)
                if blobs is not None:
                    check_identity(blobs[commit, name], row)
        self.git_cross_verified = blobs is not None

    def _restore_mit_baseline(self) -> None:
        # Reconstruct the previously proven MIT maps even when the working
        # inventories already describe 0.10.1. Never trust a new row as its own proof.
        prior = copy(self)
        prior.baseline = self.document(PREVIOUS_BASELINE)
        PRIOR.Plan._restore_mit_baseline(prior)
        sources = self.baseline_mit_source = prior.baseline_mit_source
        assets = self.baseline_mit_web = prior.baseline_mit_web
        receipt = self.pinned_historical_delivery[PREVIOUS_AUTHORSHIP]
        proof = {key: receipt[key] for key in ("path", "sha256", "bytes", "localSha256", "localBytes")}
        registrations = {r["path"]: r for r in self.document(PREVIOUS_ADAPTATIONS)}
        for row in self.document(PREVIOUS_AUTHORSHIP)["records"]:
            name = row["path"]
            reg = registrations[name]
            if (reg["authorshipEvidence"]["path"] != PREVIOUS_AUTHORSHIP
                    or reg["authorshipEvidence"]["sha256"] != proof["sha256"]
                    or any(reg.get(k) != v or row.get(k) != v for k, v in INDEPENDENT_METADATA.items())):
                raise ValueError(f"Published 0.10.0 independent registration differs: {name}")
            metadata = {**INDEPENDENT_METADATA, "sha256": row["sha256"], "bytes": row["bytes"], "authorshipEvidence": proof}
            sources.setdefault(name, {"path": name}).update(metadata, reason=reg["reason"])
            if name.startswith(WEB_PREFIX):
                relative = name.removeprefix(WEB_PREFIX)
                assets.setdefault(relative, {"path": relative}).update(metadata)
        for key, rows in (("previous_manual_adaptations_mit", sources), ("previous_web_mit", assets)):
            if len(rows) != self.baseline[key + "_count"] or canonical_sha256(rows) != self.baseline[key + "_sha256"]:
                raise ValueError(f"Published 0.10.0 MIT baseline differs: {key}")


def check_versions(plan: Plan, version: str) -> None:
    if version != VERSION:
        raise ValueError("sync_0101_provenance.py only seals product version 0.10.1")
    SEAL._check_base_versions(plan, version)
    builder = plan.read("source/packages/cli/script/v5-web-assets.ts").decode("utf-8")
    if re.findall(r'manifest\.version\s*!==\s*\(process\.env\.OPENCODE_VERSION\s*\?\?\s*"([^"]+)"', builder) != [VERSION]:
        raise ValueError("The standalone V5 builder must use product version 0.10.1")


def authorship_evidence(plan: Plan, source: str, data: bytes, evidence: dict) -> dict:
    proof = PRIOR.PRIOR.authorship_evidence(plan, source, data, evidence)
    if proof["path"].startswith(f"analysis/release-{VERSION}-"):
        report = plan.document(proof["path"])
        matches = [r for r in report["records"] if isinstance(r, dict) and isinstance(r.get("path"), str)
                   and r["path"].casefold() == source.casefold()]
        if report.get("version") != VERSION or len(matches) != 1:
            raise ValueError(f"Require one exact 0.10.1 independent authorship record: {source}")
    return proof


def include_evidence(names: list[str]) -> None:
    for name in names:
        BASE.EXPORTER.delivery_path_parts(name)
        if name in CURRENT_TOOLS:
            continue
        late_case_mismatch = name.casefold() in DELIVERY_ONLY_TOOLS and name not in DELIVERY_ONLY_TOOLS
        allowed = re.fullmatch(
            r"analysis/(?:release-0\.10\.1-[A-Za-z0-9._-]+\.(?:json|md)|version-0\.10\.1-validation\.md)"
            r"|tools/(?:check|test|run)_0101_[A-Za-z0-9._-]+\.(?:py|cjs|mjs|js|ts|ps1)", name)
        if (not allowed or late_case_mismatch or name.casefold() in {TEAM_REPORT, ENGINE_INPUTS_REPORT}
                or historical_delivery_path(name)):
            raise ValueError("Select a stable 0.10.1 root report or 0101 tool, excluding team and compiled inputs")
    for name in names:
        BASE.DELIVERY_INPUTS.setdefault(name, "Completed 0.10.1 evidence selected by the coordinator; retain scope and failures")


def _check_revision(plan: Plan, report: dict) -> None:
    if report["build_revision"] in {r.get("buildRevision") for r in [*plan.history, plan.snapshot]}:
        raise ValueError("A new 0.10.1 build revision is required")
    report.update(baseline_documentation_commit=BASELINE_DOCUMENTATION_COMMIT, baseline_tag_commit=BASELINE_TAG_COMMIT,
                  local_tag_ref_verified=plan.local_tag_ref_verified)


def _desktop_inputs(plan: Plan, report: dict, *, delivery_only: bool) -> None:
    # Pin host build inputs separately from test harnesses. Neither category
    # belongs in the V5 sourceArchive.requiredInputFiles count.
    def records(names: tuple[str, ...]) -> list[dict]:
        rows = []
        for name in names:
            raw = plan.read(name)
            if not raw.strip():
                raise ValueError(f"Empty native desktop input: {name}")
            rows.append({"path": name, "sha256": sha(raw), "bytes": len(raw)})
        return rows

    rows = records(NATIVE_DESKTOP_INPUTS)
    test_rows = records(NATIVE_DESKTOP_TEST_INPUTS)
    integration = json.loads(plan.effective(INTEGRATION))
    digest = canonical_sha256(rows)
    test_digest = canonical_sha256(test_rows)
    if delivery_only:
        if canonical_sha256(integration.get("nativeDesktopInputs")) != digest:
            raise ValueError("Native desktop inputs differ from the pre-build seal; native rebuild required")
        if canonical_sha256(integration.get("nativeDesktopTestInputs")) != test_digest:
            raise ValueError("Native desktop test inputs differ from the pre-build seal; rerun QA and delivery")
    else:
        integration["nativeDesktopInputs"] = rows
        integration["nativeDesktopTestInputs"] = test_rows
        plan.put_json(INTEGRATION, integration)
    report.update(native_desktop_inputs=rows, native_desktop_inputs_sha256=digest,
                  native_desktop_test_inputs=test_rows, native_desktop_test_inputs_sha256=test_digest,
                  planned_writes=sorted(plan.writes))


def _check_registrations(plan: Plan, report: dict, registrations: list[dict] | None) -> None:
    """Bind reviewed files even when the compiler omits them (notably TUI tests)."""
    integration = json.loads(plan.effective(INTEGRATION))
    delivered = {row["path"] for row in integration["deliveryInputs"]}
    if ADAPTATIONS_REPORT not in delivered:
        raise ValueError("Include the reviewed 0.10.1 adaptations receipt before the build seal")
    raw = plan.read(ADAPTATIONS_REPORT)
    reviewed = json.loads(raw)
    previous = plan.document(INTEGRATION)
    if registrations is None:
        # Delivery collectors may refresh evidence, never the source review.
        sealed = {row["path"]: row for row in previous["deliveryInputs"]}
        if (ADAPTATIONS_REPORT not in sealed or (sha(raw), len(raw)) !=
                PREVIOUS.identity_pair(sealed[ADAPTATIONS_REPORT], "sha256", "bytes")):
            raise ValueError("Source registration receipt changed after the pre-build seal")
    elif registrations or previous["version"] != VERSION:
        if canonical_sha256(registrations) != canonical_sha256(reviewed):
            raise ValueError("Selected registration receipt differs from --register-adaptations-from")
    normalized = PREVIOUS.PREVIOUS.PREVIOUS.normalize_registrations(reviewed)
    if not normalized:
        raise ValueError("Empty 0.10.1 adaptation receipt")
    adaptations = {row["path"]: row for row in integration["manualAdaptations"]}
    for item, source in zip(reviewed, normalized, strict=True):
        name = source["path"]
        data = plan.read("source/" + name)
        actual = sha(data), len(data)
        if name not in adaptations or PREVIOUS.identity_pair(adaptations[name], "sha256", "bytes") != actual:
            raise ValueError(f"Registered source differs from the sealed inventory: {name}")
        if PREVIOUS.identity_pair(item, "sha256", "bytes") != actual:
            raise ValueError(f"Registered source changed after review: {name}")
    report["registered_inputs_verified"] = len(normalized)


def build_plan(root: Path, reference: Path, version: str, revision: str | None,
               registrations: list[dict], *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    if DELIVERY_ONLY_TOOLS.intersection(BASE.DELIVERY_INPUTS):
        raise ValueError("Evidence collection and cleanup tools require --delivery-only")
    if (root / ENGINE_INPUTS_REPORT).exists():
        raise ValueError("Compiled 0.10.1 manifest exists; use --delivery-only --compiled-inputs")
    if not revision:
        raise ValueError("Provide an explicit 0.10.1 --build-revision")
    plan, report = SEAL.build_plan(root, reference, version, revision, registrations, new_reference=new_reference)
    _check_revision(plan, report)
    _desktop_inputs(plan, report, delivery_only=False)
    _check_registrations(plan, report, registrations)
    return plan, report


def delivery_plan(root: Path, version: str, revision: str | None, compiled_manifest: Path,
                  *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    if compiled_manifest.absolute() != (root / ENGINE_INPUTS_REPORT).absolute():
        raise ValueError(f"Delivery-only requires {ENGINE_INPUTS_REPORT}")
    plan, report = SEAL.delivery_plan(root, version, revision, compiled_manifest, new_reference=new_reference)
    if not plan.writes.keys() <= {INTEGRATION}:
        raise ValueError("Delivery-only must preserve all compiled inventories")
    if report["engine"]["sha256"].lower() in plan.historical_engines:
        raise ValueError("Historical engine reused; a new 0.10.1 build is required")
    _check_revision(plan, report)
    _desktop_inputs(plan, report, delivery_only=True)
    _check_registrations(plan, report, None)
    return plan, report


# Use the shared CLI, transactional writer and 5.0.1 / 5.6.0 origin guards.
# Keep PRIOR's own 090 history paths intact for the MIT reconstruction above.
for _module in (PRIOR.PRIOR, SEAL, PREVIOUS, PREVIOUS.PREVIOUS, PREVIOUS.PREVIOUS.PREVIOUS):
    _module.VERSION, _module.ENGINE_INPUTS_REPORT = VERSION, ENGINE_INPUTS_REPORT
    if hasattr(_module, "PREVIOUS_VERSION"):
        _module.PREVIOUS_VERSION, _module.PREVIOUS_INPUTS_REPORT = PREVIOUS_VERSION, PREVIOUS_INPUTS_REPORT
for _module in (PRIOR.PRIOR, SEAL, PREVIOUS):
    _module.historical_delivery_path = historical_delivery_path
for _module in (PRIOR.PRIOR, SEAL):
    _module.BASELINE_REPORT, _module.BASELINE_SHA256 = BASELINE_REPORT, BASELINE_SHA256
    _module.PUBLISHED_DOCS_REPORT, _module.PUBLISHED_DOCS_SHA256 = PUBLISHED_DOCS_REPORT, PUBLISHED_DOCS_SHA256
    _module.PREVIOUS_INPUTS_SHA256 = PREVIOUS_INPUTS_SHA256
PRIOR.PRIOR.TEAM_REPORT = TEAM_REPORT
for _module in (PREVIOUS, PREVIOUS.PREVIOUS, BASE):
    _module.Plan, _module.check_versions = Plan, check_versions
SEAL.authorship_evidence = PREVIOUS.authorship_evidence = authorship_evidence
PREVIOUS.include_evidence = include_evidence
PREVIOUS.build_plan, PREVIOUS.delivery_plan = build_plan, delivery_plan
PREVIOUS.__doc__ = __doc__
BASE.DELIVERY_INPUTS.update(CURRENT_TOOLS)
BASE.DELIVERY_INPUTS[BASELINE_REPORT] = "Pinned published 0.10.0 branch, tag, history and MIT identities for 0.10.1"
apply, main = PRIOR.apply, PRIOR.main


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(json.dumps({"ok": False, "version": VERSION, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
