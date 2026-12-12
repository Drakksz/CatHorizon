#!/usr/bin/env python3
"""Seal the bounded 0.8.1 provider-dialog patch over the published 0.8.0 tag.

Default: read-only. Only the five versioned recovery/web inventories may be written.
Main owns product/native version files. Historical receipt
rows remain immutable except the two 0.8.0 documents explicitly bound to their
post-publication receipt; the released tag keeps its original document bytes.
An old compiled manifest supplies historical identities, never 0.8.1 acceptance.
"""
from __future__ import annotations

import argparse
import copy
from datetime import datetime, timezone
from hashlib import sha256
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
VERSION = "0.8.1"
PREVIOUS_VERSION = "0.8.0"
TAG_COMMIT = "324c1786c8958d7f4034fdd6d03538a8a36df634"
INTEGRATION = "source/packages/v5-recovery/integration.json"
WEB = "source/packages/v5-web/provenance.json"
CURRENT = "source/packages/v5-recovery/current-integration.json"
RECOVERY = "source/packages/v5-recovery/provenance.json"
RESOURCES = "source/packages/v5-recovery/resources.json"
PREVIOUS_INPUTS = "analysis/release-0.8.0-engine-inputs.json"
ENGINE_INPUTS = "analysis/release-0.8.1-engine-inputs.json"
PUBLISHED_DOCS = "analysis/release-0.8.0-docs-published.json"
PUBLISHED_DOCS_SHA256 = "15694cdaf9bad00bbd42c29f83ce88395a9a9cb8ae10da792425c8dfe3246f42"
BRANCH_DOCUMENTS = {"analysis/version-0.8.0-validation.md", "analysis/release-0.8.0-release-notes.md"}
TAG_PINS = {
    INTEGRATION: "f5837719b97d86b56b2824f6c730e97eaf59363be445d473a1a4102a2a79b6fc",
    WEB: "fcb2fa7025c5782af2ef42a5f0f47ca1a43f44294260009f6a3238b127929c53",
    CURRENT: "461e87c683108a7a0f8d8e3d5fb22c131c8c20d9a2bf1c57479a225148bebfc1",
    RECOVERY: "72e0a37ccfd8c7fbe0feeaaac364db8c833585df6ce185b42758b09791c88d0e",
    RESOURCES: "730e63362cb2f148954006502687f090f1cf45bdc91a22baa485b217b06a8dd3",
    PREVIOUS_INPUTS: "623341db9cd196ec1742341204ed675ac026133fad9bd900454cc2ac7f84016c",
}
SHARED_BUILD_TOOLS = {"tools/build_source.ps1", "tools/build_release.ps1"}
UI_FILES = {
    "packages/v5-web/assets/_assets/shell-LvijhyD3.js",
    "packages/v5-web/assets/_assets/dialog-BUYQZsMU.css",
}
SOURCE_VERSION_FILES = {"VERSION", "packages/cli/script/v5-web-assets.ts"}
WRITABLE = {INTEGRATION, WEB, CURRENT, RECOVERY, RESOURCES}
BASE_PATH = ROOT / "tools/sync_030_provenance.py"
BASE_SHA256 = "45591aec7a729544b155206ed9c224c805dabe06e692fa19889268cc7fcc0fca"


def digest(raw: bytes) -> str:
    return sha256(raw).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


require(digest(BASE_PATH.read_bytes()) == BASE_SHA256, "Preserved Plan implementation changed")
SPEC = importlib.util.spec_from_file_location("cathorizon_081_private_plan", BASE_PATH)
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)


def historical(name: str, version: tuple[int, int, int] = (0, 8, 1)) -> bool:
    versions = [tuple(map(int, item)) for item in re.findall(
        r"(?<![0-9.])(\d+)\.(\d+)\.(\d+)(?=$|[-_/.])", name)]
    if name.startswith("tools/"):
        versions += [tuple(map(int, item)) for item in re.findall(
            r"(?:^|[_-])(\d)(\d)(\d)(?=[_.-]|$)", Path(name).name)]
    return any(item < version for item in versions)


