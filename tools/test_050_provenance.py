#!/usr/bin/env python3
"""Synthetic migration and artifact-binding checks; never starts the product."""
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


OLD = load("fixture_040_for_050", "test_040_provenance.py")
SYNC = load("sync_050_subject", "sync_050_provenance.py")
VERIFY = SYNC.BASE.VERIFIER
encode = OLD.encode
digest = OLD.digest


class MigrationContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = OLD.MigrationContracts
        cls.fixture.setUpClass()
        cls.root, cls.reference = cls.fixture.root, cls.fixture.reference
        cls.previous = copy.deepcopy(cls.fixture.integration)
        cls.historical_report = "analysis/release-0.4.0-selected-historical.json"
        cls.fixture.fixture.put(cls.root, cls.historical_report, encode({"success": False, "scope": "Historical fixture failure"}))
        cls.previous["deliveryInputs"].append({"path": cls.historical_report, "reason": "Selected historical fixture"})
        (cls.root / "source/packages/v5-recovery/integration.json").write_bytes(encode(cls.previous))
        cls.old_manifest = (cls.root / "analysis/release-0.4.0-engine-inputs.json").read_bytes()
        for name in ("source/VERSION", "native/desktop/Cargo.toml", "native/desktop/Cargo.lock",
                     "native/installer/Cargo.toml", "native/installer/Cargo.lock",
                     "tools/build_source.ps1", "tools/build_release.ps1"):
            path = cls.root / name
            path.write_bytes(path.read_bytes().replace(b"0.4.0", b"0.5.0"))
        for name in SYNC.BASE.DELIVERY_INPUTS:
            if not (cls.root / name).is_file():
                cls.fixture.fixture.put(cls.root, name, b"# Synthetic tool; never executed\n")
        cls.asset = "packages/v5-web/assets/_assets/cathorizon-usage.js"
        cls.fixture.fixture.put(cls.root, "source/" + cls.asset, b"// Original synthetic usage widget 050\n")
        cls.registrations = [{"path": cls.asset, "reason": "Independent usage widget", **SYNC.INDEPENDENT_METADATA}]
        cls.before = {p.relative_to(cls.root).as_posix(): digest(p.read_bytes()) for p in cls.root.rglob("*") if p.is_file()}
        cls.plan, cls.report = SYNC.build_plan(cls.root, cls.reference, "0.5.0", "050-fixture-1", cls.registrations)
        cls.after_plan = {p.relative_to(cls.root).as_posix(): digest(p.read_bytes()) for p in cls.root.rglob("*") if p.is_file()}
        cls.backup = SYNC.apply(cls.plan)
        cls.integration = json.loads((cls.root / "source/packages/v5-recovery/integration.json").read_bytes())
        cls.compiled = copy.deepcopy(cls.fixture.compiled)
        cls.compiled["version"] = "0.5.0+local"
        for row in cls.compiled["source_inputs"]:
            data = (cls.root / "source" / row["path"]).read_bytes()
            row.update(sha256=digest(data), bytes=len(data))
        web = json.loads((cls.root / "source/packages/v5-web/provenance.json").read_bytes())
        cls.compiled["web_inputs"] = [
            {"path": "packages/v5-web/assets/" + row["path"], "sha256": row["sha256"], "bytes": row["bytes"]}
            for row in web["files"]]
        cls.fixture.fixture.put(cls.root, SYNC.ENGINE_INPUTS_REPORT, encode(cls.compiled))

    @classmethod
    def tearDownClass(cls):
        cls.fixture.tearDownClass()

    def test_plan_is_read_only_and_writes_only_five_inventories(self):
        self.assertEqual(self.before, self.after_plan)
        self.assertEqual(set(self.plan.writes), {
            "source/packages/v5-recovery/" + name for name in
            ("current-integration.json", "integration.json", "provenance.json", "resources.json")
        } | {"source/packages/v5-web/provenance.json"})
        self.assertFalse(self.report["compiled_input_manifest_created"])
        self.assertFalse(self.report["product_validation_passed"])

    def test_previous_identities_and_preimages_survive(self):
        self.assertEqual((self.root / "analysis/release-0.4.0-engine-inputs.json").read_bytes(), self.old_manifest)
        self.assertEqual(self.integration["previousProductRelease"]["version"], "0.4.0")
        self.assertEqual(self.integration["previousProductRelease"]["compiledInputManifestSha256"], digest(self.old_manifest))
        self.assertIn(self.previous["previousProductRelease"], self.integration["historicalProductReleases"])
        self.assertTrue(self.backup.startswith("analysis/provenance-0.5.0-preimage-"))
        for name in self.plan.writes:
            self.assertEqual((self.root / self.backup / name).read_bytes(), self.plan.observed[name])

    def test_previous_selected_evidence_and_failure_survive(self):
        records = {row["path"]: row for row in self.integration["deliveryInputs"]}
        self.assertTrue({row["path"] for row in self.previous["deliveryInputs"]} <= records.keys())
        data = (self.root / self.historical_report).read_bytes()
        self.assertEqual(records[self.historical_report]["sha256"], digest(data))
        self.assertFalse(json.loads(data)["success"])

    def test_independent_assets_and_recovered_licenses_remain_distinct(self):
        row = next(row for row in self.integration["manualAdaptations"] if row["path"] == self.asset)
        for key, value in SYNC.INDEPENDENT_METADATA.items():
            self.assertEqual(row[key], value)
        self.assertTrue(all(row["license"] == "NOASSERTION" for row in self.integration["sourceModules"]))
        old_rows = {row["path"]: row for row in self.previous["manualAdaptations"]}
        new_rows = {row["path"]: row for row in self.integration["manualAdaptations"]}
        for name, old in old_rows.items():
            self.assertEqual(old.get("origin"), new_rows[name].get("origin"))
            self.assertEqual(old.get("license"), new_rows[name].get("license"))

    def test_repeat_with_independent_asset_is_idempotent(self):
        plan, _ = SYNC.build_plan(self.root, self.reference, "0.5.0", "050-fixture-1", self.registrations)
        self.assertEqual(plan.writes, {})

    def test_export_and_compiled_binding_roundtrip(self):
        data, index = self.fixture().bundle()
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            self.assertEqual(VERIFY.verify_source_inputs(archive, index), self.report["required_inputs"])
            compiled = VERIFY.verify_compiled_inputs(archive, index, "0.5.0")
        self.assertEqual(compiled["path"], SYNC.ENGINE_INPUTS_REPORT)
        VERIFY.verify_engine_binding({"engine_sha256": compiled["engine"]["sha256"],
                                      "engine_bytes": compiled["engine"]["bytes"]}, compiled, compiled)

    def test_previous_manifest_cannot_replace_new_build(self):
        with self.assertRaises(ValueError):
            VERIFY.compiled_records(json.loads(self.old_manifest), "0.5.0")
        data, index = self.fixture().bundle(omit=(SYNC.ENGINE_INPUTS_REPORT,))
        with zipfile.ZipFile(io.BytesIO(data)) as archive, self.assertRaises(ValueError):
            VERIFY.verify_compiled_inputs(archive, index, "0.5.0")

    def test_delivery_only_refuses_source_change(self):
        path = self.root / "source" / self.asset
        previous = path.read_bytes()
        try:
            path.write_bytes(previous + b"// edited after compilation\n")
            with self.assertRaisesRegex(ValueError, "rebuild required"):
                SYNC.delivery_plan(self.root, "0.5.0", "050-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT)
        finally:
            path.write_bytes(previous)

    def test_delivery_only_never_rewrites_captured_inputs(self):
        plan, report = SYNC.delivery_plan(self.root, "0.5.0", "050-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT)
        captured = {"source/" + row["path"] for row in self.compiled["source_inputs"] + self.compiled["web_inputs"]}
        self.assertFalse(captured & set(plan.writes))
        self.assertEqual(report["compiled_input_manifest"], SYNC.ENGINE_INPUTS_REPORT)

    def test_previous_input_cannot_be_reclassified(self):
        registration = {"path": "VERSION", "reason": "Incorrect reclassification", **SYNC.INDEPENDENT_METADATA}
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            SYNC.build_plan(self.root, self.reference, "0.5.0", "050-fixture-1", [registration])

    def test_private_team_and_generated_reports_cannot_be_selected(self):
        for name in ("analysis/private/result.json", "analysis/release-0.5.0-team.json", SYNC.ENGINE_INPUTS_REPORT,
                     "analysis/release-0.5.0-backup/private.json", "analysis/release-0.4.0-report.json"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                SYNC.include_evidence([name])

    def test_wrong_version_and_missing_revision_are_rejected(self):
        with self.assertRaisesRegex(ValueError, "explicit 0.5.0"):
            SYNC.build_plan(self.root, self.reference, "0.5.0", None, [])
        with self.assertRaisesRegex(ValueError, "only seals"):
            SYNC.check_versions(SYNC.Plan(self.root), "0.4.0")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path)
    args = parser.parse_args()
    result = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(MigrationContracts))
    subjects = ("tools/sync_050_provenance.py", "tools/test_050_provenance.py", "tools/verify_release.py")
    report = {"version": "0.5.0", "recorded_at_utc": datetime.now(timezone.utc).isoformat(),
              "success": result.wasSuccessful(), "tests": result.testsRun, "failures": len(result.failures),
              "errors": len(result.errors), "scope": "Synthetic trees and archives only; no product, model, build or installation",
              "subjects": {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in subjects}}
    if args.report:
        with args.report.open("x", encoding="utf-8") as stream:
            stream.write(encode(report).decode("utf-8"))
    print(json.dumps(report))
    return int(not result.wasSuccessful())


if __name__ == "__main__":
    raise SystemExit(main())
