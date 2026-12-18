#!/usr/bin/env python3
"""Plan the 0.10.2 to 0.10.3 migration. Read-only unless --apply --frozen.

Before compilation use --build-revision and --register-adaptations-from. After
compilation use --delivery-only --compiled-inputs analysis/release-0.10.3-engine-inputs.json.
Repeat --include-evidence for each additional frozen report or 0103 tool.
Select run_0103_evidence.py and check_0103_cleanup.py only in delivery mode.
The explicitly listed desktop host, test, bridge and Cargo inputs are pinned automatically;
--register-adaptations-from accepts only paths under source/.
"""
from __future__ import annotations

from copy import copy
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import re
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
VERSION, PREVIOUS_VERSION = "0.10.3", "0.10.2"
ENGINE_INPUTS_REPORT = f"analysis/release-{VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_REPORT = f"analysis/release-{PREVIOUS_VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_SHA256 = "d63f23d496c0172f1b0a2d328c9d15f929f7eb9bad826bc7dffb02568093d7c5"
BASELINE_REPORT = "analysis/release-0.10.3-baseline.json"
BASELINE_SHA256 = "b0c02067fd3ba3e41088577d15e29c7ee9c061e754ad40d6ffc900e8f56ecdb3"
BASELINE_DOCUMENTATION_COMMIT = "b233a6bfa7ea95f50b65355f71008c8e127687a0"
BASELINE_TAG_COMMIT = "61e0983e30ce0735f7ce1d5af1d1ee05102a9d4b"
PUBLISHED_DOCS_COMMIT = BASELINE_DOCUMENTATION_COMMIT
PUBLISHED_DOCS_REPORT = "analysis/release-0.10.2-docs-published.json"
PUBLISHED_DOCS_SHA256 = "b40fd4583b2e5b8fa5e5d9481fc4f7e44fa54548f332d454a1e889f771944c55"
INSTALLATION_REPORT = "analysis/release-0.10.2-installation.json"
PUBLICATION_REPORT = "analysis/release-0.10.2-publication-verification.json"
PREVIOUS_BASELINE = "analysis/release-0.10.2-baseline.json"
PREVIOUS_AUTHORSHIP = "analysis/release-0.10.2-independent-authorship.json"
PREVIOUS_ADAPTATIONS = "analysis/release-0.10.2-adaptations.json"
TEAM_REPORT = "analysis/release-0.10.3-team.json"
ADAPTATIONS_REPORT = "analysis/release-0.10.3-adaptations.json"
DELIVERY_ONLY_TOOLS = {"tools/run_0103_evidence.py", "tools/check_0103_cleanup.py"}
CURRENT_TOOLS = {
    "tools/sync_0103_provenance.py": "Additive 0.10.2 to 0.10.3 migration with immutable Git history and compiled-input guards",
    "tools/register_0103_inputs.py": "Review only the 0.10.3 studio, theme, pets and version inputs against the published Git bytes",
    "tools/test_0103_provenance.py": "Offline 0.10.3 baseline, authorship, freeze and delivery contracts",
}
TASK_INPUTS = frozenset({
    "packages/cli/script/v5-web-assets.ts",
    "packages/v5-web/assets/docs/index.html",
    "packages/v5-web/assets/_assets/cathorizon-studio.js",
    "packages/v5-web/assets/_assets/cathorizon-studio.css",
    "packages/v5-web/assets/_assets/logo-DCH84Ql_.css",
    "packages/v5-web/assets/_assets/logo-_3Tz97HL.js",
    "packages/v5-web/assets/_assets/gambiarra-glitch-fx-C27E4U0G.js",
    "packages/v5-web/assets/_assets/gambiarra-glitch-fx-BstKj5Fg.js",
})

NATIVE_DESKTOP_INPUTS = (
    "tools/build_native_desktop.ps1",
    "native/desktop/Cargo.lock",
    "native/desktop/Cargo.toml",
    "native/desktop/build.rs",
    "native/desktop/src/bridge.js",
    "native/desktop/src/desktop.rs",
    "native/desktop/src/instance.rs",
    "native/desktop/src/lib.rs",
    "native/desktop/src/main.rs",
    "native/desktop/src/taskbar.rs",
    "native/desktop/src/file_dialog.rs",
    "native/desktop/src/ipc.rs",
    "native/desktop/src/manifest.rs",
    "native/desktop/src/network.rs",
    "native/desktop/src/paths.rs",
    "native/desktop/src/platform.rs",
    "native/desktop/src/sidecar.rs",
    "native/desktop/ui/splash.html",
    "native/desktop/ui/window-icon.rgba",
)
NATIVE_DESKTOP_TEST_INPUTS = (
    "native/desktop/tests/bridge.cjs",
    "native/desktop/tests/contracts.rs",
    "native/desktop/tests/window_controls.py",
    "native/desktop/tests/composer-local-actions.cjs",
    "native/desktop/tests/local-actions.cjs",
    "native/desktop/tests/shortcut.ps1",
)
NATIVE_INSTALLER_INPUTS = (
    "native/installer/Cargo.lock", "native/installer/Cargo.toml", "native/installer/build.rs",
    "native/installer/src/lib.rs", "native/installer/src/main.rs", "native/installer/src/package.rs",
    "native/installer/src/protocol.rs", "native/installer/src/windows/mod.rs", "native/installer/src/windows/gui.rs",
    "native/installer/src/windows/launch.ps1", "native/installer/src/windows/launch.vbs",
    "native/installer/src/windows/network.ps1", "native/installer/src/windows/uninstall.ps1",
    "native/installer/ui/index.html", "native/installer/ui/window-icon.rgba",
)
NATIVE_INSTALLER_TEST_INPUTS = ("native/installer/src/tests/mod.rs",)


def _load(name: str):
    spec = importlib.util.spec_from_file_location("cathorizon_0103_" + name, ROOT / "tools" / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


# Only this private import graph receives new bindings. The 0102 helper checks
# its own frozen dependencies before loading them.
FROZEN_HELPERS = {"tools/sync_0102_provenance.py": "befb9164c5d495a5ce175b4c80b62c0791bc51266a7a049e068e901d9cfc6b64",
                  "tools/register_0102_inputs.py": "19abb1c0bfdd4feb20380d3d7d8fb5d4eb927c9d9f81d6baa2fefbe9222c6748"}
for _name, _digest in FROZEN_HELPERS.items():
    if hashlib.sha256((ROOT / _name).read_bytes()).hexdigest() != _digest:
        raise ValueError(f"Frozen historical provenance helper changed: {_name}")
PRIOR = _load("sync_0102_provenance")
CHECK = PRIOR.CHECK
LEGACY = PRIOR.LEGACY
FROZEN_HELPERS.update(PRIOR.FROZEN_HELPERS)
SEAL, PREVIOUS, BASE = PRIOR.SEAL, PRIOR.PREVIOUS, PRIOR.BASE
INTEGRATION, WEB, CURRENT, RECOVERY, RESOURCES = PRIOR.INTEGRATION, PRIOR.WEB, PRIOR.CURRENT, PRIOR.RECOVERY, PRIOR.RESOURCES
WRITABLE, INDEPENDENT_METADATA = PRIOR.WRITABLE, PRIOR.INDEPENDENT_METADATA
sha, canonical_sha256, safe_file = PRIOR.sha, PRIOR.canonical_sha256, PRIOR.safe_file
BRANCH_DOCUMENTS = ("analysis/version-0.10.2-validation.md", "analysis/release-0.10.2-release-notes.md")
DOCUMENT_SUBJECTS = (*CHECK.SHARED_DOCUMENTS, "docs/continuacao.md", BRANCH_DOCUMENTS[0])
WEB_PREFIX = PRIOR.WEB_PREFIX


def historical_delivery_path(name: str) -> bool:
    """Treat 0102 as 0.10.2 while keeping all earlier delivery rows immutable."""
    if not name.startswith(("analysis/", "tools/")):
        return False
    versions = re.findall(r"(?<![0-9.])([0-9]+)\.([0-9]+)\.([0-9]+)(?=$|[-_/.])", name)
    if name.startswith("tools/"):
        versions.extend(re.findall(r"(?:^|[_-])([0-9])([0-9]+)([0-9])(?=[_.-]|$)", Path(name).name))
    return any(tuple(map(int, item)) < (0, 10, 3) for item in versions)


def git_snapshots(root: Path) -> tuple[dict[tuple[str, str], bytes], bool]:
    """Read the immutable 0.10.2 tag and its post-publication documentation commit."""
    if not (root / "github/.git").exists():
        raise ValueError("The local publication repository is required to recompute the baseline")
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith("GIT_")}
    env.update(GIT_CONFIG_GLOBAL=os.devnull, GIT_CONFIG_NOSYSTEM="1", GIT_TERMINAL_PROMPT="0")
    git = ["git", "--no-optional-locks", "--no-replace-objects", "--no-lazy-fetch", "-C", str(root / "github")]

    def run(*args, data=None):
        return subprocess.run([*git, *args], env=env, input=data, capture_output=True, check=True, timeout=30).stdout

    docs, tag = BASELINE_DOCUMENTATION_COMMIT, BASELINE_TAG_COMMIT
    if run("rev-parse", "--verify", docs + "^").decode("ascii").strip() != tag:
        raise ValueError("The 0.10.2 documentation commit does not follow the release tag commit")
    ref = "refs/tags/v0.10.2"
    local_tag = bool(run("for-each-ref", "--format=%(refname)", ref).strip())
    if local_tag and run("rev-parse", "--verify", ref + "^{commit}").decode("ascii").strip() != tag:
        raise ValueError("The local v0.10.2 tag differs from the publication receipt")
    common = (INTEGRATION, WEB, PREVIOUS_INPUTS_REPORT, PREVIOUS_AUTHORSHIP, PREVIOUS_ADAPTATIONS,
              *BRANCH_DOCUMENTS, *CHECK.SHARED_DOCUMENTS, "docs/continuacao.md")
    keys = [(commit, name) for commit in (docs, tag) for name in common]
    keys.extend((docs, name) for name in (PUBLISHED_DOCS_REPORT, PUBLICATION_REPORT, INSTALLATION_REPORT))
    stream = io.BytesIO(run("cat-file", "--batch", data="".join(f"{commit}:{name}\n" for commit, name in keys).encode()))
    blobs = {}
    for key in keys:
        header = re.fullmatch(rb"([0-9a-f]{40}) blob ([0-9]+)\n", stream.readline())
        if not header:
            raise ValueError(f"Missing Git baseline blob: {key}")
        raw = stream.read(int(header[2]))
        if stream.read(1) != b"\n" or CHECK.snapshot(key[1], raw)["git_blob"] != header[1].decode("ascii"):
            raise ValueError(f"Invalid Git baseline blob: {key}")
        blobs[key] = raw
    if stream.read(1):
        raise ValueError("Unexpected trailing Git batch output")
    return blobs, local_tag


def project(blobs: dict[tuple[str, str], bytes]) -> dict:
    """Derive the 0.10.3 baseline from the published 0.10.2 Git bytes only."""
    docs, tag = BASELINE_DOCUMENTATION_COMMIT, BASELINE_TAG_COMMIT
    integration = json.loads(blobs[docs, INTEGRATION])
    web = json.loads(blobs[docs, WEB])
    manifest = CHECK.snapshot(PREVIOUS_INPUTS_REPORT, blobs[tag, PREVIOUS_INPUTS_REPORT])
    if any(blobs[docs, name] != blobs[tag, name] for name in
           (WEB, PREVIOUS_INPUTS_REPORT, PREVIOUS_AUTHORSHIP, PREVIOUS_ADAPTATIONS, BRANCH_DOCUMENTS[1])):
        raise ValueError("Published 0.10.2 compiled inventories, registrations or release notes changed")
    if (integration["version"] != PREVIOUS_VERSION or web["version"] != PREVIOUS_VERSION
            or integration["sourceArchive"]["compiledInputManifest"] != PREVIOUS_INPUTS_REPORT
            or manifest["sha256"] != PREVIOUS_INPUTS_SHA256):
        raise ValueError("Unexpected 0.10.2 publication inventories")
    published = json.loads(blobs[docs, PUBLISHED_DOCS_REPORT])
    receipt = json.loads(blobs[docs, PUBLICATION_REPORT])
    link = published["publication"]
    if (published.get("phase") != "post-publication-branch-docs"
            or any(doc.get("schema_version") != 1 or doc.get("version") != PREVIOUS_VERSION
                   for doc in (published, receipt))
            or receipt.get("success") is not True or receipt.get("draft") is not False
            or receipt.get("prerelease") is not False or receipt.get("is_latest") is not True
            or receipt.get("downloaded_manifests_byte_equal") is not True
            or receipt.get("exact_attachment_list") is not True
            or not link["tag"] == receipt["tag"] == "v0.10.2"
            or not link["commit"] == receipt["commit"] == tag
            or not link["release_id"] == receipt["release_id"] == 485731804
            or not link["assets_verified"] == receipt["assets_count"] == receipt["assets_matched"] == receipt["assets_downloaded"] == 9
            or link.get("all_assets_downloaded") is not True
            or link.get("downloaded_manifests_byte_equal") is not True):
        raise ValueError("Invalid 0.10.2 publication or branch-documentation receipt")
    for entry, name in ((link["receipt"], PUBLICATION_REPORT), (published["installation"], INSTALLATION_REPORT),
                        (published["frozen"]["compiled_input_manifest"], PREVIOUS_INPUTS_REPORT)):
        if entry["path"] != name:
            raise ValueError("0.10.2 receipt selected an unexpected input")
        check_identity(blobs[docs, name], entry)
    subjects = {row["path"]: row for row in published["subjects"]}
    if len(subjects) != len(published["subjects"]) or set(subjects) != set(DOCUMENT_SUBJECTS):
        raise ValueError("Incomplete or duplicate 0.10.2 branch-documentation subjects")
    for name, row in subjects.items():
        check_identity(blobs[docs, name], row)
    assets = {row["name"]: row for row in receipt["assets"]}
    if len(assets) != 9:
        raise ValueError("Duplicate 0.10.2 publication attachment")
    validation = assets["version-0.10.2-validation.md"]
    check_identity(blobs[tag, BRANCH_DOCUMENTS[0]], {"path": BRANCH_DOCUMENTS[0], **validation})
    rows = {row["path"].casefold(): row for row in integration["deliveryInputs"] if historical_delivery_path(row["path"])}
    sources = {row["path"]: row for row in integration["manualAdaptations"] if row.get("license") == "MIT"}
    mit_assets = {row["path"]: row for row in web["files"] if row.get("license") == "MIT"}
    return {
        "schema_version": 1, "product": "CatHorizon", "version": VERSION,
        "scope": "Published 0.10.2 identities for additive migration only; no 0.10.3 build, QA or publication is implied.",
        "previous_product_version": PREVIOUS_VERSION, "previous_build_revision": integration["buildRevision"],
        "published_documentation_commit": docs, "published_tag_commit": tag, "published_docs_commit": docs,
        "previous_integration": CHECK.snapshot(INTEGRATION, blobs[docs, INTEGRATION]),
        "tag_integration": CHECK.snapshot(INTEGRATION, blobs[tag, INTEGRATION]),
        "previous_web_provenance": CHECK.snapshot(WEB, blobs[docs, WEB]),
        "previous_compiled_manifest_sha256": manifest["sha256"], "previous_compiled_manifest_bytes": manifest["bytes"],
        "previous_compiled_manifest_git_blob": manifest["git_blob"],
        "published_docs_receipt": CHECK.snapshot(PUBLISHED_DOCS_REPORT, blobs[docs, PUBLISHED_DOCS_REPORT]),
        "publication_receipt": CHECK.snapshot(PUBLICATION_REPORT, blobs[docs, PUBLICATION_REPORT]),
        "installation_receipt": CHECK.snapshot(INSTALLATION_REPORT, blobs[docs, INSTALLATION_REPORT]),
        "published_validation": CHECK.snapshot(BRANCH_DOCUMENTS[0], blobs[tag, BRANCH_DOCUMENTS[0]]),
        "documents": "The publication receipt binds the tag validation; docs-published subjects bind b233a6b branch documents separately. Shared current documents may evolve in 0.10.3.",
        "canonicalization": "Compact sorted-key UTF-8 JSON SHA-256. Historical delivery paths are casefolded; MIT paths preserve case; ordered history includes previousProductRelease.",
        "historical_delivery_inputs": len(rows), "historical_delivery_sha256": canonical_sha256(rows),
        "historical_releases_sha256": canonical_sha256([*integration["historicalProductReleases"], integration["previousProductRelease"]]),
        "previous_manual_adaptations_mit_count": len(sources), "previous_manual_adaptations_mit_sha256": canonical_sha256(sources),
        "previous_web_mit_count": len(mit_assets), "previous_web_mit_sha256": canonical_sha256(mit_assets),
    }


def check_identity(data: bytes, row: dict) -> None:
    if (sha(data), len(data)) != PREVIOUS.identity_pair(row, "sha256", "bytes"):
        raise ValueError(f"Published 0.10.2 identity differs: {row['path']}")
    if "git_blob" in row and CHECK.snapshot(row["path"], data)["git_blob"] != row["git_blob"]:
        raise ValueError(f"Published 0.10.2 Git blob differs: {row['path']}")


class Plan(PRIOR.Plan):
    def __init__(self, root: Path):
        # Retain the byte journal and comparison of public/local historical
        # inputs, skipping constructors tied to earlier publication schemas.
        SEAL._InheritedPlan.__init__(self, root.resolve())
        raw = self.read(BASELINE_REPORT)
        if sha(raw) != BASELINE_SHA256:
            raise ValueError("Pinned 0.10.2 history baseline identity differs")
        b = self.baseline = json.loads(raw)
        if (b["schema_version"] != 1 or b["product"] != "CatHorizon" or b["version"] != VERSION
                or b["previous_product_version"] != PREVIOUS_VERSION
                or b["published_documentation_commit"] != BASELINE_DOCUMENTATION_COMMIT
                or b["published_tag_commit"] != BASELINE_TAG_COMMIT
                or b["published_docs_commit"] != PUBLISHED_DOCS_COMMIT
                or b["previous_compiled_manifest_sha256"] != PREVIOUS_INPUTS_SHA256):
            raise ValueError("Invalid published 0.10.2 history baseline metadata")
        previous = self.document(INTEGRATION)
        rows = self.pinned_historical_delivery = self.historical_rows(previous["deliveryInputs"])
        if len(rows) != b["historical_delivery_inputs"] or canonical_sha256(rows) != b["historical_delivery_sha256"]:
            raise ValueError("Historical delivery paths or metadata differ from the pinned 0.10.2 baseline")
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
            "evidenceScope": "Post-publication 0.10.2 branch identities; not validation of 0.10.3",
        }
        self.history = list(previous["historicalProductReleases"])
        if previous["version"] == PREVIOUS_VERSION:
            check_identity(self.read(INTEGRATION), b["previous_integration"])
            check_identity(self.read(WEB), b["previous_web_provenance"])
            self.history.append(previous["previousProductRelease"])
        elif previous["version"] != VERSION or previous.get("previousProductRelease") != self.snapshot:
            raise ValueError("0.10.3 requires its exact 0.10.2 snapshot")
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
        self.git_cross_verified = self.local_tag_ref_verified = False
        if (self.root / "github/.git").exists():
            blobs, self.local_tag_ref_verified = git_snapshots(self.root)
            if canonical_sha256(project(blobs)) != canonical_sha256(b):
                raise ValueError("Published Git identities differ from the pinned 0.10.2 baseline")
            self.git_cross_verified = True
        for key, name in (("previous_integration", INTEGRATION), ("tag_integration", INTEGRATION),
                          ("previous_web_provenance", WEB), ("published_docs_receipt", PUBLISHED_DOCS_REPORT),
                          ("publication_receipt", PUBLICATION_REPORT), ("installation_receipt", INSTALLATION_REPORT),
                          ("published_validation", BRANCH_DOCUMENTS[0])):
            SEAL._validate_git_snapshot(b[key], name)
            if name.startswith("analysis/") and key != "published_validation":
                check_identity(self.read(name), b[key])
        if b["published_docs_receipt"]["sha256"] != PUBLISHED_DOCS_SHA256:
            raise ValueError("Pinned 0.10.2 documentation receipt identity differs")
        # Versioned branch documents are historical delivery inputs. Their tag
        # bytes have a separate identity and must not replace the branch copy.
        published = self.published_docs = self.document(PUBLISHED_DOCS_REPORT)
        for row in published["subjects"]:
            if row["path"] in BRANCH_DOCUMENTS:
                check_identity(self.read(row["path"]), row)

    def _restore_mit_baseline(self) -> None:
        # Reconstruct the previously proven MIT maps even when the working
        # inventories already describe 0.10.3. Never trust a new row as its own proof.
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
                raise ValueError(f"Published 0.10.2 independent registration differs: {name}")
            metadata = {**INDEPENDENT_METADATA, "sha256": row["sha256"], "bytes": row["bytes"], "authorshipEvidence": proof}
            sources.setdefault(name, {"path": name}).update(metadata, reason=reg["reason"])
            if name.startswith(WEB_PREFIX):
                relative = name.removeprefix(WEB_PREFIX)
                assets.setdefault(relative, {"path": relative}).update(metadata)
        for key, rows in (("previous_manual_adaptations_mit", sources), ("previous_web_mit", assets)):
            if len(rows) != self.baseline[key + "_count"] or canonical_sha256(rows) != self.baseline[key + "_sha256"]:
                raise ValueError(f"Published 0.10.2 MIT baseline differs: {key}")