def json_bytes(document, previous: bytes) -> bytes:
    text = json.dumps(document, ensure_ascii=False, indent=2) + "\n"
    return text.replace("\n", "\r\n").encode("utf-8") if b"\r\n" in previous else text.encode("utf-8")


class Plan(BASE.Plan):
    def __init__(self, root: Path):
        super().__init__(root.resolve())
        self.baseline = {}
        self.tag_bytes = {}
        for name, expected in TAG_PINS.items():
            result = subprocess.run(
                ["git", "--no-optional-locks", "-C", str(self.root / "github"),
                 "cat-file", "blob", TAG_COMMIT + ":" + name],
                capture_output=True, check=True, timeout=30)
            require(digest(result.stdout) == expected, "Published baseline identity differs: " + name)
            self.tag_bytes[name] = result.stdout
            self.baseline[name] = json.loads(result.stdout)
        require(digest(self.read(PREVIOUS_INPUTS)) == TAG_PINS[PREVIOUS_INPUTS],
                "Published 0.8.0 compiled manifest changed")
        self.read("tools/sync_080_provenance.py")
        require(digest(self.observed["tools/sync_080_provenance.py"]) ==
                "89d7f68618bd6abeb4ddbfc586653fe093c83a7d57c682c8894920971f704ce0",
                "Frozen sync_080 helper changed")
        self.read("tools/sync_030_provenance.py")
        raw = self.read(PUBLISHED_DOCS)
        require(digest(raw) == PUBLISHED_DOCS_SHA256, "Pinned post-publication documentation receipt changed")
        self.published_docs = json.loads(raw)
        require(self.published_docs.get("version") == PREVIOUS_VERSION
                and self.published_docs.get("success") is True
                and self.published_docs.get("publication", {}).get("commit") == TAG_COMMIT,
                "Post-publication documentation does not bind the published baseline")

    def tag_read(self, name: str) -> bytes:
        if name not in self.tag_bytes:
            result = subprocess.run(
                ["git", "--no-optional-locks", "-C", str(self.root / "github"),
                 "cat-file", "blob", TAG_COMMIT + ":" + name],
                capture_output=True, check=True, timeout=30)
            self.tag_bytes[name] = result.stdout
        return self.tag_bytes[name]

    def put(self, name: str, raw: bytes) -> None:
        require(name in WRITABLE, "Write outside the assigned inventory scope: " + name)
        super().put(name, raw)


def version_blockers(plan: Plan) -> list[str]:
    blockers = []
    fields = [("source/VERSION", r"^(\d+\.\d+\.\d+)\r?\n?$")]
    for crate in ("desktop", "installer"):
        for extension in ("toml", "lock"):
            fields.append((f"native/{crate}/Cargo.{extension}",
                           rf'name = "cathorizon-{crate}"\r?\nversion = "(\d+\.\d+\.\d+)"'))
    for name in SHARED_BUILD_TOOLS:
        fields.append((name, r"\[string\]\$Version = '(\d+\.\d+\.\d+)'"))
    fields.append(("source/packages/cli/script/v5-web-assets.ts",
                   r'process\.env\.OPENCODE_VERSION \?\? "(\d+\.\d+\.\d+)"'))
    for name, pattern in fields:
        current = plan.read(name).decode("utf-8")
        previous = plan.tag_read(name).decode("utf-8")
        old_matches = list(re.finditer(pattern, previous, re.M))
        require(len(old_matches) == 1 and old_matches[0].group(1) == PREVIOUS_VERSION,
                "Unexpected published version field: " + name)
        start, end = old_matches[0].span(1)
        expected = previous[:start] + VERSION + previous[end:]
        if re.findall(pattern, current, re.M) != [VERSION]:
            blockers.append("Main must finalize version 0.8.1: " + name)
        elif current != expected:
            blockers.append("Change outside the single own-version field: " + name)
    # All five inventories must describe 0.8.1; only these version fields change.
    for name, key in ((CURRENT, "version"), (RECOVERY, "productVersion"), (RESOURCES, "version")):
        actual = plan.document(name)
        expected = copy.deepcopy(plan.baseline[name])
        expected[key] = VERSION
        require(actual in (plan.baseline[name], expected), "Recovery inventory changed outside its version field: " + name)
        plan.put(name, json_bytes(expected, plan.read(name)))
    return blockers


