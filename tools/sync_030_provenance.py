#!/usr/bin/env python3
"""Plan or seal CatHorizon 0.3.0 provenance after all source owners freeze inputs.

Default: read-only. --apply requires --frozen and preserves exact preimages.
Before compilation, synchronize all five inventories. After compilation use
--delivery-only --compiled-inputs PATH: verify every captured input and update
only integration.json delivery records. Sources and captured manifests remain intact.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import sys
import tempfile
import uuid


ROOT = Path(__file__).resolve().parents[1]
EXPORT_SPEC = importlib.util.spec_from_file_location("cathorizon_source_export", ROOT / "tools/make_source_archive.py")
EXPORTER = importlib.util.module_from_spec(EXPORT_SPEC)
EXPORT_SPEC.loader.exec_module(EXPORTER)
VERIFY_SPEC = importlib.util.spec_from_file_location("cathorizon_compiled_input_verifier", ROOT / "tools/verify_release.py")
VERIFIER = importlib.util.module_from_spec(VERIFY_SPEC)
VERIFY_SPEC.loader.exec_module(VERIFIER)
MODULE_ORIGIN = "current_artifact_embedded_source_representation"
RESOURCE_ORIGIN = "current_artifact_text_resource_restored_to_import_path"
REFERENCE_VERSION = "5.0.1"
REFERENCE_REVISION = "5.0.1-recovered.2"
FIXED_INPUTS = {
    "source/packages/v5-web/provenance.json",
    "source/packages/v5-recovery/provenance.json",
    "source/packages/v5-recovery/resources.json",
    "source/packages/v5-recovery/current-integration.json",
    "source/script/smoke-v5.ps1", "source/script/check-v5.mjs", "source/LICENSE",
}
PRODUCT_ADAPTATIONS = {
    "VERSION": "Freeze the CatHorizon product version as an explicitly hashed build input",
    "packages/cli/script/opencode-pty.ts": "Resolve and hash the locked native PTY helper for the selected compilation target",
    "packages/core/src/models-dev/snapshot.txt": "Preserve the complete current model snapshot and existing CatHorizon additions as an explicitly hashed input",
    "packages/v5-recovery/README.md": "Document current source provenance, independent browser sources and build contracts",
    "packages/v5-web/README.md": "Document current generated web assets and their provenance",
    "packages/cli/src/index.ts": "Preserve CatHorizon configuration bootstrap import and process.title; remaining entrypoint behavior matches the current reference in the lead's bounded comparison",
    "packages/plugin/src/runtime-modules.ts": "Preserve the source generator used by the CLI builder; importing its recovered build replacement would remove the generator export",
    "packages/cli/script/build.ts": "Inventory all 136 recovered transformed JSX sources, apply the recovered-source loader to 135 and restore the CatHorizon update-preflight TSX for normal Solid transformation of its 22 JSX literals; set root=source and Photon define, require full Scalar/Swagger assets, emit input hashes and recheck source preimages",
    "packages/cli/src/services/update-preflight.tsx": "Restore this source as CatHorizon-authored TSX; keep it out of the recovered transformed-source loader and let Solid transform its 22 JSX literals",
    "packages/core/src/cathorizon-prompt-enhancer.ts": "Preserve the preexisting CatHorizon optional prompt enhancer, original text and exact-output exclusions during current source integration",
    "packages/core/src/persistent-pty/pty-binding.ts": "Replace the original build machine's absolute binding with createRequire resolution of @opencode/pty and its platform package, reading version and SHA-256 from installed files; retain the builder's compile-time file binding substitution",
    "packages/plugin-browser/src/connection.ts": "Connect the Rust-host browser tools to a dedicated external Chromium session, preserving the canonical browser RPC attachment path and permission ownership",
    "packages/plugin-browser/src/tools.ts": "Preserve browser, server-file read and external-directory permission checks before dispatch to the dedicated external browser",
    "packages/plugin-browser/README.md": "Document the dedicated external browser transport used by the Rust host, its permissions and the distinction from the Electron Review pane",
}
INDEPENDENT_BROWSER_ROOT = "packages/plugin-browser/src/external"
DELIVERY_INPUTS = {
    "tools/sync_030_provenance.py": "Current version and provenance planner/sealer; no product build",
    "tools/integrate_current_source.py": "Sealed source recovery importer with preimage preservation",
    "tools/integrate_current_web.py": "Explicit current-web migration and three-way preservation of CatHorizon assets",
    "tools/check_current_photon.build.ts": "Dedicated compiled real-worker fixture builder; not the product binary",
    "tools/check_current_photon.runtime.ts": "Dedicated Photon Ready handshake, two requests/replies and 4x2 PNG contract",
    "tools/check_current_dependency_resolution.cjs": "Read-only installed provider/Effect/plugin resolver and package identity check",
    "tools/check_current_runtime.py": "Compiled-engine checks with an isolated profile; no remote model or real PC action requested",
    "tools/inspect_current_build.py": "Static inventory using the existing REA installation; never executes the target engine",
    "tools/smoke_native.py": "Native smoke harness with explicit --expected-engine-version; retains historical 5.0.0 default",
    "tools/make_source_archive.py": "Source archive exporter with current-build exclusion",
    "tools/verify_release.py": "Release verifier requiring complete current source origins and hashes",
    "tools/test_030_provenance.py": "Synthetic provenance/export/verifier contracts; no product build, application, model or personal profile",
    "tools/build_release.ps1": "Release coordinator requiring exact compiled engine/source/web inputs before Source ZIP creation",
    "tools/check_current_composer_ui.py": "Compiled composer controls and persistence with a local enhancer fixture and a browser-only YouTube bridge mock",
    "tools/check_current_gateway_protocols.py": "Messages and Responses ingress contracts against a compiled engine with local HTTP fixtures",
    "analysis/release-0.3.0-photon-contract.json": "Dedicated compiled Photon evidence; product_binary_validated remains false",
}
OPTIONAL_EVIDENCE = {
    "analysis/release-0.3.0-core-integration.md": "Auxiliary 1 source merge decisions, static model/JB coverage and bounded fixture results",
    "analysis/release-0.3.0-source-tests-coverage.json": "Static recovered-source, model identifier and local jailbreak coverage; no upstream inference",
    "analysis/release-0.3.0-source-tests.json": "Source contract tests and static coverage summary; preserves recorded incomplete or failed scope",
    "analysis/release-0.3.0-source-tests-final.json": "Completed QA snapshot; preserve its reported failures or incomplete scopes without treating the filename as approval",
    "analysis/release-0.3.0-source-tests-final-coverage.json": "Completed QA static coverage snapshot for recovered sources, model IDs and local jailbreak payloads; no inference",
    "analysis/release-0.3.0-core-diagnostics.json": "Source diagnostic comparison; not a global typecheck approval",
    "analysis/release-0.3.0-dependency-resolution-postinstall.json": "Lead's read-only installed provider/Effect/plugin resolution after frozen installation",
    "analysis/release-0.3.0-native-build.json": "Lead's source-built host tests and self-test; not GUI or installer validation",
    "analysis/release-0.3.0-native-regressions.json": "Existing bridge and offline network contracts; no real WARP installation or connection",
    "analysis/release-0.3.0-reference-preservation.json": "Full read-only verification of the sealed recovery reference",
    "analysis/release-0.3.0-pty-binding.json": "Four local fake-helper binding checks; no helper executed",
    "analysis/current-web-integration/report.json": "Current web asset migration and three-way preservation report; screenshots not implied",
    "analysis/current-web-integration/pet-contracts.json": "Pet component contract tests for dog/cat and saved display choice; no screenshot",
    "analysis/current-tui-integration/report.json": "TUI and pet state integration hashes and isolated tests; screenshots remain pending",
    "analysis/release-0.3.0-provenance-tool-tests-v5.json": "Synthetic current provenance, archive sanitization and exact five-inventory sync regression checks",
    "analysis/release-0.3.0-release-verifier-regression-v3.json": "Release-verifier immutable regression results after deliveryInputs sanitization support",
    "analysis/release-0.3.0-provenance-export-final.json": "Final synthetic provenance/export/verifier tests; no real source synchronization or product execution",
    "analysis/release-0.3.0-release-verifier-regression-export-final.json": "Six historical release-verifier counterexamples retained in the final export tool revision",
    "analysis/release-0.3.0-source-tests-final-v2.json": "Completed HTTP/pet follow-up source contracts; earlier failed snapshots remain historical",
    "analysis/release-0.3.0-source-tests-final-v2-coverage.json": "Static source/model/JB coverage from the completed QA follow-up; no remote inference",
    "analysis/release-0.3.0-ui-source-review.json": "UI dependency graph, callbacks and CSP source review; distinguish static policy from runtime evidence",
    "analysis/release-0.3.0-installer-unit.json": "Ten installer library tests; no setup GUI or installation executed",
    "analysis/release-0.3.0-engine-build-candidate-1.json": "Compiled candidate engine identity; build alone does not validate runtime",
    "analysis/release-0.3.0-engine-inventory-candidate-1.json": "Static inventory of 717 modules and 2034 regions; worker, WASM and web archive embedding",
    "analysis/release-0.3.0-runtime-candidate-1.json": "24 compiled-engine API/settings/bypass checks; no remote model or real PC action",
    "analysis/release-0.3.0-studio-candidate-1.json": "35 compiled frontend/HTTP checks and 15 screenshot references, including dog/cat pets",
    "analysis/release-0.3.0-composer-ui-candidate-2.json": "21 compiled composer UI checks; local enhancer fixture and browser-only YouTube opener mock",
    "analysis/release-0.3.0-browser-final-smoke.json": "11 real-browser checks on frozen source with loopback fixtures; not the integrated executable",
    "analysis/release-0.3.0-gateway-protocols-candidate-1.json": "Compiled gateway protocol fixture evidence; no external inference",
    "analysis/release-0.3.0-gateway-candidate-1/result.json": "56 compiled gateway fixture contracts, authentication and model exclusions",
    "analysis/release-0.3.0-contracts-candidate-2/result.json": "Five compiled engine fixture contracts including local Auto JB generation; no remote inference",
    "analysis/release-0.3.0-native-smoke-candidate-2/result.json": "Native WebView2 ready UI and matched WM_CLOSE, with isolated plugin exclusions; no installation",
    "analysis/release-0.3.0-engine-inventory-candidate-1.json": "Static inventory of the exact compiled engine and verified Bun regions; engine not executed",
    "analysis/release-0.3.0-engine-rea-candidate-1.json": "Complete retained REA Evidence for static Bun engine inventory; target not executed",
    "analysis/release-0.3.0-native-smoke-candidate-1/result.json": "Preserved initial isolated native smoke attempt and its listener-monitor failure",
    "analysis/integration-0.3.0/agent3-network-host.json": "Network, preference and PC tool merge report; distinct from the final browser adapter evidence",
    "analysis/integration-0.3.0/agent3-browser-freeze.json": "Frozen independent external browser adapter inputs and bounded test evidence",
    "analysis/release-0.3.0-installer-unit.json": "Installer library tests; setup GUI and installation were not executed",
    "analysis/release-0.3.0-operator-files-preserved.json": "Sanitized configuration fingerprint comparison; private values are not retained",
    "analysis/version-0.3.0-validation.md": "Validation scope, evidence boundaries and pending delivery steps",
    "analysis/release-0.3.0-contracts-candidate-2/result.json": "Five compiled-engine contracts including local Auto JB generation, persistence and pairing; no remote inference",
    "analysis/release-0.3.0-composer-ui-candidate-2.json": "21 compiled composer UI checks; custom rules and modes persist; YouTube uses only a browser fixture",
    "analysis/release-0.3.0-operator-files-preserved.json": "Operator configuration fingerprints match their baseline; credential values were not retained",
    "analysis/integration-0.3.0/agent3-browser-freeze.json": "Exact frozen browser adapter inputs and bounded validation; preserve capability exclusions",
    "analysis/integration-0.3.0/agent3-network-host.json": "Historical network merge and transport fixtures; browser status superseded by its freeze report",
    "analysis/version-0.3.0-validation.md": "Current candidate validation, evidence boundaries and pending setup/installation/publication",
    "analysis/release-0.3.0-delivery-only-guards.json": "Synthetic post-build delivery synchronization guards preserving captured source/web manifests",
    "analysis/release-0.3.0-installer-ui-candidate-1/report.json": "Preserved real installer UI attempt; legacy title assertion failed; no installation",
    "analysis/release-0.3.0-installer-ui-candidate-2/report.json": "Real installer WebView2 title, branding, screenshot and captured IPC checks; no installation",
    "analysis/release-0.3.0-installation-summary.json": "Authorized real installation and reinstallation, approved payload binding and installed application smoke; private recovery content excluded",
    "analysis/release-0.3.0-installation-review.json": "Independent review of the authorized installation evidence; no further installation or model execution",
}


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def safe_file(base: Path, name: str) -> Path:
    relative = PurePosixPath(name)
    if (not name or relative.is_absolute() or "\\" in name
            or any(part in {"", ".", ".."} or ":" in part for part in name.split("/"))):
        raise ValueError(f"Unsafe relative path: {name!r}")
    path = base.joinpath(*relative.parts)
    for candidate in [*reversed(path.parents), path]:
        info = candidate.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & 0x400:
            raise ValueError(f"Linked input refused: {candidate}")
    if not path.is_file():
        raise ValueError(f"Regular file required: {path}")
    return path


class Plan:
    def __init__(self, root: Path):
        self.root = root
        self.observed: dict[str, bytes] = {}
        self.writes: dict[str, bytes] = {}

    def read(self, name: str) -> bytes:
        data = safe_file(self.root, name).read_bytes()
        if name in self.observed and self.observed[name] != data:
            raise ValueError(f"Input changed during planning: {name}")
        self.observed[name] = data
        return data

    def effective(self, name: str) -> bytes:
        return self.writes.get(name) if name in self.writes else self.read(name)

    def document(self, name: str) -> dict:
        return json.loads(self.read(name).decode("utf-8-sig"))

    def put(self, name: str, data: bytes) -> None:
        if data != self.read(name):
            self.writes[name] = data

    def put_json(self, name: str, data: dict) -> None:
        old = self.read(name)
        text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
        if b"\r\n" in old:
            text = text.replace("\n", "\r\n")
        self.put(name, text.encode("utf-8"))

    def assert_unchanged(self) -> None:
        for name, before in self.observed.items():
            if safe_file(self.root, name).read_bytes() != before:
                raise ValueError(f"Input changed after planning: {name}")


def check_versions(plan: Plan, version: str) -> None:
    """Version inputs must already be stable before any native or engine build."""
    fields = [("source/VERSION", r"^(\d+\.\d+\.\d+)\r?\n?$")]
    for crate in ("desktop", "installer"):
        for extension in ("toml", "lock"):
            fields.append((
                f"native/{crate}/Cargo.{extension}",
                rf'name = "cathorizon-{crate}"\r?\nversion = "(\d+\.\d+\.\d+)"',
            ))
    for name in ("tools/build_source.ps1", "tools/build_release.ps1"):
        fields.append((name, r"\[string\]\$Version = '(\d+\.\d+\.\d+)'"))
    fields.append(("source/packages/cli/script/v5-web-assets.ts", r'process\.env\.OPENCODE_VERSION \?\? "(\d+\.\d+\.\d+)"'))
    for name, pattern in fields:
        matches = re.findall(pattern, plan.read(name).decode("utf-8"), re.MULTILINE)
        if matches != [version]:
            raise ValueError(f"Finalize product version {version} before freezing inputs: {name}; found {matches}")


def reference_metadata(plan: Plan, current: dict, reference: Path) -> tuple[dict, dict]:
    if reference.is_relative_to(plan.root) or reference == plan.root:
        raise ValueError("Reference must remain outside the destination")
    assembly_path = safe_file(reference, "source/current-recovery/assembly.json")
    assembly_bytes = assembly_path.read_bytes()
    seal_bytes = safe_file(reference, "delivery-manifest-5.0.1-recovered.2.json").read_bytes()
    if (sha(assembly_bytes) != current["reference_assembly_sha256"]
            or sha(seal_bytes) != current["reference_seal_sha256"]):
        raise ValueError("Reference indexes differ from the initial import")
    assembly = json.loads(assembly_bytes)
    seal = json.loads(seal_bytes)
    if seal.get("revision") != REFERENCE_REVISION:
        raise ValueError("Unexpected recovery revision")
    origins = {row["path"]: row for row in assembly["files"]}
    sealed = {row["path"]: row for row in seal["files"]}
    for row in current["files"]:
        name = row["path"]
        record = sealed.get("source/" + name, {})
        if record.get("sha256") != row["reference_sha256"] or record.get("size") != row["reference_bytes"]:
            raise ValueError(f"Reference seal differs for {name}")
        data = safe_file(reference / "source", name).read_bytes()
        if sha(data) != row["reference_sha256"] or len(data) != row["reference_bytes"]:
            raise ValueError(f"Sealed reference input changed: {name}")
        if row["origin"] in {MODULE_ORIGIN, RESOURCE_ORIGIN}:
            origin = origins.get(name, {})
            if origin.get("origin") != row["origin"] or origin.get("sha256") != row.get("recovered_sha256"):
                raise ValueError(f"Recovered origin differs from assembly: {name}")
    return assembly, origins


def dependency_alignment(plan: Plan) -> dict:
    plugin = plan.document("source/packages/plugin/package.json")
    version = plugin["dependencies"]["@ai-sdk/provider"]
    lock = plan.read("source/bun.lock").decode("utf-8")
    match = re.search(r'"packages/plugin"\s*:\s*\{.*?"@ai-sdk/provider"\s*:\s*"([^"]+)"', lock, re.DOTALL)
    locked = match.group(1) if match else None
    return {"plugin_provider": version, "locked_plugin_provider": locked,
            "aligned": version == locked == "3.0.19", "lock_sha256": sha(lock.encode("utf-8")),
            "lock_modified_by_sync": False, "dependencies_installed_by_sync": False}


def independent_browser_files(root: Path) -> list[str]:
    """Collect the owner's new adapter at final freeze, never rewrite its sources."""
    directory = root / "source" / INDEPENDENT_BROWSER_ROOT
    EXPORTER.checked_directory(directory)
    selected = []
    for base, children, filenames in os.walk(directory, followlinks=False, onerror=EXPORTER.raise_walk_error):
        for child in children:
            EXPORTER.checked_directory(Path(base) / child)
        for filename in filenames:
            target = Path(base) / filename
            EXPORTER.checked_file(target)
            selected.append(target.relative_to(root / "source").as_posix())
    if not selected:
        raise ValueError("The independent external browser adapter has no source inputs")
    if len({name.casefold() for name in selected}) != len(selected):
        raise ValueError("Duplicate independent browser input paths")
    return sorted(selected)


