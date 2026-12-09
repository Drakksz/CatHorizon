#!/usr/bin/env python3
"""Exercise the production source importer against synthetic disposable trees."""
from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

IMPORTER_FILE = Path(__file__).with_name("integrate_current_source.py")
SPEC = importlib.util.spec_from_file_location("current_importer_under_test", IMPORTER_FILE)
if SPEC is None or SPEC.loader is None:
    raise RuntimeError("Cannot load the source importer for fixture-only tests")
IMPORTER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(IMPORTER)
ORIGIN = "current_artifact_embedded_source_representation"


class GuardContracts(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="current-import-fixture-", dir=os.environ["CATHORIZON_CURRENT_TEST_ROOT"])
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.project = self.root / "project"
        self.source = self.project / "source"
        self.reference = self.root / "reference"
        self.scaffold = self.reference / "reconstruction/source"
        self.scaffold.mkdir(parents=True)
        self.rows = []
        self.old = {"manualAdaptations": [], "sourceModules": []}
        self.write_json(self.source / "packages/v5-recovery/integration.json", self.old)
        for name in ["bun.lock", "packages/plugin/package.json"]:
            self.add_input(name, b"frozen fixture\n", b"frozen fixture\n")
        for name, value in [("ROOT", self.project), ("SOURCE", self.source)]:
            active = patch.object(IMPORTER, name, value)
            active.start()
            self.addCleanup(active.stop)

    def write(self, file: Path, data: bytes):
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_bytes(data)

    def write_json(self, file: Path, value):
        self.write(file, json.dumps(value).encode("utf-8"))

    def add_input(self, relative: str, before: bytes | None = b"baseline\n", incoming: bytes = b"current\n", baseline: bytes = b"baseline\n"):
        self.write(self.reference / "source" / relative, incoming)
        self.write(self.scaffold / relative, baseline)
        if before is not None:
            self.write(self.source / relative, before)
        self.rows.append({"path": relative, "origin": ORIGIN, "sha256": hashlib.sha256(incoming).hexdigest()})

    def plan(self):
        self.write_json(self.source / "packages/v5-recovery/integration.json", self.old)
        self.write_json(self.reference / "source/current-recovery/assembly.json", {"files": self.rows, "transformed_jsx_files": []})
        self.write_json(self.reference / "delivery-manifest-5.0.1-recovered.2.json", {
            "revision": "5.0.1-recovered.2",
            "files": [{"path": "source/" + row["path"], "sha256": row["sha256"], "size": (self.reference / "source" / row["path"]).stat().st_size} for row in self.rows],
        })
        return IMPORTER.plan(self.reference)

    def row(self, plan, relative):
        return next(row for row in plan["files"] if row["path"] == relative)

    def test_recorded_manual_and_changed_recovered_adaptations_are_deferred(self):
        manual, recovered = "packages/core/src/fixture-manual.ts", "packages/core/src/fixture-recovered.ts"
        for relative in [manual, recovered]:
            self.add_input(relative)
        self.old["manualAdaptations"].append({"path": manual, "sha256": "fixture"})
        self.old["sourceModules"].append({"path": recovered, "integratedSha256": "original", "finalSha256": "adapted"})
        plan = self.plan()
        for relative in [manual, recovered]:
            self.assertEqual(self.row(plan, relative)["action"], "deferred_adaptation")
            self.assertEqual((self.source / relative).read_bytes(), b"baseline\n")

    def test_unrecorded_local_change_and_explicit_prompt_merge_are_deferred(self):
        changed, prompt = "packages/core/src/fixture-local.ts", "packages/core/src/session/prompt.ts"
        self.add_input(changed, b"local author change\n")
        self.add_input(prompt)
        plan = self.plan()
        self.assertEqual(self.row(plan, changed)["action"], "deferred_local_change")
        self.assertEqual(self.row(plan, prompt)["action"], "deferred_adaptation")

    def test_missing_and_unchanged_scaffold_inputs_import_with_exact_preimage_backup(self):
        first, second = "packages/core/src/fixture-new.ts", "packages/core/src/fixture-update.ts"
        self.add_input(first, None)
        self.add_input(second)
        plan = self.plan()
        IMPORTER.apply(self.reference, plan)
        for relative in [first, second]:
            self.assertEqual((self.source / relative).read_bytes(), b"current\n")
        backup = self.project / "analysis/integration-0.3.0/before/source"
        self.assertEqual((backup / second).read_bytes(), b"baseline\n")
        self.assertFalse((backup / first).exists())
        self.assertTrue(json.loads((self.source / "packages/v5-recovery/current-integration.json").read_bytes())["applied"])

    def test_stale_target_aborts_before_first_backup_or_source_write(self):
        relative = "packages/core/src/fixture-stale.ts"
        self.add_input(relative)
        plan = self.plan()
        self.write(self.source / relative, b"another editor changed this\n")
        with self.assertRaisesRegex(ValueError, "Target changed after planning"):
            IMPORTER.apply(self.reference, plan)
        self.assertFalse((self.project / "analysis/integration-0.3.0").exists())
        self.assertEqual((self.source / relative).read_bytes(), b"another editor changed this\n")

    def test_changed_reference_seal_rejects_planning_without_writes(self):
        relative = "packages/core/src/fixture-seal.ts"
        self.add_input(relative)
        self.plan()
        self.write(self.reference / "source" / relative, b"modified after seal\n")
        with self.assertRaisesRegex(ValueError, "Reference differs from its sealed delivery"):
            IMPORTER.plan(self.reference)
        self.assertEqual((self.source / relative).read_bytes(), b"baseline\n")

    def test_path_traversal_and_absolute_windows_paths_are_rejected(self):
        for relative in ["../escape", "/absolute", "C:/absolute", "folder\\escape"]:
            with self.assertRaises(ValueError):
                IMPORTER.safe_file(self.source, relative)

    def test_linked_input_is_rejected(self):
        target = self.root / "outside"
        target.mkdir()
        linked = self.source / "linked"
        try:
            linked.symlink_to(target, target_is_directory=True)
        except OSError:
            self.skipTest("Creating a fixture symlink is unavailable on this Windows profile")
        self.addCleanup(linked.unlink)
        with self.assertRaisesRegex(ValueError, "Linked input refused"):
            IMPORTER.safe_file(self.source, "linked/input.ts")

    def test_existing_integration_evidence_is_not_overwritten(self):
        self.add_input("packages/core/src/fixture-repeat.ts")
        plan = self.plan()
        evidence = self.project / "analysis/integration-0.3.0"
        self.write(evidence / "sentinel.txt", b"preserved evidence")
        with self.assertRaisesRegex(ValueError, "refusing to overwrite"):
            IMPORTER.apply(self.reference, plan)
        self.assertEqual((evidence / "sentinel.txt").read_bytes(), b"preserved evidence")

    def test_tui_replacement_is_an_explicit_owner_exception_to_adaptation_defer(self):
        relative = "packages/tui/src/fixture.tsx"
        self.add_input(relative)
        self.old["manualAdaptations"].append({"path": relative, "sha256": "fixture"})
        self.assertEqual(self.row(self.plan(), relative)["action"], "import")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--report", type=Path, required=True)
    args = parser.parse_args()
    result = unittest.TextTestRunner(verbosity=1).run(unittest.defaultTestLoader.loadTestsFromTestCase(GuardContracts))
    report = {
        "scope": "Production importer in synthetic disposable filesystem trees; no real source assembly executed",
        "importer_sha256": hashlib.sha256(IMPORTER_FILE.read_bytes()).hexdigest(),
        "tests_run": result.testsRun, "failures": len(result.failures), "errors": len(result.errors),
        "skipped": [{"test": str(test), "reason": reason} for test, reason in result.skipped],
        "passed": result.wasSuccessful(),
        "failure_details": [{"test": str(test), "traceback": body} for test, body in result.failures + result.errors],
    }
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    raise SystemExit(main())