def delivery_records(plan: Plan, evidence: list[str]) -> tuple[list[dict], list[str]]:
    rows, blockers = [], []
    for old in plan.baseline[INTEGRATION]["deliveryInputs"]:
        name = old["path"]
        BASE.EXPORTER.delivery_path_parts(name)
        raw = plan.read(name)
        public = BASE.EXPORTER.public_report_content(name, raw, root=plan.root)
        public_pair = (old["sha256"], old["bytes"])
        local_pair = (old.get("localSha256", old["sha256"]), old.get("localBytes", old["bytes"]))
        if name in BRANCH_DOCUMENTS:
            matches = [row for row in plan.published_docs["subjects"] if row["path"] == name]
            previous = [row for row in plan.published_docs["previous_published_subjects"] if row["path"] == name]
            require(len(matches) == len(previous) == 1, "One exact document identity required: " + name)
            require((previous[0]["sha256"], previous[0]["bytes"]) == public_pair,
                    "Post-publication receipt does not preserve the tag document identity: " + name)
            require((digest(raw), len(raw)) == (matches[0]["sha256"], matches[0]["bytes"]),
                    "Post-publication document bytes differ from pinned receipt: " + name)
            row = dict(old, sha256=digest(public), bytes=len(public), localSha256=digest(raw),
                       localBytes=len(raw), publicReportSanitized=public != raw)
        elif name in SHARED_BUILD_TOOLS:
            row = dict(old, sha256=digest(public), bytes=len(public), localSha256=digest(raw),
                       localBytes=len(raw), publicReportSanitized=public != raw)
        else:
            row = copy.deepcopy(old)
            if (digest(raw), len(raw)) not in (public_pair, local_pair) or (digest(public), len(public)) != public_pair:
                blockers.append("Frozen delivery row/bytes differ from the 0.8.0 tag: " + name)
        rows.append(row)
    additions = {"tools/sync_081_provenance.py": "Bounded 0.8.1 inventory plan over the independently pinned published 0.8.0 baseline"}
    for name in evidence:
        require(re.fullmatch(r"analysis/(?:release-0\.8\.1-[A-Za-z0-9._-]+\.(?:json|md)|version-0\.8\.1-validation\.md)", name),
                "Only completed root 0.8.1 evidence may be selected")
        require(name not in (ENGINE_INPUTS, "analysis/release-0.8.1-team.json"),
                "Do not select a missing compiled manifest or the mutable team receipt")
        additions[name] = "Completed 0.8.1 evidence; preserve its scope and failures"
    baseline_paths = {row["path"] for row in plan.baseline[INTEGRATION]["deliveryInputs"]}
    for row in plan.document(INTEGRATION)["deliveryInputs"]:
        name = row["path"]
        if name not in baseline_paths and name != "tools/sync_081_provenance.py":
            require(re.fullmatch(r"analysis/(?:release-0\.8\.1-[A-Za-z0-9._-]+\.(?:json|md)|version-0\.8\.1-validation\.md)", name)
                    and name not in (ENGINE_INPUTS, "analysis/release-0.8.1-team.json"),
                    "Unexpected delivery addition outside 0.8.1 evidence: " + name)
            additions.setdefault(name, "Completed 0.8.1 evidence; preserve its scope and failures")
    for name, reason in additions.items():
        BASE.EXPORTER.delivery_path_parts(name)
        raw = plan.read(name)
        public = BASE.EXPORTER.public_report_content(name, raw, root=plan.root)
        rows.append(dict(path=name, sha256=digest(public), bytes=len(public), localSha256=digest(raw),
                         localBytes=len(raw), publicReportSanitized=raw != public, reason=reason))
    return sorted(rows, key=lambda row: row["path"]), blockers