def delivery_records(plan: Plan) -> list[dict]:
    delivery = dict(DELIVERY_INPUTS)
    for name, reason in OPTIONAL_EVIDENCE.items():
        if (plan.root / name).is_file():
            delivery[name] = reason
    records = []
    for name, reason in sorted(delivery.items()):
        EXPORTER.delivery_path_parts(name)
        data = plan.read(name)
        exported = EXPORTER.public_report_content(name, data, root=plan.root)
        records.append({"path": name, "sha256": sha(exported), "bytes": len(exported), "reason": reason,
                        "localSha256": sha(data), "localBytes": len(data), "publicReportSanitized": exported != data})
    return records


def delivery_plan(root: Path, version: str, revision: str | None, compiled_manifest: Path) -> tuple[Plan, dict]:
    """Refresh packaging evidence without resynchronizing any compiled source input."""
    plan = Plan(root)
    manifest_name = compiled_manifest.absolute().relative_to(root.absolute()).as_posix()
    compiled_bytes = plan.read(manifest_name)
    compiled = json.loads(compiled_bytes)
    sources, web_inputs = VERIFIER.compiled_records(compiled, version)
    captured = {"source/" + row["path"] for row in sources + web_inputs}
    critical = {"source/packages/v5-recovery/current-integration.json", "source/packages/v5-web/provenance.json"}
    if not critical <= captured:
        raise ValueError("The compiled manifest must capture current-integration.json and v5-web/provenance.json")
    for row in sources + web_inputs:
        data = plan.read("source/" + row["path"])
        if sha(data) != row["sha256"].lower() or len(data) != row["bytes"]:
            raise ValueError(f"Captured input changed after compilation; rebuild required: {row['path']}")
    check_versions(plan, version)
    dependency = dependency_alignment(plan)
    integration_name = "source/packages/v5-recovery/integration.json"
    integration = plan.document(integration_name)
    current = plan.document("source/packages/v5-recovery/current-integration.json")
    web = plan.document("source/packages/v5-web/provenance.json")
    resources = plan.document("source/packages/v5-recovery/resources.json")
    if (integration.get("version") != version or integration.get("upstreamVersion") != REFERENCE_VERSION
            or current.get("hashes_synchronized") is not True or current.get("version") != version
            or web.get("version") != version):
        raise ValueError("Delivery-only mode requires the already sealed current source inventories")
    if revision is not None and integration.get("buildRevision") != revision:
        raise ValueError("Delivery-only mode preserves the source build revision")
    if integration.get("currentIntegrationSha256") != sha(plan.read("source/packages/v5-recovery/current-integration.json")):
        raise ValueError("Sealed current-integration identity differs from integration.json")
    if {row["path"] for row in web_inputs} != {"packages/v5-web/assets/" + row["path"] for row in web["files"]}:
        raise ValueError("Compiled web inputs differ from the sealed web inventory")
    integration["deliveryInputs"] = delivery_records(plan)
    integration["deliveryInputScope"] = "Completed packaging tools and explicitly selected stable evidence; team and in-progress composer reports are excluded from this hash set."
    required = {"source/" + row["path"] for row in integration["sourceModules"] + integration["manualAdaptations"] + resources["resources"]}
    required.update("source/" + row["path"] for row in current["files"])
    required.update("source/packages/v5-web/assets/" + row["path"] for row in web["files"])
    required.update(FIXED_INPUTS)
    required.add("LICENSE")
    required.update(row["path"] for row in integration["deliveryInputs"])
    integration["sourceArchive"]["requiredInputFiles"] = len(required)
    plan.put_json(integration_name, integration)
    if set(plan.writes) & captured:
        raise ValueError("Delivery synchronization would rewrite a compiled input; rebuild required")
    return plan, {"ok": True, "version": version, "upstreamVersion": REFERENCE_VERSION,
                  "build_revision": integration["buildRevision"], "scope": "delivery-only",
                  "captured_source_inputs_verified": len(sources), "captured_web_inputs_verified": len(web_inputs),
                  "compiled_manifest_sha256": sha(compiled_bytes), "engine": compiled["engine"],
                  "dependency_alignment": dependency, "delivery_inputs": len(integration["deliveryInputs"]),
                  "required_inputs": len(required), "planned_writes": sorted(plan.writes),
                  "captured_inputs_modified": False, "source_or_asset_files_modified": False,
                  "runtime_parity_verified": False}


