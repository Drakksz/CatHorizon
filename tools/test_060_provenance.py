#!/usr/bin/env python3
"""Synthetic 0.5.0-to-0.6.0 preservation and artifact-binding tests; no product."""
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
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / "tools" / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


OLD = load("fixture_050_for_060", "test_050_provenance.py")
SYNC = load("sync_060_subject", "sync_060_provenance.py")
VERIFY = SYNC.BASE.VERIFIER
encode, digest = OLD.encode, OLD.digest


class MigrationContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = OLD.MigrationContracts
        cls.fixture.setUpClass()
        cls.root, cls.reference = cls.fixture.root, cls.fixture.reference
        cls.previous = copy.deepcopy(cls.fixture.integration)
        cls.old_manifest = (cls.root / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes()
        for name in ("source/VERSION", "native/desktop/Cargo.toml", "native/desktop/Cargo.lock",
                     "native/installer/Cargo.toml", "native/installer/Cargo.lock",
                     "tools/build_source.ps1", "tools/build_release.ps1"):
            path = cls.root / name
            path.write_bytes(path.read_bytes().replace(b"0.5.0", b"0.6.0"))
        (cls.root / "source/packages/cli/script/v5-web-assets.ts").write_bytes(
            b'if (manifest.version !== (process.env.OPENCODE_VERSION ?? "0.6.0")) throw Error();\n')
        for name in SYNC.BASE.DELIVERY_INPUTS:
            if not (cls.root / name).is_file():
                cls.fixture.fixture.fixture.put(cls.root, name, b"# Synthetic tool; never executed\n")
        cls.asset = "packages/v5-web/assets/docs/index.html"
        cls.fixture.fixture.fixture.put(cls.root, "source/" + cls.asset, b"<!doctype html><title>CatHorizon docs</title>\n")
        cls.registrations = [{"path": cls.asset, "reason": "Original own documentation", **SYNC.INDEPENDENT_METADATA}]
        cls.before = {p.relative_to(cls.root).as_posix(): digest(p.read_bytes()) for p in cls.root.rglob("*") if p.is_file()}
        cls.plan, cls.report = SYNC.build_plan(cls.root, cls.reference, "0.6.0", "060-fixture-1", cls.registrations)
        cls.after_plan = {p.relative_to(cls.root).as_posix(): digest(p.read_bytes()) for p in cls.root.rglob("*") if p.is_file()}
        cls.backup = SYNC.apply(cls.plan)
        cls.integration = json.loads((cls.root / "source/packages/v5-recovery/integration.json").read_bytes())
        cls.compiled = copy.deepcopy(cls.fixture.compiled)
        cls.compiled["version"] = "0.6.0+local"
        for row in cls.compiled["source_inputs"]:
            data = (cls.root / "source" / row["path"]).read_bytes()
            row.update(sha256=digest(data), bytes=len(data))
        web = json.loads((cls.root / "source/packages/v5-web/provenance.json").read_bytes())
        cls.compiled["web_inputs"] = [
            {"path": "packages/v5-web/assets/" + row["path"], "sha256": row["sha256"], "bytes": row["bytes"]}
            for row in web["files"]]
        cls.fixture.fixture.fixture.put(cls.root, SYNC.ENGINE_INPUTS_REPORT, encode(cls.compiled))

    @classmethod
    def tearDownClass(cls):
        cls.fixture.tearDownClass()

    def test_plan_is_read_only_and_limits_writes_to_inventories(self):
        self.assertEqual(self.before, self.after_plan)
        self.assertEqual(set(self.plan.writes), {"source/packages/v5-recovery/" + name for name in
                         ("current-integration.json", "integration.json", "provenance.json", "resources.json")}
                         | {"source/packages/v5-web/provenance.json"})
        self.assertFalse(self.report["product_validation_passed"])

    def test_previous_manifest_history_and_exact_preimages_survive(self):
        self.assertEqual((self.root / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes(), self.old_manifest)
        previous = self.integration["previousProductRelease"]
        self.assertEqual(previous["version"], "0.5.0")
        self.assertEqual(previous["compiledInputManifestSha256"], digest(self.old_manifest))
        self.assertIn(self.previous["previousProductRelease"], self.integration["historicalProductReleases"])
        self.assertTrue(self.backup.startswith("analysis/provenance-0.6.0-preimage-"))
        for name in self.plan.writes:
            self.assertEqual((self.root / self.backup / name).read_bytes(), self.plan.observed[name])

    def test_selected_historical_failure_is_preserved(self):
        records = {row["path"]: row for row in self.integration["deliveryInputs"]}
        self.assertTrue({row["path"] for row in self.previous["deliveryInputs"]} <= records.keys())
        name = self.fixture.historical_report
        data = (self.root / name).read_bytes()
        self.assertFalse(json.loads(data)["success"])
        self.assertEqual(records[name]["sha256"], digest(data))

    def test_own_documentation_does_not_relicense_recovered_sources(self):
        row = next(row for row in self.integration["manualAdaptations"] if row["path"] == self.asset)
        for key, value in SYNC.INDEPENDENT_METADATA.items():
            self.assertEqual(row[key], value)
        self.assertTrue(all(row["license"] == "NOASSERTION" for row in self.integration["sourceModules"]))
        old = {row["path"]: row for row in self.previous["manualAdaptations"]}
        new = {row["path"]: row for row in self.integration["manualAdaptations"]}
        for name, row in old.items():
            self.assertEqual((row.get("origin"), row.get("license")),
                             (new[name].get("origin"), new[name].get("license")))

    def test_second_plan_is_idempotent(self):
        plan, _ = SYNC.build_plan(self.root, self.reference, "0.6.0", "060-fixture-1", self.registrations)
        self.assertEqual(plan.writes, {})

    def test_source_export_and_compiled_binding_roundtrip(self):
        data, index = self.fixture.fixture().bundle()
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            self.assertEqual(VERIFY.verify_source_inputs(archive, index), self.report["required_inputs"])
            compiled = VERIFY.verify_compiled_inputs(archive, index, "0.6.0")
        self.assertEqual(compiled["path"], SYNC.ENGINE_INPUTS_REPORT)
        VERIFY.verify_engine_binding({"engine_sha256": compiled["engine"]["sha256"],
                                      "engine_bytes": compiled["engine"]["bytes"]}, compiled, compiled)

    def test_previous_engine_cannot_stand_in_for_new_build(self):
        with self.assertRaises(ValueError):
            VERIFY.compiled_records(json.loads(self.old_manifest), "0.6.0")
        data, index = self.fixture.fixture().bundle(omit=(SYNC.ENGINE_INPUTS_REPORT,))
        with zipfile.ZipFile(io.BytesIO(data)) as archive, self.assertRaises(ValueError):
            VERIFY.verify_compiled_inputs(archive, index, "0.6.0")

    def test_postbuild_source_change_requires_rebuild(self):
        path = self.root / "source" / self.asset
        previous = path.read_bytes()
        try:
            path.write_bytes(previous + b"<!-- edited -->\n")
            with self.assertRaisesRegex(ValueError, "rebuild required"):
                SYNC.delivery_plan(self.root, "0.6.0", "060-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT)
        finally:
            path.write_bytes(previous)

    def test_delivery_never_changes_compiled_inputs(self):
        plan, report = SYNC.delivery_plan(self.root, "0.6.0", "060-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT)
        captured = {"source/" + row["path"] for row in self.compiled["source_inputs"] + self.compiled["web_inputs"]}
        self.assertFalse(captured & set(plan.writes))
        self.assertEqual(report["compiled_input_manifest"], SYNC.ENGINE_INPUTS_REPORT)

    def test_previous_input_cannot_be_reclassified(self):
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            SYNC.build_plan(self.root, self.reference, "0.6.0", "060-fixture-1",
                            [{"path": "VERSION", "reason": "Incorrect authorship", **SYNC.INDEPENDENT_METADATA}])

    def test_private_and_generated_reports_cannot_be_selected(self):
        for name in ("analysis/private/result.json", "analysis/release-0.6.0-team.json", SYNC.ENGINE_INPUTS_REPORT,
                     "analysis/release-0.6.0-backup/private.json", "analysis/release-0.5.0-report.json"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                SYNC.include_evidence([name])

    def test_wrong_version_and_missing_revision_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "explicit 0.6.0"):
            SYNC.build_plan(self.root, self.reference, "0.6.0", None, [])
        with self.assertRaisesRegex(ValueError, "only seals"):
            SYNC.check_versions(SYNC.Plan(self.root), "0.5.0")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    result = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(MigrationContracts))
    subjects = ("tools/sync_060_provenance.py", "tools/test_060_provenance.py", "tools/verify_release.py")
    report = {"version": "0.6.0", "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
              "success": result.wasSuccessful(), "tests": result.testsRun,
              "failures": len(result.failures), "errors": len(result.errors),
              "scope": "Synthetic trees and archives; no model, product, build or installation",
              "subjects": {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in subjects}}
    if args.report:
        with args.report.open("x", encoding="utf-8") as stream:
            stream.write(encode(report).decode("utf-8"))
    print(json.dumps(report))
    return int(not result.wasSuccessful())


if __name__ == "__main__":
    raise SystemExit(main())