def build_plan(root: Path, revision: str, evidence: list[str], compiled_manifest: Path | None = None):
    require(re.fullmatch(r"[0-9A-Za-z._-]{1,80}", revision), "Explicit bounded build revision required")
    plan = Plan(root)
    blockers = version_blockers(plan)
    deliveries, delivery_errors = delivery_records(plan, evidence)
    blockers.extend(delivery_errors)
    old = plan.baseline[INTEGRATION]
    expected_integration = copy.deepcopy(old)
    web = copy.deepcopy(plan.baseline[WEB])
    prior = plan.baseline[PREVIOUS_INPUTS]
    sources, assets = BASE.VERIFIER.compiled_records(prior, PREVIOUS_VERSION)
    controlled = UI_FILES | SOURCE_VERSION_FILES | {
        name.removeprefix("source/") for name in (CURRENT, RECOVERY, RESOURCES, WEB)}
    changed = []
    for row in sources + assets:
        raw = plan.read("source/" + row["path"])
        if (digest(raw), len(raw)) != (row["sha256"].lower(), row["bytes"]):
            changed.append(row["path"])
            if row["path"] not in controlled:
                blockers.append("Unassigned source/asset change relative to the published baseline: " + row["path"])
    # This is a historical delta check only; no 0.8.1 executable is inferred.
    web_names = {row["path"] for row in web["files"]}
    actual_web_names = set()
    asset_root = plan.root / "source/packages/v5-web/assets"
    for directory, children, files in os.walk(asset_root, followlinks=False):
        for child in children:
            child_path = Path(directory) / child
            metadata = child_path.lstat()
            require(not child_path.is_symlink() and not getattr(metadata, "st_file_attributes", 0) & 0x400,
                    "Linked asset directory refused")
        actual_web_names.update((Path(directory) / name).relative_to(asset_root).as_posix() for name in files)
    require(actual_web_names == web_names, "The two-file patch must not add or remove web assets")
    adaptations = {row["path"]: row for row in expected_integration["manualAdaptations"]}
    for row in web["files"]:
        name = "packages/v5-web/assets/" + row["path"]
        if name in UI_FILES:
            require(row.get("license") == "NOASSERTION", "Recovered UI attribution must remain NOASSERTION")
            raw = plan.read("source/" + name)
            row.update(sha256=digest(raw), bytes=len(raw))
            if name not in adaptations:
                adaptations[name] = dict(path=name, reason="0.8.1 provider dialog viewport height and scrolling fix",
                    license="NOASSERTION", origin="cathorizon_adaptation_of_recovered_source",
                    sourceRepresentation="adapted_generated_web_asset_not_original_tsx")
    for name in UI_FILES | SOURCE_VERSION_FILES:
        raw = plan.read("source/" + name)
        require(name in adaptations, "Expected inventoried patch/version path: " + name)
        adaptations[name].update(sha256=digest(raw), bytes=len(raw))
    for row in list(adaptations.values()) + expected_integration["sourceModules"]:
        raw = plan.read("source/" + row["path"])
        expected_hash = row.get("sha256", row.get("finalSha256"))
        if (digest(raw), len(raw)) != (expected_hash, row["bytes"]):
            blockers.append("Unassigned inventoried source/test changed: " + row["path"])
    web["version"] = VERSION
    expected_integration.update(version=VERSION, buildRevision=revision,
        manualAdaptations=sorted(adaptations.values(), key=lambda row: row["path"]),
        currentIntegrationSha256=digest(plan.effective(CURRENT)), deliveryInputs=deliveries,
        runtimeParityVerified=False)
    history = expected_integration.setdefault("historicalProductReleases", [])
    previous = expected_integration.get("previousProductRelease")
    if previous and previous not in history:
        history.append(previous)
    expected_integration["previousProductRelease"] = dict(version=PREVIOUS_VERSION,
        buildRevision=old["buildRevision"], integrationSha256=TAG_PINS[INTEGRATION],
        compiledInputManifest=PREVIOUS_INPUTS, compiledInputManifestSha256=TAG_PINS[PREVIOUS_INPUTS],
        evidenceScope="Published 0.8.0 baseline identities; not validation of the 0.8.1 patch")
    archive = expected_integration["sourceArchive"]
    archive.update(compiledInputManifest=ENGINE_INPUTS, compiledInputManifestGeneratedAfterBuild=True)
    required = {"source/" + row["path"] for row in expected_integration["sourceModules"] + list(adaptations.values())}
    required.update("source/" + row["path"] for row in plan.document(CURRENT)["files"])
    required.update("source/" + row["path"] for row in plan.document(RESOURCES)["resources"])
    required.update("source/packages/v5-web/assets/" + row["path"] for row in web["files"])
    required.update(BASE.FIXED_INPUTS)
    required.add("LICENSE")
    required.update(row["path"] for row in deliveries)
    archive["requiredInputFiles"] = len(required)
    current_integration = plan.document(INTEGRATION)
    current_web = plan.document(WEB)
    if current_integration.get("version") == PREVIOUS_VERSION:
        require(digest(plan.read(INTEGRATION)) == TAG_PINS[INTEGRATION], "Unsealed inventory diverges from the pinned tag")
        require(digest(plan.read(WEB)) == TAG_PINS[WEB], "Unsealed web metadata diverges from the pinned tag")
    else:
        require(current_integration.get("version") == VERSION, "Unexpected inventory version")
        require(current_web == web, "Sealed web identity/origin changed; do not reseal compiled assets")
        old_rows = {row["path"]: row for row in old["deliveryInputs"]}
        branch_rows = {row["path"]: row for row in deliveries if row["path"] in BRANCH_DOCUMENTS}
        frozen_old = {name: branch_rows.get(name, row) for name, row in old_rows.items() if historical(name)}
        frozen_current = {row["path"]: row for row in current_integration["deliveryInputs"] if historical(row["path"])}
        require(json.dumps(frozen_current, sort_keys=True) == json.dumps(frozen_old, sort_keys=True),
                "Frozen historical delivery paths or metadata changed")
        source_fields = {key: value for key, value in expected_integration.items() if key not in ("deliveryInputs", "sourceArchive")}
        require(all(current_integration.get(key) == value for key, value in source_fields.items()),
                "Sealed source metadata differs from the bounded plan")
    if blockers:
        raise ValueError("Seal blocked without writes:\n" + "\n".join(blockers))
    if compiled_manifest is not None:
        name = compiled_manifest.resolve().relative_to(plan.root).as_posix()
        require(name == ENGINE_INPUTS, "Delivery-only requires the new 0.8.1 compiled manifest, never 0.8.0")
        captured = plan.document(name)
        compiled_sources, compiled_assets = BASE.VERIFIER.compiled_records(captured, VERSION)
        require(current_integration.get("version") == VERSION, "Compile only after the 0.8.1 source seal")
        for row in compiled_sources + compiled_assets:
            raw = plan.read("source/" + row["path"])
            require((digest(raw), len(raw)) == (row["sha256"].lower(), row["bytes"]),
                    "0.8.1 compiled input changed: " + row["path"])
        require({row["path"] for row in compiled_assets} == {"packages/v5-web/assets/" + name for name in web_names},
                "0.8.1 manifest does not cover the exact web asset set")
    elif (plan.root / ENGINE_INPUTS).exists():
        require(current_integration == expected_integration and current_web == web,
                "A new compiled manifest exists; use --delivery-only --compiled-inputs")
    plan.put(INTEGRATION, json_bytes(expected_integration, plan.read(INTEGRATION)))
    plan.put(WEB, json_bytes(web, plan.read(WEB)))
    if compiled_manifest is not None:
        require(set(plan.writes) <= {INTEGRATION}, "Delivery-only cannot rewrite compiled web metadata")
    plan.assert_unchanged()
    return plan, dict(ok=True, version=VERSION, scope="delivery-only" if compiled_manifest else "bounded-prebuild",
        build_revision=revision, tag_baseline_commit=TAG_COMMIT, tag_baseline_sha256=TAG_PINS[INTEGRATION],
        previous_compiled_manifest_sha256=TAG_PINS[PREVIOUS_INPUTS], previous_manifest_used_as_081_validation=False,
        historical_delta_paths=changed, allowed_ui_paths=sorted(UI_FILES), license_retained="NOASSERTION",
        preserved_pre080_history_rows=sum(historical(row["path"], (0, 8, 0)) for row in old["deliveryInputs"]),
        preserved_published_delivery_rows=len(old["deliveryInputs"]), planned_writes=sorted(plan.writes),
        postpublication_document_rows=sorted(BRANCH_DOCUMENTS), postpublication_receipt_sha256=PUBLISHED_DOCS_SHA256,
        product_build_or_runtime_accepted=False)