def build_plan(root: Path, reference: Path, version: str, revision: str | None,
               registrations: list[dict]) -> tuple[Plan, dict]:
    plan = Plan(root)
    current_name = "source/packages/v5-recovery/current-integration.json"
    current = plan.document(current_name)
    if current.get("reference_version") != REFERENCE_VERSION or current.get("reference_revision") != REFERENCE_REVISION:
        raise ValueError("Expected the imported 5.0.1-recovered.2 inventory")
    paths = [row["path"] for row in current["files"]]
    if len({name.casefold() for name in paths}) != len(paths):
        raise ValueError("Duplicate current input paths")
    counts = Counter(row["origin"] for row in current["files"])
    dependency_paths = {row["path"] for row in current["files"] if row["origin"] == "reconciled_frozen_dependency_input"}
    if (counts[MODULE_ORIGIN] != 1517 or counts[RESOURCE_ORIGIN] != 22 or len(paths) != 1541
            or dependency_paths != {"bun.lock", "packages/plugin/package.json"}):
        raise ValueError("Expected 1517 modules, 22 text resources, and 2 dependency inputs")
    assembly, origins = reference_metadata(plan, current, reference)
    wire = plan.read("source/packages/core/src/app.ts").decode("utf-8")
    if not re.search(r'const\s+WIRE_VERSION\s*=\s*"2\.3\.0"', wire):
        raise ValueError("WIRE_VERSION 2.3.0 must remain unchanged")
    check_versions(plan, version)
    dependency = dependency_alignment(plan)
    current["version"] = version
    current["upstreamVersion"] = REFERENCE_VERSION
    current["reference_artifact"] = assembly["artifact"]
    current["extraction_evidence"] = assembly["inventory_evidence_id"]
    current["license_policy"] = "NOASSERTION for recovered material unless a specific preserved notice establishes its license"
    modules, resources = [], []
    for row in current["files"]:
        name = row["path"]
        data = plan.effective("source/" + name)
        origin = origins.get(name, {})
        row.update({"upstreamVersion": REFERENCE_VERSION, "final_sha256": sha(data), "final_bytes": len(data)})
        if row["origin"] in {MODULE_ORIGIN, RESOURCE_ORIGIN}:
            row["license_note"] = row.get("license_note", row.get("license", "NOASSERTION"))
            row["license"] = "NOASSERTION"
            row["source_path"] = origin["source_path"]
            row["module_index"] = origin.get("module_index")
            row["sourcemap_occurrence_id"] = origin.get("sourcemap_occurrence_id")
            row["transformed_jsx"] = bool(origin.get("transformed_jsx", False))
        row["final_state"] = "matches_sealed_reference" if row["final_sha256"] == row["reference_sha256"] else "cathorizon_adaptation"
        if row["origin"] == MODULE_ORIGIN:
            modules.append({"path": name, "origin": row["origin"], "upstreamVersion": REFERENCE_VERSION,
                            "recoveredPath": row["source_path"], "moduleIndex": row["module_index"],
                            "sourceMapOccurrence": row["sourcemap_occurrence_id"],
                            "recoveredSha256": row["recovered_sha256"], "integratedSha256": row["reference_sha256"],
                            "finalSha256": row["final_sha256"], "bytes": len(data), "license": "NOASSERTION",
                            "sourceRepresentation": "generated_jsx" if row["transformed_jsx"] else "stored_source_text"})
        elif row["origin"] == RESOURCE_ORIGIN:
            resources.append({"path": name, "recoveredPath": row["source_path"], "moduleIndex": row["module_index"],
                              "sourceSha256": row["recovered_sha256"], "referenceSha256": row["reference_sha256"],
                              "beforeSha256": row["before_sha256"], "sha256": row["final_sha256"],
                              "bytes": len(data), "upstreamVersion": REFERENCE_VERSION, "license": "NOASSERTION",
                              "action": row["final_state"]})
    current["final_state_counts"] = dict(sorted(Counter(row["final_state"] for row in current["files"]).items()))
    current["hashes_synchronized"] = True
    current["runtime_parity_verified"] = False
    recovered_jsx = current.get("transformed_jsx_files", [])
    restored_jsx_path = "packages/cli/src/services/update-preflight.tsx"
    if len(recovered_jsx) != 136 or restored_jsx_path not in recovered_jsx:
        raise ValueError("Expected 136 recovered JSX inputs including restored update-preflight TSX")
    plan.put_json(current_name, current)

    provenance_name = "source/packages/v5-recovery/provenance.json"
    provenance = plan.document(provenance_name)
    if provenance.get("upstreamVersion") == "5.0.0":
        provenance["historicalReference"] = {key: provenance[key] for key in ("upstreamVersion", "artifact", "extractionEvidence", "recoveryManifestSha256") if key in provenance}
        provenance["historicalReference"]["excluded"] = provenance.pop("excluded", [])
    provenance.update({"productVersion": version, "upstreamVersion": REFERENCE_VERSION,
                       "artifact": assembly["artifact"], "extractionEvidence": assembly["inventory_evidence_id"],
                       "recoveryManifestSha256": current["reference_assembly_sha256"], "changes": modules,
                       "currentIntegration": "current-integration.json", "license": "NOASSERTION",
                       "licenses": "Existing public and third-party notices remain; recovered-only material is NOASSERTION, including adapted output."})
    plan.put_json(provenance_name, provenance)
    resources_name = "source/packages/v5-recovery/resources.json"
    resource_doc = plan.document(resources_name)
    resource_doc.update({"version": version, "upstreamVersion": REFERENCE_VERSION, "resources": resources})
    plan.put_json(resources_name, resource_doc)

    web_name = "source/packages/v5-web/provenance.json"
    web = plan.document(web_name)
    if web.get("upstreamVersion") == "5.0.0":
        web["historicalReference"] = {key: web[key] for key in ("upstreamVersion", "artifact", "archiveSha256", "extractionEvidence") if key in web}
    old_assets = {row["path"]: dict(row) for row in web["files"]}
    recovered_assets = {row["path"]: row for row in assembly["files"] if row["origin"] == "current_artifact_generated_web_asset_not_original_tsx"}
    asset_rows = []
    web_root = root / "source/packages/v5-web/assets"
    for directory, children, filenames in os.walk(web_root, followlinks=False):
        for child in children:
            candidate = Path(directory) / child
            if candidate.is_symlink() or getattr(candidate.lstat(), "st_file_attributes", 0) & 0x400:
                raise ValueError(f"Linked asset directory: {candidate}")
        for filename in sorted(filenames):
            path = Path(directory) / filename
            relative = path.relative_to(web_root).as_posix()
            data = plan.read("source/packages/v5-web/assets/" + relative)
            row = old_assets.get(relative, {"path": relative})
            recovered = recovered_assets.get("packages/current-web/assets/" + relative)
            if recovered:
                row.update({"sourcePath": recovered["source_path"], "sourceSha256": recovered["sha256"],
                            "license": "NOASSERTION", "upstreamVersion": REFERENCE_VERSION})
                row["transformation"] = "Recovered generated web asset; CatHorizon branding, Studio, version and CSP adaptations where final hash differs; original TSX unavailable"
                for obsolete in ("compressedSourceSha256", "compressedOffset"):
                    row.pop(obsolete, None)
            elif not row.get("license"):
                row["license"] = "NOASSERTION"
            row.update({"sha256": sha(data), "bytes": len(data)})
            asset_rows.append(row)
    if not asset_rows:
        raise ValueError("Web assets are missing")
    web.update({"version": version, "upstreamVersion": REFERENCE_VERSION, "artifact": assembly["artifact"],
                "extractionEvidence": assembly["inventory_evidence_id"], "files": sorted(asset_rows, key=lambda row: row["path"]),
                "referenceAssemblySha256": current["reference_assembly_sha256"]})
    # The old archive digest describes 5.0.0; retain it only under historicalReference.
    if web.get("archiveSha256") == "9d64a204c1e51e9a56300b649734411a28c03e4faecfc3dd51fda6577b30beb0":
        web.pop("archiveSha256", None)
        web.pop("archiveModule", None)
    plan.put_json(web_name, web)

    integration_name = "source/packages/v5-recovery/integration.json"
    integration = plan.document(integration_name)
    if integration.get("upstreamVersion") == "5.0.0":
        integration["historicalReference"] = {"version": integration["version"], "upstreamVersion": "5.0.0", "buildRevision": integration.get("buildRevision")}
        for key in ("comparison", "securityDelta", "recoveredInputsVerifiedUnchanged", "runtimeUsed", "referenceRuntimeObserved"):
            if key in integration:
                integration["historicalReference"][key] = integration.pop(key)
    adaptations = {row["path"]: dict(row) for row in integration["manualAdaptations"]}
    current_by_path = {row["path"]: row for row in current["files"]}
    for name, reason in PRODUCT_ADAPTATIONS.items():
        adaptations[name] = {**adaptations.get(name, {}), "path": name, "reason": reason}
        if name in current_by_path and current_by_path[name]["origin"] in {MODULE_ORIGIN, RESOURCE_ORIGIN}:
            adaptations[name].update({"license": "NOASSERTION", "origin": "cathorizon_adaptation_of_recovered_source"})
    independent_browser = independent_browser_files(root)
    for name in independent_browser:
        if name in current_by_path or name in origins:
            raise ValueError(f"Independent browser implementation overlaps recovered material: {name}")
        adaptations[name] = {
            "path": name, "origin": "independent_cathorizon_implementation", "license": "MIT",
            "licenseFile": "LICENSE",
            "reason": "New independent CatHorizon adapter for the dedicated external Chromium window used with the Rust host; not recovered native or frontend source",
        }
    for item in registrations:
        if not isinstance(item, dict) or not isinstance(item.get("path"), str) or not item.get("reason"):
            raise ValueError("Adaptations require path and reason")
        name = item["path"].removeprefix("source/")
        adaptations[name] = {**adaptations.get(name, {}), "path": name, "reason": item["reason"]}
    module_paths = {item["path"] for item in modules}
    for row in integration["sourceModules"]:
        if row["path"] not in module_paths:
            adaptations.setdefault(row["path"], {"path": row["path"], "reason": "Preserved CatHorizon module from the previous integration"})
    for row in adaptations.values():
        data = plan.effective("source/" + row["path"])
        row["sha256"] = sha(data)
        row["bytes"] = len(data)
        recovered = current_by_path.get(row["path"], {})
        if recovered.get("origin") in {MODULE_ORIGIN, RESOURCE_ORIGIN}:
            row["license"] = "NOASSERTION"
    integration.update({"version": version, "upstreamVersion": REFERENCE_VERSION, "sourceModules": modules,
                        "manualAdaptations": sorted(adaptations.values(), key=lambda row: row["path"]),
                        "currentIntegration": "current-integration.json", "currentIntegrationSha256": sha(plan.effective(current_name)),
                        "runtimeParityVerified": False, "originalExecutableUsedAsProduct": False})
    integration["buildRevision"] = revision or (integration.get("buildRevision") if integration.get("historicalReference", {}).get("buildRevision") != integration.get("buildRevision") else "0.3.0-source-pending")
    # QA may continue editing its tools and producing new reports during the
    # candidate build. Seal only the explicit, already completed evidence above.
    integration["deliveryInputScope"] = "Frozen lead/export tools and explicitly selected completed reports. Other tools and source tests enter the ZIP through source selection; mutable QA outputs are not discovered automatically."
    integration["independentSources"] = {
        "root": INDEPENDENT_BROWSER_ROOT, "license": "MIT", "licenseFile": "LICENSE",
        "files": independent_browser,
        "recoveredMaterialLicense": "NOASSERTION; existing third-party notices retained",
    }
    delivery_rows = delivery_records(plan)
    integration["deliveryInputs"] = delivery_rows
    integration["buildContract"] = {
        "emittedManifest": "<outdir>/cli-windows-x64/cathorizon-source-inputs.json",
        "observedSourcesRecheckedAfterCompilation": True,
        "recoveredTransformedJsxCount": 136,
        "transformedJsxLoaderCount": 135,
        "restored_jsx_sources": [{"path": restored_jsx_path, "jsxLiteralCount": 22,
                                  "reason": "Restore the editable CatHorizon TSX implementation; Solid transforms its 22 JSX nodes during this build."}],
        "photonWorker": "./packages/cli/src/photon-worker.js",
        "completeScalarSwaggerRequired": True,
        "documentationAssetMinimumBytes": 1_000_000,
        "describesBuilderContractOnly": True,
        "productBuildValidated": False,
        "engineIdentityRequired": True,
        "sourceAndWebInputHashesRequired": True,
    }
    integration.setdefault("sourceArchive", {})["compiledInputManifest"] = "analysis/release-0.3.0-engine-inputs.json"
    integration["sourceArchive"]["compiledInputManifestGeneratedAfterBuild"] = True
    required = {"source/" + row["path"] for row in modules + list(adaptations.values()) + resources}
    required.update("source/" + row["path"] for row in current["files"])
    required.update("source/packages/v5-web/assets/" + row["path"] for row in asset_rows)
    required.update(FIXED_INPUTS)
    required.add("LICENSE")
    required.update(row["path"] for row in delivery_rows)
    integration.setdefault("sourceArchive", {})["requiredInputFiles"] = len(required)
    integration["sourceArchive"]["externalRecoveredTreeRequiredForBuild"] = False
    plan.put_json(integration_name, integration)
    for name in sorted(required):
        plan.effective(name)
    report = {"ok": True, "version": version, "upstreamVersion": REFERENCE_VERSION,
              "module_origins": len(modules), "text_resource_origins": len(resources), "dependency_inputs": 2,
              "web_assets": len(asset_rows), "required_inputs": len(required), "delivery_inputs": len(delivery_rows), "dependency_alignment": dependency,
              "independent_browser_sources": len(independent_browser), "build_revision": integration["buildRevision"],
              "initial_import_counts_preserved": current["counts"], "final_state_counts": current["final_state_counts"],
              "runtime_parity_verified": False, "planned_writes": sorted(plan.writes),
              "source_or_asset_files_modified": False}
    return plan, report