def check_versions(plan: Plan, version: str) -> None:
    if version != VERSION:
        raise ValueError("sync_0103_provenance.py only seals product version 0.10.3")
    SEAL._check_base_versions(plan, version)
    builder = plan.read("source/packages/cli/script/v5-web-assets.ts").decode("utf-8")
    if re.findall(r'manifest\.version\s*!==\s*\(process\.env\.OPENCODE_VERSION\s*\?\?\s*"([^"]+)"', builder) != [VERSION]:
        raise ValueError("The standalone V5 builder must use product version 0.10.3")


def authorship_evidence(plan: Plan, source: str, data: bytes, evidence: dict) -> dict:
    proof = LEGACY.authorship_evidence(plan, source, data, evidence)
    if proof["path"].startswith(f"analysis/release-{VERSION}-"):
        report = plan.document(proof["path"])
        matches = [r for r in report["records"] if isinstance(r, dict) and isinstance(r.get("path"), str)
                   and r["path"].casefold() == source.casefold()]
        if report.get("version") != VERSION or len(matches) != 1:
            raise ValueError(f"Require one exact 0.10.3 independent authorship record: {source}")
    return proof


def include_evidence(names: list[str]) -> None:
    for name in names:
        BASE.EXPORTER.delivery_path_parts(name)
        if name in CURRENT_TOOLS:
            continue
        late_case_mismatch = name.casefold() in DELIVERY_ONLY_TOOLS and name not in DELIVERY_ONLY_TOOLS
        allowed = re.fullmatch(
            r"analysis/(?:release-0\.10\.3-[A-Za-z0-9._-]+\.(?:json|md)|version-0\.10\.3-validation\.md)"
            r"|tools/(?:check|test|run)_0103_[A-Za-z0-9._-]+\.(?:py|cjs|mjs|js|ts|ps1)", name)
        if (not allowed or late_case_mismatch or name.casefold() in {TEAM_REPORT, ENGINE_INPUTS_REPORT}
                or historical_delivery_path(name)):
            raise ValueError("Select a stable 0.10.3 root report or 0103 tool, excluding team and compiled inputs")
    for name in names:
        BASE.DELIVERY_INPUTS.setdefault(name, "Completed 0.10.3 evidence selected by the coordinator; retain scope and failures")