def apply(plan: Plan):
    plan.assert_unchanged()
    if not plan.writes:
        return None
    backup = plan.root / "analysis" / ("provenance-0.8.1-preimage-" + uuid.uuid4().hex)
    backup.mkdir(exist_ok=False)
    staged, replaced = [], []
    try:
        for name in sorted(plan.writes):
            original = plan.observed[name]
            saved = backup / name
            saved.parent.mkdir(parents=True, exist_ok=True)
            with saved.open("xb") as stream:
                stream.write(original)
            target = BASE.safe_file(plan.root, name)
            descriptor, temporary = tempfile.mkstemp(prefix=".provenance-081-", dir=target.parent)
            with os.fdopen(descriptor, "wb") as stream:
                stream.write(plan.writes[name])
                stream.flush()
                os.fsync(stream.fileno())
            staged.append((name, Path(temporary)))
        plan.assert_unchanged()
        for name, temporary in staged:
            target = BASE.safe_file(plan.root, name)
            require(target.read_bytes() == plan.observed[name], "Concurrent inventory edit preserved: " + name)
            os.replace(temporary, target)
            replaced.append(name)
    except BaseException:
        for name in reversed(replaced):
            target = BASE.safe_file(plan.root, name)
            if target.read_bytes() == plan.writes[name]:
                descriptor, temporary = tempfile.mkstemp(prefix=".provenance-081-rollback-", dir=target.parent)
                with os.fdopen(descriptor, "wb") as stream:
                    stream.write(plan.observed[name])
                    stream.flush()
                    os.fsync(stream.fileno())
                os.replace(temporary, target)
        raise
    finally:
        for _, temporary in staged:
            if temporary.exists():
                temporary.unlink()
    return backup.relative_to(plan.root).as_posix()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--dry-run", action="store_true")
    modes.add_argument("--check-only", action="store_true")
    modes.add_argument("--apply", action="store_true")
    parser.add_argument("--frozen", action="store_true")
    parser.add_argument("--version", choices=[VERSION], default=VERSION)
    parser.add_argument("--build-revision", default="081-provider-dialog-candidate-1")
    parser.add_argument("--include-evidence", action="append", default=[])
    parser.add_argument("--delivery-only", action="store_true")
    parser.add_argument("--compiled-inputs", type=Path)
    args = parser.parse_args()
    require(not args.apply or args.frozen, "--apply requires --frozen after all owners stop editing")
    require(args.delivery_only == bool(args.compiled_inputs), "--delivery-only requires --compiled-inputs and vice versa")
    plan, report = build_plan(ROOT, args.build_revision, args.include_evidence, args.compiled_inputs)
    report["mode"] = "apply" if args.apply else "check-only" if args.check_only else "dry-run"
    if args.apply:
        report["preimage_backup"] = apply(plan)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return int(args.check_only and bool(plan.writes))


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError) as error:
        print(json.dumps(dict(ok=False, version=VERSION, error=str(error)), ensure_ascii=True), file=sys.stderr)
        raise SystemExit(1)