def apply(plan: Plan) -> str | None:
    plan.assert_unchanged()
    if not plan.writes:
        return None
    run_id = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S") + "-" + uuid.uuid4().hex[:6]
    relative = "analysis/provenance-0.3.0-preimage-" + run_id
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
        descriptor, temporary = tempfile.mkstemp(prefix=".provenance-030-", dir=target.parent)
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
    parser.add_argument("--frozen", action="store_true", help="Coordinator confirms every input owner has stopped editing")
    parser.add_argument("--version", default="0.3.0")
    parser.add_argument("--build-revision")
    parser.add_argument("--reference", type=Path, default=ROOT.parent / "gambiarra source")
    parser.add_argument("--register-adaptations-from", type=Path)
    parser.add_argument("--delivery-only", action="store_true", help="After compilation, update only delivery metadata in integration.json")
    parser.add_argument("--compiled-inputs", type=Path, help="Exact cathorizon-source-inputs.json emitted by the selected engine build")
    args = parser.parse_args()
    if not re.fullmatch(r"\d+\.\d+\.\d+", args.version):
        raise ValueError("Numeric SemVer required")
    if args.build_revision and not re.fullmatch(r"[0-9A-Za-z._-]{1,80}", args.build_revision):
        raise ValueError("Invalid build revision")
    if args.apply and not args.frozen:
        raise ValueError("--apply requires --frozen; do not seal while source owners are editing")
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
            raise ValueError("Plugin manifest and lock require the precise @ai-sdk/provider 3.0.19 reconciliation before sealing")
        report["preimage_backup"] = apply(plan)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return int(args.check_only and (bool(plan.writes) or not report["dependency_alignment"]["aligned"]))


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError) as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(1)