def _check_revision(plan: Plan, report: dict) -> None:
    if report["build_revision"] in {r.get("buildRevision") for r in [*plan.history, plan.snapshot]}:
        raise ValueError("A new 0.10.3 build revision is required")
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
    installer_rows = records(NATIVE_INSTALLER_INPUTS)
    installer_tests = records(NATIVE_INSTALLER_TEST_INPUTS)
    integration = json.loads(plan.effective(INTEGRATION))
    digest = canonical_sha256(rows)
    test_digest = canonical_sha256(test_rows)
    installer_digest, installer_test_digest = canonical_sha256(installer_rows), canonical_sha256(installer_tests)
    if delivery_only:
        if canonical_sha256(integration.get("nativeDesktopInputs")) != digest:
            raise ValueError("Native desktop inputs differ from the pre-build seal; native rebuild required")
        if canonical_sha256(integration.get("nativeDesktopTestInputs")) != test_digest:
            raise ValueError("Native desktop test inputs differ from the pre-build seal; rerun QA and delivery")
        if canonical_sha256(integration.get("nativeInstallerInputs")) != installer_digest:
            raise ValueError("Native installer inputs differ from the pre-build seal; native rebuild required")
        if canonical_sha256(integration.get("nativeInstallerTestInputs")) != installer_test_digest:
            raise ValueError("Native installer test inputs differ from the pre-build seal; rerun QA and delivery")
    else:
        integration["nativeDesktopInputs"] = rows
        integration["nativeDesktopTestInputs"] = test_rows
        integration["nativeInstallerInputs"] = installer_rows
        integration["nativeInstallerTestInputs"] = installer_tests
        plan.put_json(INTEGRATION, integration)
    report.update(native_desktop_inputs=rows, native_desktop_inputs_sha256=digest,
                  native_desktop_test_inputs=test_rows, native_desktop_test_inputs_sha256=test_digest,
                  native_installer_inputs=installer_rows, native_installer_inputs_sha256=installer_digest,
                  native_installer_test_inputs=installer_tests, native_installer_test_inputs_sha256=installer_test_digest,
                  planned_writes=sorted(plan.writes))


