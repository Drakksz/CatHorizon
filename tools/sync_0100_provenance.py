#!/usr/bin/env python3
"""Plan the CatHorizon 0.9.0 to 0.10.0 migration. Read-only unless --apply --frozen.

Before compilation use --build-revision and --register-adaptations-from. After
compilation use --delivery-only --compiled-inputs analysis/release-0.10.0-engine-inputs.json.
Use --include-evidence once per additional frozen report or 0100 tool.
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
VERSION, PREVIOUS_VERSION = "0.10.0", "0.9.0"
ENGINE_INPUTS_REPORT = f"analysis/release-{VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_REPORT = f"analysis/release-{PREVIOUS_VERSION}-engine-inputs.json"
PREVIOUS_INPUTS_SHA256 = "0e51aec2e4de497239bb802da5c9fac81cf019c8e12dcfb00c2eaabf5406490b"
BASELINE_REPORT = "analysis/release-0.10.0-baseline.json"
BASELINE_SHA256 = "de894bb39be438f14625869a8581f54493db0f05753019dc59987e7f6a1fc49e"
BASELINE_DOCUMENTATION_COMMIT = "8ff9588"
BASELINE_TAG_COMMIT = "8bd4311a75ae07fca3f2eae795ea0e486aec822d"
PUBLISHED_DOCS_REPORT = "analysis/release-0.9.0-docs-published.json"
PUBLISHED_DOCS_SHA256 = "9f6e9e4963b2c8fd2908d87ca8b068e7b2d21dffb1dfbec52b647ad23f7dd69d"
FINAL_DOCS_REPORT = "analysis/release-0.9.0-docs-final.json"
PUBLICATION_REPORT = "analysis/release-0.9.0-publication-verification.json"
BRANCH_DOCUMENTS = ("analysis/version-0.9.0-validation.md", "analysis/release-0.9.0-release-notes.md")
PREVIOUS_BASELINE = "analysis/release-0.9.0-baseline.json"
PREVIOUS_AUTHORSHIP = "analysis/release-0.9.0-independent-authorship.json"
PREVIOUS_ADAPTATIONS = "analysis/release-0.9.0-adaptations.json"
TEAM_REPORT = "analysis/release-0.10.0-team.json"
CURRENT_TOOLS = {
    "tools/sync_0100_provenance.py": "Additive 0.9.0-to-0.10.0 migration with immutable published identities",
    "tools/test_0100_provenance.py": "Offline 0.10.0 migration, authorship and delivery regression contracts",
    "tools/check_0100_ui.py": "0.10.0 user interface validation harness",
}

# The 090 import checks its own frozen dependencies before loading any of them.
FROZEN_HELPERS = {"tools/sync_090_provenance.py": "09813f30e6e22a9c555c6127583d509e73ce77cbc919902f603602e84a86bcd1"}
for _name, _digest in FROZEN_HELPERS.items():
    if hashlib.sha256((ROOT / _name).read_bytes()).hexdigest() != _digest:
        raise ValueError(f"Frozen historical provenance helper changed: {_name}")
SPEC = importlib.util.spec_from_file_location("cathorizon_0100_preserved_090", ROOT / "tools/sync_090_provenance.py")
PRIOR = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PRIOR)
FROZEN_HELPERS.update(PRIOR.FROZEN_HELPERS)
SEAL, PREVIOUS, BASE = PRIOR.SEAL, PRIOR.PREVIOUS, PRIOR.BASE
INTEGRATION, WEB, CURRENT, RECOVERY, RESOURCES = PRIOR.INTEGRATION, PRIOR.WEB, PRIOR.CURRENT, PRIOR.RECOVERY, PRIOR.RESOURCES
WRITABLE, INDEPENDENT_METADATA = PRIOR.WRITABLE, PRIOR.INDEPENDENT_METADATA
sha, canonical_sha256, safe_file = PRIOR.sha, PRIOR.canonical_sha256, PRIOR.safe_file
_git_blob = PRIOR._git_blob
_legacy_historical_path = PRIOR.historical_delivery_path
WEB_PREFIX = "packages/v5-web/assets/"


def historical_delivery_path(name: str) -> bool:
    """Keep dotted and three-digit identities; 0100 means 0.10.0, not 0.1.0."""
    if _legacy_historical_path(name):
        return True
    if not name.startswith("tools/"):
        return False
    current = tuple(map(int, VERSION.split(".")))
    return any(tuple(map(int, parts)) < current for parts in re.findall(
        r"(?:^|[_-])([0-9])([0-9]{2,})([0-9])(?=[_.-]|$)", Path(name).name))


def check_identity(data: bytes, row: dict) -> None:
    if (sha(data), len(data)) != PREVIOUS.identity_pair(row, "sha256", "bytes"):
        raise ValueError(f"Published 0.9.0 identity differs: {row['path']}")
    if "git_blob" in row and hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest() != row["git_blob"]:
        raise ValueError(f"Published 0.9.0 blob differs: {row['path']}")


def _documentation_commit(root: Path) -> str | None:
    # Never chase a moving branch. Ambiguous abbreviations fail; all referenced
    # blobs are independently pinned even when no publication clone is present.
    if not (root / "github/.git").exists():
        return None
    commit = subprocess.run(
        ["git", "--no-optional-locks", "--no-replace-objects", "--no-lazy-fetch", "-C", str(root / "github"),
         "rev-parse", "--verify", BASELINE_DOCUMENTATION_COMMIT + "^{commit}"],
        capture_output=True, check=True, timeout=30,
    ).stdout.decode("ascii").strip()
    if not re.fullmatch(r"[0-9a-f]{40}", commit) or not commit.startswith(BASELINE_DOCUMENTATION_COMMIT):
        raise ValueError("Unexpected documentation commit for 0.9.0")
    return commit


def portable_artifact(record: dict, relative: str) -> dict:
    """Keep the reference identity, not the operator's build directory."""
    if 'path' not in record:
        return record
    path = record['path'].replace('\\', '/')
    if path != relative and not path.endswith('/' + relative):
        raise ValueError('Unexpected reference artifact path; review its provenance')
    return {**record, 'path': relative}


