#!/usr/bin/env python3
"""Exercise current provenance and exported ZIP contracts with synthetic inputs only."""
from __future__ import annotations

import argparse
import copy
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile


ROOT = Path(__file__).resolve().parents[1]


def load(name: str, path: Path):
    specification = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(specification)
    specification.loader.exec_module(module)
    return module


SYNC = load("sync_030_subject", ROOT / "tools/sync_030_provenance.py")
EXPORT = load("export_030_subject", ROOT / "tools/make_source_archive.py")
VERIFY = load("verify_030_subject", ROOT / "tools/verify_release.py")


def digest(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def json_bytes(value) -> bytes:
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


class ProvenanceContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temporary_root = Path(tempfile.gettempdir()) / "opencode"
        temporary_root.mkdir(exist_ok=True)
        cls.temporary = tempfile.TemporaryDirectory(prefix="provenance030-fixture-", dir=temporary_root)
        cls.root = Path(cls.temporary.name) / "product"
        cls.reference = Path(cls.temporary.name) / "reference"

        def put(base: Path, name: str, data: bytes):
            target = base / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)

        cls.put = staticmethod(put)
        origins, rows, sealed = [], [], []
        module_names = ["packages/plugin-browser/src/connection.ts", "packages/plugin-browser/src/tools.ts"]
        module_names += [f"packages/core/src/fixture/module-{number:04d}.ts" for number in range(1515)]
        resources = [f"packages/core/src/fixture/resource-{number:02d}.txt" for number in range(22)]
        for name in module_names + resources + ["bun.lock", "packages/plugin/package.json"]:
            dependency = name in {"bun.lock", "packages/plugin/package.json"}
            origin = ("reconciled_frozen_dependency_input" if dependency else
                      SYNC.RESOURCE_ORIGIN if name.endswith(".txt") else SYNC.MODULE_ORIGIN)
            data = (json_bytes({"dependencies": {"@ai-sdk/provider": "3.0.19"}}) if name.endswith("package.json") else
                    b'{"packages/plugin":{"dependencies":{"@ai-sdk/provider":"3.0.19"}}}\n' if name == "bun.lock" else
                    b"// Synthetic source; never executed.\n")
            put(cls.root / "source", name, data)
            put(cls.reference / "source", name, data)
            identity = digest(data)
            rows.append({"path": name, "origin": origin, "license": "NOASSERTION",
                         "recovered_sha256": None if dependency else identity,
                         "reference_sha256": identity, "reference_bytes": len(data),
                         "before_sha256": identity, "action": "identical"})
            sealed.append({"path": "source/" + name, "size": len(data), "sha256": identity})
            if not dependency:
                origins.append({"path": name, "origin": origin, "sha256": identity,
                                "source_path": "raw/" + name, "module_index": len(origins)})
        origins.append({"path": "packages/current-web/assets/index.js", "origin": "current_artifact_generated_web_asset_not_original_tsx",
                        "source_path": "raw/web-assets/index.js", "sha256": digest(b"// recovered fixture\n")})
        assembly = json_bytes({"artifact": {"sha256": "a" * 64, "size": 1}, "inventory_evidence_id": "fixture-only", "files": origins})
        seal = json_bytes({"revision": "5.0.1-recovered.2", "files": sealed})
        put(cls.reference, "source/current-recovery/assembly.json", assembly)
        put(cls.reference, "delivery-manifest-5.0.1-recovered.2.json", seal)
        jsx = ["packages/cli/src/services/update-preflight.tsx"] + [f"packages/tui/src/fixture-{i}.tsx" for i in range(135)]
        current = {"schema_version": 1, "version": "0.3.0", "reference_version": "5.0.1",
                   "reference_revision": "5.0.1-recovered.2", "reference_assembly_sha256": digest(assembly),
                   "reference_seal_sha256": digest(seal), "files": rows, "transformed_jsx_files": jsx,
                   "counts": {"identical": 1541}}
        put(cls.root, "source/packages/v5-recovery/current-integration.json", json_bytes(current))
        cls.import_preimage = json_bytes(current)
        put(cls.root, "source/packages/v5-recovery/provenance.json", json_bytes({"productVersion": "0.2.0", "upstreamVersion": "5.0.0", "changes": []}))
        put(cls.root, "source/packages/v5-recovery/integration.json", json_bytes({"version": "0.2.0", "upstreamVersion": "5.0.0", "buildRevision": "historical-fixture", "sourceModules": [], "manualAdaptations": []}))
        put(cls.root, "source/packages/v5-recovery/resources.json", json_bytes({"resources": []}))
        put(cls.root, "source/packages/v5-web/provenance.json", json_bytes({"version": "0.2.0", "upstreamVersion": "5.0.0", "files": [{"path": "index.js"}]}))
        put(cls.root, "source/packages/v5-web/assets/index.js", b"// recovered fixture\n")
        for name in SYNC.PRODUCT_ADAPTATIONS:
            if not (cls.root / "source" / name).exists():
                put(cls.root, "source/" + name, b"// independent fixture source\n")
        for name in ("runtime.ts", "launcher.ts", "cdp.ts", "page.ts", "analysis.ts"):
            put(cls.root, "source/" + SYNC.INDEPENDENT_BROWSER_ROOT + "/" + name, b"// New MIT fixture adapter\n")
        put(cls.root, "source/packages/core/src/app.ts", b'const WIRE_VERSION = "2.3.0"\n')
        put(cls.root, "source/VERSION", b"0.3.0\n")
        for crate in ("desktop", "installer"):
            for extension in ("toml", "lock"):
                put(cls.root, f"native/{crate}/Cargo.{extension}", f'name = "cathorizon-{crate}"\nversion = "0.3.0"\n'.encode())
        for name in ("tools/build_source.ps1", "tools/build_release.ps1"):
            put(cls.root, name, b"[string]$Version = '0.3.0'\n")
        put(cls.root, "source/packages/cli/script/v5-web-assets.ts", b'const version = process.env.OPENCODE_VERSION ?? "0.3.0"\n')
        for name in set(SYNC.DELIVERY_INPUTS) | set(SYNC.OPTIONAL_EVIDENCE):
            data = json_bytes({"fixture": True, "path": str(cls.root / "source"),
                               "historical_build_path": "C:\\Users\\PreviousBuilder\\Desktop\\reference\\binding.ts"}) if name.startswith("analysis/") else b"// fixture tool, not executed\n"
            if not (cls.root / name).exists():
                put(cls.root, name, data)
        for name in VERIFY.SOURCE_REQUIRED | SYNC.FIXED_INPUTS:
            if not (cls.root / name).exists():
                put(cls.root, name, b"Synthetic required input\n")
        for name in VERIFY.COMPILED_SOURCE_MINIMUM:
            if not (cls.root / "source" / name).exists():
                put(cls.root, "source/" + name, b"Synthetic compiler input\n")
        put(cls.root, "analysis/current-web-integration/before/private.json", b'{"private_fixture":true}\n')
        put(cls.root, "analysis/undeclared.json", b'{"not_selected":true}\n')
        for name in ("notices", "assets"):
            (cls.root / name).mkdir(exist_ok=True)
        cls.before = {p.relative_to(cls.root).as_posix(): digest(p.read_bytes()) for p in cls.root.rglob("*") if p.is_file()}
        cls.plan, cls.report = SYNC.build_plan(cls.root, cls.reference, "0.3.0", "030-integration-candidate-1", [])
        cls.after_plan = {p.relative_to(cls.root).as_posix(): digest(p.read_bytes()) for p in cls.root.rglob("*") if p.is_file()}
        cls.backup = SYNC.apply(cls.plan)  # Synthetic directory only.
        cls.integration = json.loads((cls.root / "source/packages/v5-recovery/integration.json").read_bytes())
        cls.engine = Path(cls.temporary.name) / "synthetic-engine.exe"
        cls.engine.write_bytes(b"MZ synthetic carrier; never executed\n")
        cls.compiled = {"version": "0.3.0+local", "source_root": "source",
                        "engine": {"sha256": digest(cls.engine.read_bytes()), "bytes": cls.engine.stat().st_size},
                        "source_inputs": [{"path": name, "sha256": digest((cls.root / "source" / name).read_bytes()),
                                           "bytes": (cls.root / "source" / name).stat().st_size} for name in sorted(VERIFY.COMPILED_SOURCE_MINIMUM)],
                        "web_inputs": [{"path": "packages/v5-web/assets/index.js", "sha256": digest((cls.root / "source/packages/v5-web/assets/index.js").read_bytes()),
                                        "bytes": (cls.root / "source/packages/v5-web/assets/index.js").stat().st_size}]}
        put(cls.root, VERIFY.ENGINE_INPUTS_REPORT, json_bytes(cls.compiled))

    @classmethod
    def tearDownClass(cls):
        cls.temporary.cleanup()

    def selected(self):
        def git(*args):
            if args[0] == "ls-files":
                return b"".join(p.relative_to(self.root / "source").as_posix().encode() + b"\0" for p in (self.root / "source").rglob("*") if p.is_file())
            return b"a" * 40 + b"\n" if args[0] == "rev-parse" else b""
        with patch.object(EXPORT, "ROOT", self.root), patch.object(EXPORT, "git", git):
            return dict(EXPORT.source_files())

    def bundle(self, overrides=None, omit=()):
        contents = {name: EXPORT.public_report_content(name, path.read_bytes(), root=self.root) for name, path in self.selected().items() if name not in omit}
        contents.update(overrides or {})
        index = {name: {"path": name, "size": len(data), "sha256": digest(data)} for name, data in contents.items()}
        output = io.BytesIO()
        with zipfile.ZipFile(output, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for name, data in contents.items():
                archive.writestr(name, data)
            archive.writestr("source-manifest.json", json_bytes({"schema_version": 1, "algorithm": "sha256", "files": list(index.values())}))
        return output.getvalue(), index

    def test_plan_preserves_sources_and_only_updates_five_inventories(self):
        self.assertEqual(self.before, self.after_plan)
        self.assertEqual((self.report["module_origins"], self.report["text_resource_origins"], self.report["dependency_inputs"]), (1517, 22, 2))
        self.assertEqual(set(self.plan.writes), {"source/packages/v5-recovery/" + name for name in ("current-integration.json", "integration.json", "provenance.json", "resources.json")} | {"source/packages/v5-web/provenance.json"})
        self.assertEqual((self.root / self.backup / "source/packages/v5-recovery/current-integration.json").read_bytes(), self.import_preimage)
        next_plan, _ = SYNC.build_plan(self.root, self.reference, "0.3.0", "030-integration-candidate-1", [])
        self.assertFalse(next_plan.writes)

    def test_licenses_keep_independent_adapter_separate_from_recovery(self):
        adaptations = {row["path"]: row for row in self.integration["manualAdaptations"]}
        external = self.integration["independentSources"]["files"]
        self.assertEqual(len(external), 5)
        self.assertTrue(all(adaptations[name]["license"] == "MIT" for name in external))
        self.assertEqual(adaptations["packages/plugin-browser/src/connection.ts"]["license"], "NOASSERTION")
        self.assertTrue(all(row["license"] == "NOASSERTION" for row in self.integration["sourceModules"]))

    def test_complete_export_roundtrip_and_nested_report_selection(self):
        selected = self.selected()
        self.assertIn("analysis/current-web-integration/report.json", selected)
        self.assertIn("analysis/current-web-integration/pet-contracts.json", selected)
        self.assertIn("analysis/current-tui-integration/report.json", selected)
        self.assertIn("tools/test_030_provenance.py", selected)
        self.assertIn("analysis/undeclared.json", selected)  # Established root-report selection.
        self.assertNotIn("analysis/current-web-integration/before/private.json", selected)
        contents, _ = self.bundle()
        artifact = Path(self.temporary.name) / "fixture-sources.zip"
        artifact.write_bytes(contents)
        result = VERIFY.verify_archive(artifact, "source-manifest.json")
        self.assertEqual(result["v5_inputs_verified"], self.report["required_inputs"])

    def test_public_and_local_report_hashes_can_differ(self):
        name = "analysis/current-web-integration/report.json"
        local = (self.root / name).read_bytes()
        public = EXPORT.public_report_content(name, local, root=self.root)
        row = next(row for row in self.integration["deliveryInputs"] if row["path"] == name)
        self.assertNotEqual(row["sha256"], row["localSha256"])
        self.assertEqual(row["sha256"], digest(public))
        self.assertIn(b"${REFERENCE_USER_HOME}", public)
        self.assertEqual(EXPORT.public_report_content(name, public, root=self.root), public)
        (self.root / name).write_bytes(public)
        try:
            with patch.object(EXPORT, "ROOT", self.root):
                self.assertIn(name, dict(EXPORT.explicit_delivery_files()))
        finally:
            (self.root / name).write_bytes(local)

    def test_missing_adapter_is_rejected(self):
        name = "source/" + self.integration["independentSources"]["files"][0]
        contents, index = self.bundle(omit=(name,))
        with zipfile.ZipFile(io.BytesIO(contents)) as archive, self.assertRaises(ValueError):
            VERIFY.verify_source_inputs(archive, index)

    def test_recovered_license_cannot_be_changed_to_mit(self):
        integration = copy.deepcopy(self.integration)
        row = next(row for row in integration["manualAdaptations"] if row["path"] == "packages/plugin-browser/src/connection.ts")
        row["license"] = "MIT"
        contents, index = self.bundle({"source/packages/v5-recovery/integration.json": json_bytes(integration)})
        with zipfile.ZipFile(io.BytesIO(contents)) as archive, self.assertRaisesRegex(ValueError, "reclassificada"):
            VERIFY.verify_source_inputs(archive, index)

    def test_undeclared_nested_evidence_is_rejected_by_verifier(self):
        contents, index = self.bundle({"analysis/current-web-integration/before/private.json": b'{"unlisted_fixture":true}\n'})
        with zipfile.ZipFile(io.BytesIO(contents)) as archive, self.assertRaisesRegex(ValueError, "não declarados"):
            VERIFY.verify_source_inputs(archive, index)

    def test_current_sources_cannot_use_legacy_report_selection(self):
        manifest = self.root / "source/packages/v5-recovery/integration.json"
        previous = manifest.read_bytes()
        manifest.write_bytes(json_bytes({"version": "0.2.0"}))
        try:
            with patch.object(EXPORT, "ROOT", self.root), self.assertRaisesRegex(ValueError, "lacks deliveryInputs"):
                EXPORT.explicit_delivery_files()
        finally:
            manifest.write_bytes(previous)

    def test_paths_and_private_evidence_are_rejected(self):
        for name in ("analysis/../outside.json", "analysis/./report.json", "analysis//report.json", "analysis/x:stream.json",
                     "analysis\\report.json", "analysis/current-web-integration/before/private.json", "tools/.current-build/input.ts"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                EXPORT.delivery_path_parts(name)

    def test_stale_delivery_file_is_rejected(self):
        name = "analysis/current-web-integration/pet-contracts.json"
        target = self.root / name
        before = target.read_bytes()
        target.write_bytes(before + b" ")
        try:
            with patch.object(EXPORT, "ROOT", self.root), self.assertRaisesRegex(ValueError, "changed after"):
                EXPORT.explicit_delivery_files()
        finally:
            target.write_bytes(before)

    def test_old_version_is_refused_without_rewriting(self):
        target = self.root / "source/VERSION"
        before = target.read_bytes()
        target.write_bytes(b"0.2.0\n")
        try:
            with self.assertRaisesRegex(ValueError, "Finalize product version"):
                SYNC.build_plan(self.root, self.reference, "0.3.0", "candidate", [])
            self.assertEqual(target.read_bytes(), b"0.2.0\n")
        finally:
            target.write_bytes(before)

    def test_three_mandatory_source_files_cannot_be_omitted(self):
        for name in VERIFY.CURRENT_EXPLICIT_INPUTS:
            with self.subTest(name=name):
                contents, index = self.bundle(omit=(name,))
                with zipfile.ZipFile(io.BytesIO(contents)) as archive, self.assertRaises(ValueError):
                    VERIFY.verify_source_inputs(archive, index)

    def test_three_mandatory_hashes_cannot_be_removed_from_build_manifest(self):
        for name in VERIFY.CURRENT_EXPLICIT_INPUTS:
            with self.subTest(name=name):
                document = copy.deepcopy(self.compiled)
                document["source_inputs"] = [row for row in document["source_inputs"] if row["path"] != name.removeprefix("source/")]
                contents, index = self.bundle({VERIFY.ENGINE_INPUTS_REPORT: json_bytes(document)})
                with zipfile.ZipFile(io.BytesIO(contents)) as archive, self.assertRaisesRegex(ValueError, "inputs mínimos"):
                    VERIFY.verify_source_inputs(archive, index)

    def test_resealed_sources_cannot_validate_an_old_engine(self):
        name = "source/packages/core/src/models-dev/snapshot.txt"
        target = self.root / name
        previous = target.read_bytes()
        replacement = previous + b"New snapshot after the recorded compilation\n"
        target.write_bytes(replacement)
        try:
            resealed, _ = SYNC.build_plan(self.root, self.reference, "0.3.0", "new-source-seal", [])
        finally:
            target.write_bytes(previous)
        contents, index = self.bundle({**resealed.writes, name: replacement})
        with zipfile.ZipFile(io.BytesIO(contents)) as archive, self.assertRaisesRegex(ValueError, "diverge do motor compilado"):
            VERIFY.verify_source_inputs(archive, index)

    def test_engine_payload_must_match_compiled_source_identity(self):
        contents, index = self.bundle()
        with zipfile.ZipFile(io.BytesIO(contents)) as archive:
            compiled = VERIFY.verify_compiled_inputs(archive, index, "0.3.0")
        payload = {"engine_sha256": self.compiled["engine"]["sha256"], "engine_bytes": self.compiled["engine"]["bytes"]}
        VERIFY.verify_engine_binding(payload, compiled, compiled)
        with self.assertRaisesRegex(ValueError, "Motor do payload"):
            VERIFY.verify_engine_binding({**payload, "engine_sha256": "0" * 64}, compiled, compiled)
        with self.assertRaisesRegex(ValueError, "sourceBuildInputs"):
            VERIFY.verify_engine_binding(payload, compiled, {**compiled, "sha256": "0" * 64})

    def test_generated_manifest_missing_is_rejected(self):
        contents, index = self.bundle(omit=(VERIFY.ENGINE_INPUTS_REPORT,))
        with zipfile.ZipFile(io.BytesIO(contents)) as archive, self.assertRaises(ValueError):
            VERIFY.verify_source_inputs(archive, index)

    def test_version_metadata_and_local_source_checks(self):
        manifest = self.root / VERIFY.ENGINE_INPUTS_REPORT
        checked = VERIFY.verify_build_inputs_file(manifest, self.engine, self.root / "source", "0.3.0")
        self.assertEqual(checked["engine"], self.compiled["engine"])
        for version in ("0.3.0", "0.3.0+local", "0.3.0+candidate.1"):
            VERIFY.compiled_records({**self.compiled, "version": version}, "0.3.0")
        with self.assertRaises(ValueError):
            VERIFY.compiled_records({**self.compiled, "version": "0.2.0+local"}, "0.3.0")

    def test_apply_requires_freeze_before_reading_real_sources(self):
        result = subprocess.run([sys.executable, "-B", str(ROOT / "tools/sync_030_provenance.py"), "--apply"], capture_output=True, text=True)
        self.assertEqual(result.returncode, 1)
        self.assertIn("--apply requires --frozen", result.stderr)

    def delivery_manifest(self):
        compiled = copy.deepcopy(self.compiled)
        for name in ("packages/v5-recovery/current-integration.json", "packages/v5-web/provenance.json"):
            data = (self.root / "source" / name).read_bytes()
            compiled["source_inputs"].append({"path": name, "sha256": digest(data), "bytes": len(data)})
        manifest = self.root / "source/.cathorizon-build/fixture/cathorizon-source-inputs.json"
        self.put(self.root, manifest.relative_to(self.root).as_posix(), json_bytes(compiled))
        return manifest, compiled

    def test_delivery_only_apply_preserves_every_captured_input(self):
        manifest, compiled = self.delivery_manifest()
        before = {row["path"]: (self.root / "source" / row["path"]).read_bytes()
                  for row in compiled["source_inputs"] + compiled["web_inputs"]}
        integration = self.root / "source/packages/v5-recovery/integration.json"
        previous = integration.read_bytes()
        try:
            plan, report = SYNC.delivery_plan(self.root, "0.3.0", "030-integration-candidate-1", manifest)
            self.assertEqual(set(plan.writes), {"source/packages/v5-recovery/integration.json"})
            self.assertEqual(report["captured_source_inputs_verified"], len(compiled["source_inputs"]))
            SYNC.apply(plan)
            self.assertTrue(all((self.root / "source" / name).read_bytes() == data for name, data in before.items()))
            after = json.loads(integration.read_bytes())
            for name in ("sourceModules", "manualAdaptations", "currentIntegrationSha256", "buildRevision", "buildContract"):
                self.assertEqual(after[name], self.integration[name])
            repeat, _ = SYNC.delivery_plan(self.root, "0.3.0", "030-integration-candidate-1", manifest)
            self.assertFalse(repeat.writes)
        finally:
            integration.write_bytes(previous)

    def test_delivery_only_refuses_changed_captured_manifest(self):
        manifest, _ = self.delivery_manifest()
        target = self.root / "source/packages/v5-web/provenance.json"
        previous = target.read_bytes()
        target.write_bytes(previous + b" ")
        try:
            with self.assertRaisesRegex(ValueError, "rebuild required"):
                SYNC.delivery_plan(self.root, "0.3.0", None, manifest)
            self.assertEqual(target.read_bytes(), previous + b" ")
        finally:
            target.write_bytes(previous)

    def test_delivery_apply_refuses_concurrent_compiled_input_change(self):
        manifest, _ = self.delivery_manifest()
        plan, _ = SYNC.delivery_plan(self.root, "0.3.0", None, manifest)
        target = self.root / "source/packages/cli/src/photon-worker.ts"
        previous = target.read_bytes()
        target.write_bytes(previous + b"// changed\n")
        try:
            with self.assertRaisesRegex(ValueError, "Input changed after planning"):
                SYNC.apply(plan)
        finally:
            target.write_bytes(previous)

    def test_native_homepath_without_drive_is_sanitized(self):
        raw = json_bytes({"HOMEPATH": r"\Users\PreviousBuilder\Desktop\fixture", "exit_seconds": 0.507})
        public = EXPORT.public_report_content("analysis/native/result.json", raw, root=self.root)
        data = json.loads(public)
        self.assertNotIn("PreviousBuilder", data["HOMEPATH"])
        self.assertTrue(data["HOMEPATH"].startswith("${REFERENCE_USER_HOME}"))
        self.assertEqual(data["exit_seconds"], 0.507)
        self.assertEqual(EXPORT.public_report_content("analysis/native/result.json", public, root=self.root), public)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    result = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(ProvenanceContracts))
    report = {"success": result.wasSuccessful(), "tests": result.testsRun, "failures": len(result.failures), "errors": len(result.errors),
              "scope": "Synthetic source/reference trees and ZIPs only; no real manifest synchronization, product build, browser, model, service or installation",
              "subjects": {name: digest((ROOT / name).read_bytes()) for name in ("tools/sync_030_provenance.py", "tools/make_source_archive.py", "tools/verify_release.py", "tools/test_030_provenance.py")}}
    if args.report:
        with args.report.open("x", encoding="utf-8") as stream:
            stream.write(json_bytes(report).decode("utf-8"))
    print(json.dumps(report, ensure_ascii=False))
    return int(not report["success"])


if __name__ == "__main__":
    raise SystemExit(main())