def _check_registrations(plan: Plan, report: dict, registrations: list[dict] | None) -> None:
    """Bind reviewed files even when the compiler omits them (notably TUI tests)."""
    integration = json.loads(plan.effective(INTEGRATION))
    delivered = {row["path"] for row in integration["deliveryInputs"]}
    if ADAPTATIONS_REPORT not in delivered:
        raise ValueError("Include the reviewed 0.10.3 adaptations receipt before the build seal")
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
    normalized = check_registration_scope(reviewed)
    if not normalized:
        raise ValueError("Empty 0.10.3 adaptation receipt")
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


def check_registration_scope(registrations: list[dict]) -> list[dict]:
    normalized = PREVIOUS.PREVIOUS.PREVIOUS.normalize_registrations(registrations)
    outside = {row["path"] for row in normalized} - TASK_INPUTS
    if outside:
        raise ValueError("Outside the reviewed 0.10.3 package input boundary: " + ", ".join(sorted(outside)))
    return normalized


def _check_task_delta(plan: Plan, report: dict) -> None:
    managed = {CURRENT.removeprefix("source/"), WEB.removeprefix("source/")}
    checked = set()
    for row in plan.previous_sources + plan.previous_web:
        name = row["path"]
        if name in checked or name in managed or name in TASK_INPUTS or not name.startswith("packages/"):
            continue
        data = plan.read("source/" + name)
        if (sha(data), len(data)) != (row["sha256"], row["bytes"]):
            raise ValueError("Changed compiled input outside the 0.10.3 package input boundary: " + name)
        checked.add(name)
    report["unchanged_outside_scope_compiled_inputs"] = len(checked)