class Plan(PRIOR.Plan):
    def put_json(self, name: str, data: dict) -> None:
        # Normalize in the planned output, before the inherited collector hashes
        # current-integration.json. Never rewrite an assembly or a published receipt.
        if name in (CURRENT, RECOVERY, WEB):
            key = 'reference_artifact' if name == CURRENT else 'artifact'
            if key in data:
                data = {**data, key: portable_artifact(data[key], 'extracted-original/vault/opencode-cli.exe')}
            history = data.get('historicalReference', {})
            if 'artifact' in history:
                old = portable_artifact(history['artifact'], 'recovered/vault/opencode-cli.exe')
                data = {**data, 'historicalReference': {**history, 'artifact': old}}
        super().put_json(name, data)

    def __init__(self, root: Path):
        # Validate every local/public delivery pair first. Bypass only the older
        # constructors that hard-code their own release snapshots and receipts.
        SEAL._InheritedPlan.__init__(self, root.resolve())
        raw = self.read(BASELINE_REPORT)
        if sha(raw) != BASELINE_SHA256:
            raise ValueError("Pinned 0.9.0 history baseline identity differs")
        b = self.baseline = json.loads(raw)
        if (b["schema_version"] != 1 or b["product"] != "CatHorizon" or b["version"] != VERSION
                or b["previous_product_version"] != PREVIOUS_VERSION
                or b["published_documentation_commit"] != BASELINE_DOCUMENTATION_COMMIT
                or b["published_tag_commit"] != BASELINE_TAG_COMMIT
                or b["previous_compiled_manifest_sha256"] != PREVIOUS_INPUTS_SHA256):
            raise ValueError("Invalid published 0.9.0 history baseline metadata")
        previous = self.document(INTEGRATION)
        rows = self.pinned_historical_delivery = self.historical_rows(previous["deliveryInputs"])
        if len(rows) != b["historical_delivery_inputs"] or canonical_sha256(rows) != b["historical_delivery_sha256"]:
            raise ValueError("Historical delivery paths or metadata differ from the pinned 0.9.0 baseline")
        for name, expected in FROZEN_HELPERS.items():
            if rows[name.casefold()]["sha256"] != expected:
                raise ValueError(f"Frozen historical helper differs: {name}")

        manifest = self.read(PREVIOUS_INPUTS_REPORT)
        check_identity(manifest, {"path": PREVIOUS_INPUTS_REPORT, "sha256": PREVIOUS_INPUTS_SHA256,
                                  "bytes": b["previous_compiled_manifest_bytes"], "git_blob": b["previous_compiled_manifest_git_blob"]})
        self.previous_sources, self.previous_web = BASE.VERIFIER.compiled_records(json.loads(manifest), PREVIOUS_VERSION)
        self.snapshot = {
            "version": PREVIOUS_VERSION, "buildRevision": b["previous_build_revision"],
            "integrationSha256": b["previous_integration"]["sha256"], "compiledInputManifest": PREVIOUS_INPUTS_REPORT,
            "compiledInputManifestSha256": PREVIOUS_INPUTS_SHA256,
            "evidenceScope": "Post-publication 0.9.0 branch identities; not validation of 0.10.0",
        }
        self.history = list(previous["historicalProductReleases"])
        if previous["version"] == PREVIOUS_VERSION:
            check_identity(self.read(INTEGRATION), b["previous_integration"])
            check_identity(self.read(WEB), b["previous_web_provenance"])
            self.history.append(previous["previousProductRelease"])
        elif previous["version"] != VERSION or previous.get("previousProductRelease") != self.snapshot:
            raise ValueError("0.10.0 requires its exact 0.9.0 snapshot")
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
        self.git_cross_verified = False
        head = _documentation_commit(self.root)
        have_git = head is not None
        tag = BASELINE_TAG_COMMIT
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
                or not (link["tag"] == receipt["tag"] == "v0.9.0" and link["commit"] == receipt["commit"] == tag)
                or link["receipt"] != PUBLICATION_REPORT or link["receipt_sha256"] != b["publication_receipt"]["sha256"]
                or not link["assets_verified"] == receipt["assets_matched"] == receipt["assets_count"] == 24):
            raise ValueError("Invalid 0.9.0 publication or documentation receipt")
        check_identity(self.read(FINAL_DOCS_REPORT), published["pre_publication_freeze"])
        for report, commit in ((frozen, tag), (published, head)):
            for name in BRANCH_DOCUMENTS:
                subjects = [row for row in report["subjects"] if row["path"] == name]
                if len(subjects) != 1:
                    raise ValueError(f"Incomplete 0.9.0 document anchor: {name}")
                if commit == head:
                    check_identity(self.read(name), subjects[0])
                if have_git:
                    check_identity(_git_blob(self.root, commit, name), subjects[0])
        self.git_cross_verified = have_git

    def _restore_mit_baseline(self) -> None:
        # Replay the frozen 082 rows with their original guard and the same read
        # journal. The new 090 asset's registration reason is not its proof basis.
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
                raise ValueError(f"Published 0.9.0 independent registration differs: {name}")
            metadata = {**INDEPENDENT_METADATA, "sha256": row["sha256"], "bytes": row["bytes"], "authorshipEvidence": proof}
            sources.setdefault(name, {"path": name}).update(metadata, reason=reg["reason"])
            if name.startswith(WEB_PREFIX):
                relative = name.removeprefix(WEB_PREFIX)
                assets.setdefault(relative, {"path": relative}).update(metadata)
        for key, rows in (("previous_manual_adaptations_mit", sources), ("previous_web_mit", assets)):
            if len(rows) != self.baseline[key + "_count"] or canonical_sha256(rows) != self.baseline[key + "_sha256"]:
                raise ValueError(f"Published 0.9.0 MIT baseline differs: {key}")


