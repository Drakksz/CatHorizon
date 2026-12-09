#!/usr/bin/env python3
"""Synthetic 0.3.0-to-0.4.0 provenance/export contracts; no product execution."""
from __future__ import annotations

import argparse
import copy
from datetime import datetime, timezone
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import unittest
from unittest.mock import patch
import zipfile


ROOT = Path(__file__).resolve().parents[1]


def load(name: str, filename: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / "tools" / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


OLD = load("fixture_030_for_040", "test_030_provenance.py")
SYNC = load("sync_040_subject", "sync_040_provenance.py")
VERIFY = SYNC.VERIFIER
EXPORT = SYNC.EXPORTER
encode = OLD.json_bytes
digest = OLD.digest


class MigrationContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = OLD.ProvenanceContracts
        cls.fixture.setUpClass()
        cls.root, cls.reference = cls.fixture.root, cls.fixture.reference
        cls.previous_integration = copy.deepcopy(cls.fixture.integration)
        cls.previous_current = json.loads((cls.root / "source/packages/v5-recovery/current-integration.json").read_bytes())
        cls.old_manifest = (cls.root / VERIFY.ENGINE_INPUTS_REPORT).read_bytes()
        for name in ("source/VERSION", "native/desktop/Cargo.toml", "native/desktop/Cargo.lock",
                     "native/installer/Cargo.toml", "native/installer/Cargo.lock",
                     "tools/build_source.ps1", "tools/build_release.ps1"):
            path = cls.root / name
            path.write_bytes(path.read_bytes().replace(b"0.3.0", b"0.4.0"))
        cls.fixture.put(cls.root, "source/packages/cli/script/v5-web-assets.ts",
                        b'if (manifest.version !== (process.env.OPENCODE_VERSION ?? "0.3.0")) throw Error();\n')
        cls.fixture.put(cls.root, "LICENSE", (ROOT / "LICENSE").read_bytes())
        for name in SYNC.BASE.DELIVERY_INPUTS:
            if not (cls.root / name).is_file():
                cls.fixture.put(cls.root, name, b"# Synthetic tool; never executed\n")
        cls.before = {p.relative_to(cls.root).as_posix(): digest(p.read_bytes())
                      for p in cls.root.rglob("*") if p.is_file()}
        cls.plan, cls.report = SYNC.build_plan(cls.root, cls.reference, "0.4.0", "040-fixture-1", [])
        cls.after_plan = {p.relative_to(cls.root).as_posix(): digest(p.read_bytes())
                          for p in cls.root.rglob("*") if p.is_file()}
        cls.backup = SYNC.apply(cls.plan)  # Only the disposable synthetic tree.
        cls.integration = json.loads((cls.root / "source/packages/v5-recovery/integration.json").read_bytes())
        cls.compiled = copy.deepcopy(cls.fixture.compiled)
        cls.compiled["version"] = "0.4.0+local"
        names = VERIFY.COMPILED_SOURCE_MINIMUM | {
            "packages/v5-recovery/current-integration.json", "packages/v5-web/provenance.json"}
        cls.compiled["source_inputs"] = [
            {"path": name, "sha256": digest((cls.root / "source" / name).read_bytes()),
             "bytes": (cls.root / "source" / name).stat().st_size} for name in sorted(names)]
        cls.fixture.put(cls.root, SYNC.ENGINE_INPUTS_REPORT, encode(cls.compiled))

    @classmethod
    def tearDownClass(cls):
        cls.fixture.tearDownClass()

    def bundle(self, overrides=None, omit=()):
        def git(*args):
            if args[0] == "ls-files":
                return b"".join(p.relative_to(self.root / "source").as_posix().encode() + b"\0"
                                for p in (self.root / "source").rglob("*") if p.is_file())
            return b"a" * 40 + b"\n" if args[0] == "rev-parse" else b""
        with patch.object(EXPORT, "ROOT", self.root), patch.object(EXPORT, "git", git):
            selected = EXPORT.source_files()
        contents = {name: EXPORT.public_report_content(name, path.read_bytes(), root=self.root)
                    for name, path in selected if name not in omit}
        contents.update(overrides or {})
        index = {name: {"path": name, "size": len(data), "sha256": digest(data)} for name, data in contents.items()}
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for name, data in contents.items():
                archive.writestr(name, data)
            archive.writestr("source-manifest.json", encode({"schema_version": 1, "algorithm": "sha256", "files": list(index.values())}))
        return buffer.getvalue(), index

    def test_plan_is_read_only_and_limits_writes_to_five_inventories(self):
        self.assertEqual(self.before, self.after_plan)
        self.assertEqual(set(self.plan.writes), {
            "source/packages/v5-recovery/" + name for name in
            ("current-integration.json", "integration.json", "provenance.json", "resources.json")
        } | {"source/packages/v5-web/provenance.json"})
        self.assertFalse(self.report["compiled_input_manifest_created"])
        self.assertNotIn(SYNC.ENGINE_INPUTS_REPORT, self.plan.writes)

    def test_recovered_origins_licenses_and_initial_import_decisions_survive(self):
        current = json.loads((self.root / "source/packages/v5-recovery/current-integration.json").read_bytes())
        self.assertEqual(current["reference_version"], "5.0.1")
        self.assertEqual(current["reference_revision"], "5.0.1-recovered.2")
        for before, after in zip(self.previous_current["files"], current["files"], strict=True):
            for key in ("origin", "reference_sha256", "recovered_sha256", "before_sha256", "action"):
                self.assertEqual(after.get(key), before.get(key))
        self.assertEqual((self.report["module_origins"], self.report["text_resource_origins"]), (1517, 22))
        self.assertTrue(all(row["license"] == "NOASSERTION" for row in self.integration["sourceModules"]))
        old = {row["path"]: row for row in self.previous_integration["manualAdaptations"]}
        new = {row["path"]: row for row in self.integration["manualAdaptations"]}
        self.assertTrue(set(old) <= set(new))
        for name, row in old.items():
            self.assertEqual(row.get("origin"), new[name].get("origin"))
            self.assertEqual(row.get("license"), new[name].get("license"))

    def test_previous_engine_manifest_and_exact_preimages_are_preserved(self):
        self.assertEqual((self.root / VERIFY.ENGINE_INPUTS_REPORT).read_bytes(), self.old_manifest)
        self.assertTrue(self.backup.startswith("analysis/provenance-0.4.0-preimage-"))
        previous = self.integration["previousProductRelease"]
        self.assertEqual(previous["compiledInputManifestSha256"], digest(self.old_manifest))
        for name in self.plan.writes:
            self.assertEqual((self.root / self.backup / name).read_bytes(), self.plan.observed[name])

    def test_versioned_manifest_and_complete_export_roundtrip(self):
        data, index = self.bundle()
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            self.assertEqual(VERIFY.verify_source_inputs(archive, index), self.report["required_inputs"])
            compiled = VERIFY.verify_compiled_inputs(archive, index, "0.4.0")
        self.assertEqual(compiled["path"], SYNC.ENGINE_INPUTS_REPORT)
        payload = {"engine_sha256": compiled["engine"]["sha256"], "engine_bytes": compiled["engine"]["bytes"]}
        VERIFY.verify_engine_binding(payload, compiled, compiled)
        with self.assertRaisesRegex(ValueError, "sourceBuildInputs"):
            VERIFY.verify_engine_binding(payload, compiled, {**compiled, "path": VERIFY.ENGINE_INPUTS_REPORT})

    def test_previous_version_manifest_cannot_replace_the_new_build(self):
        with self.assertRaises(ValueError):
            VERIFY.compiled_records(json.loads(self.old_manifest), "0.4.0")
        data, index = self.bundle(omit=(SYNC.ENGINE_INPUTS_REPORT,))
        with zipfile.ZipFile(io.BytesIO(data)) as archive, self.assertRaises(ValueError):
            VERIFY.verify_compiled_inputs(archive, index, "0.4.0")

    def test_export_refuses_previous_version_compiled_manifest_declaration(self):
        name = self.root / "source/packages/v5-recovery/integration.json"
        previous = name.read_bytes()
        doc = json.loads(previous)
        doc["sourceArchive"]["compiledInputManifest"] = VERIFY.ENGINE_INPUTS_REPORT
        name.write_bytes(encode(doc))
        try:
            with self.assertRaisesRegex(ValueError, "Unexpected generated engine input manifest"):
                self.bundle()
        finally:
            name.write_bytes(previous)

    def test_new_revision_and_explicit_web_version_are_required(self):
        with self.assertRaisesRegex(ValueError, "explicit 0.4.0"):
            SYNC.build_plan(self.root, self.reference, "0.4.0", None, [])
        SYNC.check_versions(SYNC.Plan(self.root), "0.4.0")
        repeat, _ = SYNC.build_plan(self.root, self.reference, "0.4.0", "040-fixture-1", [])
        self.assertFalse(repeat.writes)

    def test_delivery_only_refuses_source_change_after_compilation(self):
        path = self.root / "source/packages/cli/src/photon-worker.ts"
        previous = path.read_bytes()
        path.write_bytes(previous + b"// later source edit\n")
        try:
            with self.assertRaisesRegex(ValueError, "rebuild required"):
                SYNC.delivery_plan(self.root, "0.4.0", "040-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT)
        finally:
            path.write_bytes(previous)


    def test_delivery_only_uses_new_manifest_without_rewriting_captured_inputs(self):
        plan, report = SYNC.delivery_plan(self.root, "0.4.0", "040-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT)
        self.assertTrue(set(plan.writes) <= {"source/packages/v5-recovery/integration.json"})
        captured = {"source/" + row["path"] for row in self.compiled["source_inputs"] + self.compiled["web_inputs"]}
        self.assertFalse(set(plan.writes) & captured)
        self.assertEqual(report["compiled_input_manifest"], SYNC.ENGINE_INPUTS_REPORT)

    def test_explicit_evidence_cannot_seal_private_or_generated_engine_results(self):
        for name in ("analysis/private/result.json", "analysis/release-0.4.0-team.json",
                     SYNC.ENGINE_INPUTS_REPORT, "analysis/release-0.4.0-backup/private.json"):
            with self.assertRaises(ValueError):
                SYNC.include_evidence([name])
        name = "analysis/release-0.4.0-fixture-evidence.json"
        self.fixture.put(self.root, name, encode({"success": False, "scope": "Synthetic failure remains a failure"}))
        original = dict(SYNC.BASE.DELIVERY_INPUTS)
        try:
            SYNC.include_evidence([name])
            records = SYNC.BASE.delivery_records(SYNC.Plan(self.root))
            self.assertIn(name, {row["path"] for row in records})
            self.assertEqual(json.loads((self.root / name).read_bytes())["success"], False)
        finally:
            SYNC.BASE.DELIVERY_INPUTS.clear()
            SYNC.BASE.DELIVERY_INPUTS.update(original)
            (self.root / name).unlink()


    def build_with_registration(self, registration):
        return SYNC.build_plan(self.root, self.reference, "0.4.0", "040-registration-fixture", [registration])[0]

    def adaptation_from(self, plan, path):
        integration = json.loads(plan.effective("source/packages/v5-recovery/integration.json"))
        return next(row for row in integration["manualAdaptations"] if row["path"] == path)

    def test_new_independent_preserves_explicit_metadata_without_writing_sources(self):
        path = "packages/core/src/cathorizon-new-independent-040.ts"
        target = self.root / "source" / path
        target.parent.mkdir(parents=True, exist_ok=True)
        data = b"// Unique independent CatHorizon source 0.4.0\n"
        target.write_bytes(data)
        registration = {"path": "source/" + path, "reason": "New 0.4.0 independent feature", **SYNC.INDEPENDENT_METADATA}
        try:
            plan = self.build_with_registration(registration)
            row = self.adaptation_from(plan, path)
            for key, value in SYNC.INDEPENDENT_METADATA.items():
                self.assertEqual(row[key], value)
            self.assertEqual(row["sha256"], digest(data))
            self.assertEqual(row["bytes"], len(data))
            self.assertEqual(target.read_bytes(), data)
            self.assertNotIn("source/" + path, plan.writes)
        finally:
            target.unlink()

    def test_independent_claim_requires_all_exact_metadata_fields(self):
        path = "packages/core/src/cathorizon-partial-metadata-040.ts"
        for missing in SYNC.INDEPENDENT_METADATA:
            registration = {"path": path, "reason": "Explicit claim", **SYNC.INDEPENDENT_METADATA}
            del registration[missing]
            with self.subTest(missing=missing), self.assertRaisesRegex(ValueError, "explicit origin"):
                    self.build_with_registration(registration)

    def test_independent_web_registration_remains_stable_after_apply(self):
        path = "packages/v5-web/assets/_assets/cathorizon-independent-roundtrip.js"
        target = self.root / "source" / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(b"// Independently authored web roundtrip fixture 040\n")
        inventories = ["source/packages/v5-recovery/" + name for name in
                       ("current-integration.json", "integration.json", "provenance.json", "resources.json")]
        inventories.append("source/packages/v5-web/provenance.json")
        before = {name: (self.root / name).read_bytes() for name in inventories}
        registration = {"path": path, "reason": "Independent web roundtrip", **SYNC.INDEPENDENT_METADATA}
        try:
            first = self.build_with_registration(registration)
            for name, content in first.writes.items():
                (self.root / name).write_bytes(content)
            second = self.build_with_registration(registration)
            self.assertEqual(second.writes, {})
            web = json.loads(second.effective("source/packages/v5-web/provenance.json"))
            row = next(item for item in web["files"] if item["path"] == path.removeprefix("packages/v5-web/assets/"))
            self.assertEqual(row["license"], "MIT")
            self.assertEqual(self.adaptation_from(second, path)["license"], "MIT")
        finally:
            target.unlink()
            for name, content in before.items():
                (self.root / name).write_bytes(content)
        for changed, value in (("origin", "recovered"), ("license", "NOASSERTION"),
                               ("licenseFile", "../LICENSE"), ("licenseFile", "source/LICENSE")):
            registration = {"path": path, "reason": "Explicit claim", **SYNC.INDEPENDENT_METADATA, changed: value}
            with self.subTest(changed=changed, value=value), self.assertRaisesRegex(ValueError, "explicit origin"):
                self.build_with_registration(registration)

    def test_recovered_module_and_text_cannot_be_reclassified(self):
        paths = ["packages/plugin-browser/src/connection.ts", "packages/core/src/fixture/resource-00.txt"]
        for path in paths:
            with self.subTest(path=path):
                plan = self.build_with_registration({"path": path, "reason": "Preserve recovered source"})
                row = self.adaptation_from(plan, path)
                self.assertEqual(row["license"], "NOASSERTION")
                if path.endswith(".ts"):
                    self.assertEqual(row["origin"], "cathorizon_adaptation_of_recovered_source")
                claimed = {"path": path, "reason": "Incorrect independent claim", **SYNC.INDEPENDENT_METADATA}
                with self.assertRaisesRegex(ValueError, "Cannot reclassify recovered"):
                    self.build_with_registration(claimed)

    def test_derived_web_asset_keeps_noassertion_and_rejects_independent_claim(self):
        path = "packages/v5-web/assets/index.js"
        plan = self.build_with_registration({"path": path, "reason": "Adapt recovered web output"})
        self.assertEqual(self.adaptation_from(plan, path)["license"], "NOASSERTION")
        web = json.loads(plan.effective("source/packages/v5-web/provenance.json"))
        self.assertEqual(web["files"][0]["license"], "NOASSERTION")
        claimed = {"path": path, "reason": "Incorrect independent asset claim", **SYNC.INDEPENDENT_METADATA}
        with self.assertRaisesRegex(ValueError, "Cannot reclassify recovered"):
            self.build_with_registration(claimed)

    def test_recovered_copy_at_new_path_cannot_be_reclassified(self):
        path = "packages/core/src/cathorizon-copied-recovered-040.ts"
        target = self.root / "source" / path
        target.parent.mkdir(parents=True, exist_ok=True)
        recovered = self.root / "source/packages/plugin-browser/src/connection.ts"
        previous = recovered.read_bytes()
        try:
            for extra in (b"", b"// Current CatHorizon adaptation of recovered source\n"):
                with self.subTest(adapted=bool(extra)):
                    recovered.write_bytes(previous + extra)
                    target.write_bytes(previous + extra)
                    claimed = {"path": path, "reason": "Copied recovered bytes", **SYNC.INDEPENDENT_METADATA}
                    with self.assertRaisesRegex(ValueError, "Cannot reclassify recovered"):
                        self.build_with_registration(claimed)
        finally:
            recovered.write_bytes(previous)
            target.unlink()

    def test_existing_product_input_cannot_gain_independent_classification(self):
        claimed = {"path": "VERSION", "reason": "Existing product input", **SYNC.INDEPENDENT_METADATA}
        with self.assertRaisesRegex(ValueError, "Cannot reclassify recovered"):
            self.build_with_registration(claimed)

    def test_existing_independent_metadata_can_be_repeated_without_changes(self):
        path = "packages/plugin-browser/src/external/runtime.ts"
        registration = {"path": path, "reason": "Existing independent adapter", **SYNC.INDEPENDENT_METADATA}
        plan = self.build_with_registration(registration)
        for key, value in SYNC.INDEPENDENT_METADATA.items():
            self.assertEqual(self.adaptation_from(plan, path)[key], value)

    def test_new_path_only_registration_does_not_infer_independence_or_mit(self):
        path = "packages/core/src/cathorizon-unclassified-040.ts"
        target = self.root / "source" / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(b"// Unclassified source with no authorship claim\n")
        try:
            plan = self.build_with_registration({"path": path, "reason": "Inventory without a license claim"})
            row = self.adaptation_from(plan, path)
            self.assertFalse(set(row) & SYNC.INDEPENDENT_METADATA.keys())
        finally:
            target.unlink()

    def test_independent_metadata_requires_the_declared_mit_license_text(self):
        path = "packages/core/src/cathorizon-invalid-license-040.ts"
        target = self.root / "source" / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(b"// Unique independent input\n")
        license_path = self.root / "LICENSE"
        old_license = license_path.read_bytes()
        license_path.write_bytes(b"Not the declared MIT license\n")
        try:
            registration = {"path": path, "reason": "Explicit independent claim", **SYNC.INDEPENDENT_METADATA}
            with self.assertRaisesRegex(ValueError, "MIT license text"):
                self.build_with_registration(registration)
        finally:
            license_path.write_bytes(old_license)
            target.unlink()

    def test_registration_rejects_unsafe_paths_duplicates_and_empty_reasons(self):
        for path in ("../LICENSE", "/absolute", "packages\\unsafe.ts", "packages/./unsafe.ts", "C:/unsafe", "",
                     "packages/alias.ts.", "packages/alias.ts "):
            with self.subTest(path=path), self.assertRaisesRegex(ValueError, "Unsafe adaptation path"):
                SYNC.normalize_registrations([{"path": path, "reason": "Invalid path"}])
        with self.assertRaisesRegex(ValueError, "Duplicate adaptation"):
            SYNC.normalize_registrations([{"path": "source/packages/new.ts", "reason": "First"},
                                          {"path": "packages/NEW.ts", "reason": "Duplicate"}])
        with self.assertRaisesRegex(ValueError, "nonempty reason"):
            SYNC.normalize_registrations([{"path": "packages/new.ts", "reason": "  "}])


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    result = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(MigrationContracts))
    subjects = ("tools/sync_040_provenance.py", "tools/test_040_provenance.py", "tools/sync_030_provenance.py",
                "tools/make_source_archive.py", "tools/verify_release.py", "tools/build_source.ps1", "tools/build_release.ps1")
    report = {"version": "0.4.0", "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
              "success": result.wasSuccessful(), "tests": result.testsRun,
              "failures": len(result.failures), "errors": len(result.errors),
              "scope": "Synthetic trees and in-memory archives only; no real seal, build, installation, browser, model or publication",
              "subjects": {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in subjects}}
    if args.report:
        with args.report.open("x", encoding="utf-8") as stream:
            stream.write(encode(report).decode("utf-8"))
    print(json.dumps(report, ensure_ascii=False))
    return int(not report["success"])


if __name__ == "__main__":
    raise SystemExit(main())