def build_plan(root: Path, reference: Path, version: str, revision: str | None,
               registrations: list[dict], *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    if DELIVERY_ONLY_TOOLS.intersection(BASE.DELIVERY_INPUTS):
        raise ValueError("Evidence collection and cleanup tools require --delivery-only")
    if (root / ENGINE_INPUTS_REPORT).exists():
        raise ValueError("Compiled 0.10.3 manifest exists; use --delivery-only --compiled-inputs")
    if not revision:
        raise ValueError("Provide an explicit 0.10.3 --build-revision")
    check_registration_scope(registrations)
    plan, report = SEAL.build_plan(root, reference, version, revision, registrations, new_reference=new_reference)
    _check_revision(plan, report)
    _check_task_delta(plan, report)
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
        raise ValueError("Historical engine reused; a new 0.10.3 build is required")
    _check_revision(plan, report)
    _desktop_inputs(plan, report, delivery_only=True)
    _check_registrations(plan, report, None)
    return plan, report


# Use the shared CLI, transactional writer and 5.0.1 / 5.6.0 origin guards.
# Keep the 0102, 0101 and earlier wrapper bindings intact for MIT reconstruction.
for _module in (LEGACY, SEAL, PREVIOUS, PREVIOUS.PREVIOUS, PREVIOUS.PREVIOUS.PREVIOUS):
    _module.VERSION, _module.ENGINE_INPUTS_REPORT = VERSION, ENGINE_INPUTS_REPORT
    if hasattr(_module, "PREVIOUS_VERSION"):
        _module.PREVIOUS_VERSION, _module.PREVIOUS_INPUTS_REPORT = PREVIOUS_VERSION, PREVIOUS_INPUTS_REPORT
for _module in (LEGACY, SEAL, PREVIOUS):
    _module.historical_delivery_path = historical_delivery_path
for _module in (LEGACY, SEAL):
    _module.BASELINE_REPORT, _module.BASELINE_SHA256 = BASELINE_REPORT, BASELINE_SHA256
    _module.PUBLISHED_DOCS_REPORT, _module.PUBLISHED_DOCS_SHA256 = PUBLISHED_DOCS_REPORT, PUBLISHED_DOCS_SHA256
    _module.PREVIOUS_INPUTS_SHA256 = PREVIOUS_INPUTS_SHA256
LEGACY.TEAM_REPORT = TEAM_REPORT
for _module in (PREVIOUS, PREVIOUS.PREVIOUS, BASE):
    _module.Plan, _module.check_versions = Plan, check_versions
SEAL.authorship_evidence = PREVIOUS.authorship_evidence = authorship_evidence
PREVIOUS.include_evidence = include_evidence
PREVIOUS.build_plan, PREVIOUS.delivery_plan = build_plan, delivery_plan
PREVIOUS.__doc__ = __doc__
BASE.DELIVERY_INPUTS.update(CURRENT_TOOLS)
BASE.DELIVERY_INPUTS[BASELINE_REPORT] = "Pinned published 0.10.2 branch, tag, history and MIT identities for 0.10.3"
apply, _main = PRIOR.apply, PRIOR.main


def main() -> int:
    if sys.argv[1:] == ["--show-baseline"]:
        blobs, _ = git_snapshots(ROOT)
        print(json.dumps(project(blobs), ensure_ascii=False, indent=2))
        return 0
    if sys.argv[1:] == ["--check-baseline"]:
        plan = Plan(ROOT)
        print(json.dumps({"ok": True, "version": VERSION, "baseline_sha256": sha(plan.read(BASELINE_REPORT)),
                          "git_cross_verified": plan.git_cross_verified, "local_tag_ref_verified": plan.local_tag_ref_verified,
                          "historical_delivery_inputs": len(plan.pinned_historical_delivery),
                          "previous_source_inputs": len(plan.previous_sources), "previous_web_inputs": len(plan.previous_web),
                          "previous_mit_sources": len(plan.baseline_mit_source), "previous_mit_assets": len(plan.baseline_mit_web),
                          "planned_writes": sorted(plan.writes), "remote_checked": False}, indent=2))
        return 0
    return _main()


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(json.dumps({"ok": False, "version": VERSION, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