def check_versions(plan: Plan, version: str) -> None:
    if version != VERSION:
        raise ValueError("sync_0100_provenance.py only seals product version 0.10.0")
    SEAL._check_base_versions(plan, version)
    builder = plan.read("source/packages/cli/script/v5-web-assets.ts").decode("utf-8")
    if re.findall(r'manifest\.version\s*!==\s*\(process\.env\.OPENCODE_VERSION\s*\?\?\s*"([^"]+)"', builder) != [VERSION]:
        raise ValueError("The standalone V5 builder must use product version 0.10.0")


def authorship_evidence(plan: Plan, source: str, data: bytes, evidence: dict) -> dict:
    proof = PRIOR.authorship_evidence(plan, source, data, evidence)
    if proof["path"].startswith(f"analysis/release-{VERSION}-"):
        report = plan.document(proof["path"])
        matches = [r for r in report["records"] if isinstance(r, dict) and isinstance(r.get("path"), str)
                   and r["path"].casefold() == source.casefold()]
        if report.get("version") != VERSION or len(matches) != 1:
            raise ValueError(f"Require one exact 0.10.0 independent authorship record: {source}")
    return proof


def include_evidence(names: list[str]) -> None:
    for name in names:
        BASE.EXPORTER.delivery_path_parts(name)
        if (not re.fullmatch(r"analysis/(?:release-0\.10\.0-[A-Za-z0-9._-]+\.(?:json|md)|version-0\.10\.0-validation\.md)"
                             r"|tools/(?:check|test|run)_0100_[A-Za-z0-9._-]+\.(?:py|cjs|ts|ps1)", name)
                or name.casefold() in {TEAM_REPORT, ENGINE_INPUTS_REPORT} or historical_delivery_path(name)):
            raise ValueError("Select a stable 0.10.0 root report or 0100 tool, excluding team and compiled inputs")
    for name in names:
        BASE.DELIVERY_INPUTS.setdefault(name, "Completed 0.10.0 evidence selected by the coordinator; retain scope and failures")


def build_plan(root: Path, reference: Path, version: str, revision: str | None,
               registrations: list[dict], *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    if (root / ENGINE_INPUTS_REPORT).exists():
        raise ValueError("Compiled 0.10.0 manifest exists; use --delivery-only --compiled-inputs")
    return PRIOR.build_plan(root, reference, version, revision, registrations, new_reference=new_reference)


def delivery_plan(root: Path, version: str, revision: str | None, compiled_manifest: Path,
                  *, new_reference: Path | None = None) -> tuple[Plan, dict]:
    if compiled_manifest.absolute() != (root / ENGINE_INPUTS_REPORT).absolute():
        raise ValueError(f"Delivery-only requires {ENGINE_INPUTS_REPORT}")
    plan, report = SEAL.delivery_plan(root, version, revision, compiled_manifest, new_reference=new_reference)
    if not plan.writes.keys() <= {INTEGRATION}:
        raise ValueError("Delivery-only must preserve all compiled inventories")
    return plan, report


# Only the private module graph receives these bindings. Keep the frozen CLI,
# transactional apply/rollback, 501/560 origin guards and delivery collectors.
for _module in (PRIOR, SEAL, PREVIOUS, PREVIOUS.PREVIOUS, PREVIOUS.PREVIOUS.PREVIOUS):
    _module.VERSION, _module.ENGINE_INPUTS_REPORT = VERSION, ENGINE_INPUTS_REPORT
    if hasattr(_module, "PREVIOUS_VERSION"):
        _module.PREVIOUS_VERSION, _module.PREVIOUS_INPUTS_REPORT = PREVIOUS_VERSION, PREVIOUS_INPUTS_REPORT
for _module in (PRIOR, SEAL, PREVIOUS):
    _module.historical_delivery_path = historical_delivery_path
for _module in (PRIOR, SEAL):
    _module.BASELINE_REPORT, _module.BASELINE_SHA256 = BASELINE_REPORT, BASELINE_SHA256
    _module.PUBLISHED_DOCS_REPORT, _module.PUBLISHED_DOCS_SHA256 = PUBLISHED_DOCS_REPORT, PUBLISHED_DOCS_SHA256
    _module.PREVIOUS_INPUTS_SHA256 = PREVIOUS_INPUTS_SHA256
PRIOR.TEAM_REPORT = TEAM_REPORT
for _module in (PREVIOUS, PREVIOUS.PREVIOUS, BASE):
    _module.Plan, _module.check_versions = Plan, check_versions
SEAL.authorship_evidence = PREVIOUS.authorship_evidence = authorship_evidence
PREVIOUS.include_evidence = include_evidence
PREVIOUS.build_plan, PREVIOUS.delivery_plan = build_plan, delivery_plan
PREVIOUS.__doc__ = __doc__
BASE.DELIVERY_INPUTS.update(CURRENT_TOOLS)
BASE.DELIVERY_INPUTS[BASELINE_REPORT] = "Pinned published 0.9.0 branch, tag, history and MIT identities for 0.10.0"
apply, main = PRIOR.apply, PRIOR.main


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(json.dumps({"ok": False, "version": VERSION, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
