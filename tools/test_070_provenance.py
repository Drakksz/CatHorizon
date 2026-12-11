#!/usr/bin/env python3
"""Migration counterexamples over the existing isolated 0.6.0 fixture."""
import copy
import importlib.util
import json
from pathlib import Path
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / "tools" / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


OLD = load("fixture_060_for_070", "test_060_provenance.py")
SYNC = load("sync_070_subject", "sync_070_provenance.py")


def reference_560_fixture(reference):
    """Small sealed-shaped reference; all bytes are inert fixture text."""
    directory = reference / "updates/20261211-reference"
    original = b"export const recoveredFixture560 = 'generated reference bytes';\n"
    derived = b"export const recoveredFixture560 = 'structurally derived bytes';\n"
    files = {
        "raw/generated-js/reference-fixture.js": original,
        "source/vfs/reference-fixture.js": original,
        "raw/structural-js/batch-000/modules/reference-fixture.js": derived,
    }
    assembly = {
        "schema_version": 1, "reference_product_version": "5.6.0",
        "original_ts_tsx_sources_recovered": False,
        "files": [{"path": "vfs/reference-fixture.js", "size": len(original),
                   "sha256": SYNC.sha(original), "origin": "current_generated_javascript",
                   "source_path": "raw/generated-js/reference-fixture.js"}],
    }
    structural = {
        "engine_sha256": "4148af9e929976586c9cb7fc6ec8d3261d1dc5ea21f479dd99693cb1129bc28c",
        "original_bun_source_maps": 0, "original_typescript_recovered": False,
        "modules": [{"original_js_path": "raw/generated-js/reference-fixture.js",
                     "original_sha256": SYNC.sha(original),
                     "derived_js": {"path": "raw/structural-js/batch-000/modules/reference-fixture.js",
                                    "size": len(derived), "sha256": SYNC.sha(derived)}}],
    }
    files["source/current-recovery/assembly.json"] = json.dumps(assembly).encode()
    files["analysis/rea/structural-index.json"] = json.dumps(structural).encode()
    for name, data in files.items():
        path = directory / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
    manifest = {"schema_version": 1, "reference_version": "5.6.0", "algorithm": "sha256",
                "files": [{"path": name, "bytes": len(data), "sha256": SYNC.sha(data)}
                          for name, data in files.items()], "file_count": len(files)}
    (directory / "delivery-manifest.json").write_text(json.dumps(manifest), encoding="utf-8")
    return directory


class MigrationContracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = OLD.MigrationContracts
        cls.fixture.setUpClass()
        cls.root, cls.reference = cls.fixture.root, cls.fixture.reference
        cls.reference_560 = reference_560_fixture(cls.reference)
        fixture_seal = SYNC.sha((cls.reference_560 / "delivery-manifest.json").read_bytes())
        patcher = mock.patch.object(SYNC, "REFERENCE_560_SEAL_SHA256", fixture_seal)
        patcher.start()
        cls.addClassCleanup(patcher.stop)
        cls.old_manifest = (cls.root / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes()
        cls.old_integration = (cls.root / "source/packages/v5-recovery/integration.json").read_bytes()
        for name in ("source/VERSION", "native/desktop/Cargo.toml", "native/desktop/Cargo.lock",
                     "native/installer/Cargo.toml", "native/installer/Cargo.lock", "tools/build_source.ps1",
                     "tools/build_release.ps1", "source/packages/cli/script/v5-web-assets.ts"):
            path = cls.root / name
            path.write_bytes(path.read_bytes().replace(b"0.6.0", b"0.7.0"))
        for name in SYNC.BASE.DELIVERY_INPUTS:
            path = cls.root / name
            if not path.is_file():
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(b"# Isolated fixture\n")
        cls.adapted = "packages/core/src/cathorizon-update-fixture.ts"
        target = cls.root / "source" / cls.adapted
        target.write_bytes(b"export const fixture = 'adapted behavior';\n")
        cls.registrations = [{"path": cls.adapted, "reason": "5.6.0 adaptation: synthetic behavior fixture"}]
        cls.plan, cls.report = SYNC.build_plan(cls.root, cls.reference, "0.7.0", "070-fixture-1", cls.registrations)
        cls.backup = SYNC.apply(cls.plan)
        cls.integration = json.loads((cls.root / "source/packages/v5-recovery/integration.json").read_bytes())
        cls.compiled = copy.deepcopy(cls.fixture.compiled)
        cls.compiled["version"] = "0.7.0+local"
        for row in cls.compiled["source_inputs"]:
            data = (cls.root / "source" / row["path"]).read_bytes()
            row.update(sha256=SYNC.sha(data), bytes=len(data))
        web = json.loads((cls.root / "source/packages/v5-web/provenance.json").read_bytes())
        cls.compiled["web_inputs"] = [{"path": "packages/v5-web/assets/" + row["path"],
                                       "sha256": row["sha256"], "bytes": row["bytes"]} for row in web["files"]]
        (cls.root / SYNC.ENGINE_INPUTS_REPORT).write_text(json.dumps(cls.compiled), encoding="utf-8")

    @classmethod
    def tearDownClass(cls):
        cls.fixture.tearDownClass()

    def test_preserved_published_identity_and_preimages(self):
        self.assertEqual((self.root / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes(), self.old_manifest)
        previous = self.integration["previousProductRelease"]
        self.assertEqual(previous["version"], "0.6.0")
        self.assertEqual(previous["compiledInputManifestSha256"], SYNC.sha(self.old_manifest))
        self.assertEqual((self.root / self.backup / "source/packages/v5-recovery/integration.json").read_bytes(), self.old_integration)
        self.assertTrue(self.backup.startswith("analysis/provenance-0.7.0-preimage-"))

    def test_idempotent_and_no_reclassification(self):
        plan, _ = SYNC.build_plan(self.root, self.reference, "0.7.0", "070-fixture-1", self.registrations)
        self.assertEqual(plan.writes, {})
        self.assertTrue(all(row["license"] == "NOASSERTION" for row in self.integration["sourceModules"]))
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            SYNC.build_plan(self.root, self.reference, "0.7.0", "070-fixture-1", [
                {"path": "VERSION", "reason": "Incorrect authorship", **SYNC.INDEPENDENT_METADATA}])

    def test_delivery_rejects_changed_compiled_source(self):
        target = self.root / "source" / self.compiled["web_inputs"][0]["path"]
        before = target.read_bytes()
        try:
            target.write_bytes(before + b"changed")
            with self.assertRaisesRegex(ValueError, "rebuild required"):
                SYNC.delivery_plan(self.root, "0.7.0", "070-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT,
                                   new_reference=self.reference_560)
        finally:
            target.write_bytes(before)

    def test_delivery_preserves_all_captured_inputs(self):
        plan, _ = SYNC.delivery_plan(self.root, "0.7.0", "070-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT,
                                     new_reference=self.reference_560)
        captured = {"source/" + row["path"] for row in self.compiled["source_inputs"] + self.compiled["web_inputs"]}
        self.assertFalse(set(plan.writes) & captured)

    def test_new_behavior_origin_stays_distinct_from_historical_recovery(self):
        row = next(item for item in self.integration["manualAdaptations"] if item["path"] == self.adapted)
        self.assertEqual(row["license"], "NOASSERTION")
        self.assertEqual(row["additionalReferenceVersion"], "5.6.0")
        self.assertEqual(self.integration["upstreamVersion"], "5.0.1")
        self.assertEqual(self.report["module_origins"], 1517)

    def inherited_uncaptured_fixture(self):
        name = "packages/core/test/historical-independent-fixture.test.ts"
        data = b"// Previously inventoried independent test; not a compiled source input.\n"
        target = self.root / "source" / name
        target.parent.mkdir(parents=True, exist_ok=True)
        self.assertFalse(target.exists())
        target.write_bytes(data)
        self.addCleanup(lambda: target.unlink(missing_ok=True))
        integration_path = self.root / "source/packages/v5-recovery/integration.json"
        before = integration_path.read_bytes()
        self.addCleanup(lambda: integration_path.write_bytes(before))
        previous = json.loads(before)
        row = {"path": name, "sha256": SYNC.sha(data), "bytes": len(data),
               "reason": "Historical independent test", **SYNC.INDEPENDENT_METADATA}
        previous["manualAdaptations"].append(row)
        integration_path.write_text(json.dumps(previous), encoding="utf-8")
        sources, web = SYNC.BASE.VERIFIER.compiled_records(json.loads(self.old_manifest), "0.6.0")
        self.assertNotIn(name, {item["path"] for item in sources + web})
        self.assertNotIn(name, previous.get("independentSources", {}).get("files", []))
        return name, data, row

    def test_historical_independent_test_outside_compiled_inputs_inherits_exact_inventory(self):
        name, _, row = self.inherited_uncaptured_fixture()
        integration = {"manualAdaptations": [copy.deepcopy(row)]}
        result = SYNC.protect_560_origins(SYNC.Plan(self.root), integration,
            SYNC.reference_560_catalog(self.reference_560), [])
        self.assertEqual(result, set())
        self.assertEqual(integration["manualAdaptations"][0], row)
        self.assertNotIn("authorshipEvidence", integration["manualAdaptations"][0])
        self.assertEqual(integration["manualAdaptations"][0]["path"], name)

    def test_edited_uncaptured_historical_test_needs_evidence_and_copy_or_derivative_stays_protected(self):
        name, data, row = self.inherited_uncaptured_fixture()
        target = self.root / "source" / name
        catalog = SYNC.reference_560_catalog(self.reference_560)
        target.write_bytes(b"X" * len(data))
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), {"manualAdaptations": [dict(row)]}, catalog, [])
        target.write_bytes(data)
        derived = {**row, "reason": "5.6.0 adaptation: historical file now contains a derived change"}
        with self.assertRaisesRegex(ValueError, "Cannot reclassify.*5.6.0"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), {"manualAdaptations": [derived]}, catalog,
                [{"path": name, "reason": derived["reason"], **SYNC.INDEPENDENT_METADATA}])
        target.write_bytes((self.reference_560 / "raw/generated-js/reference-fixture.js").read_bytes())
        with self.assertRaisesRegex(ValueError, "Cannot reclassify.*5.6.0"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), {"manualAdaptations": [dict(row)]}, catalog,
                [{"path": name, "reason": row["reason"], **SYNC.INDEPENDENT_METADATA}])

    def test_wrong_release_private_paths_and_previous_binary_rejected(self):
        with self.assertRaisesRegex(ValueError, "only seals"):
            SYNC.check_versions(SYNC.Plan(self.root), "0.6.0")
        with self.assertRaises(ValueError):
            SYNC.BASE.VERIFIER.compiled_records(json.loads(self.old_manifest), "0.7.0")
        for name in ("analysis/private.json", SYNC.ENGINE_INPUTS_REPORT, "analysis/release-0.7.0-team.json"):
            with self.assertRaises(ValueError):
                SYNC.include_evidence([name])

    def test_changed_selected_historical_tool_is_rejected_before_planning(self):
        name = "tools/sync_060_provenance.py"
        self.assertIn(name, SYNC.BASE.DELIVERY_INPUTS)
        target = self.root / name
        original = target.read_bytes()
        try:
            target.write_bytes(original + b"# altered old tool\n")
            with self.assertRaisesRegex(ValueError, "Historical delivery input changed"):
                SYNC.build_plan(self.root, self.reference, "0.7.0", "070-fixture-1", [])
        finally:
            target.write_bytes(original)

    def test_actual_560_reference_copy_cannot_be_registered_as_independent_mit(self):
        source = self.reference_560 / "raw/generated-js/reference-fixture.js"
        name = "packages/core/src/renamed-reference-copy-560.ts"
        (self.root / "source" / name).write_bytes(source.read_bytes())
        with self.assertRaisesRegex(ValueError, "Cannot reclassify.*5.6.0"):
            SYNC.build_plan(self.root, self.reference, "0.7.0", "070-fixture-1", [
                {"path": name, "reason": "Claimed independent implementation", **SYNC.INDEPENDENT_METADATA}])

    def historical_change(self, name, data):
        """Install a record only in the fixture, then mutate its payload."""
        integration_path = self.root / "source/packages/v5-recovery/integration.json"
        original = integration_path.read_bytes()
        target = self.root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        old_data = target.read_bytes() if target.exists() else None
        target.write_bytes(data)
        integration = json.loads(original)
        public = SYNC.BASE.EXPORTER.public_report_content(name, data, root=self.root)
        record = {"path": name, "sha256": SYNC.sha(public), "bytes": len(public),
                  "localSha256": SYNC.sha(data), "localBytes": len(data), "reason": "Historical fixture"}
        integration["deliveryInputs"] = [row for row in integration["deliveryInputs"] if row["path"] != name] + [record]
        integration_path.write_text(json.dumps(integration), encoding="utf-8")
        self.addCleanup(lambda: integration_path.write_bytes(original))
        if old_data is not None:
            self.addCleanup(lambda: target.write_bytes(old_data))
        else:
            self.addCleanup(lambda: target.unlink(missing_ok=True))
        return target, record

    def test_changed_versioned_report_is_blocked_before_full_and_delivery_collectors(self):
        target, _ = self.historical_change("analysis/version-0.6.0-fixture.json", b'{"success":false}\n')
        target.write_bytes(b'{"success":true }\n')  # Same byte length; hash still has to match.
        with mock.patch.object(SYNC.PREVIOUS, "build_plan") as full, mock.patch.object(SYNC.PREVIOUS, "delivery_plan") as delivery:
            for mode in ("full", "delivery"):
                with self.subTest(mode=mode), self.assertRaisesRegex(ValueError, "Historical delivery input changed"):
                    if mode == "full":
                        SYNC.build_plan(self.root, self.reference, "0.7.0", "070-fixture-1", [])
                    else:
                        SYNC.delivery_plan(self.root, "0.7.0", "070-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT,
                                           new_reference=self.reference_560)
            full.assert_not_called()
            delivery.assert_not_called()

    def test_historical_record_accepts_local_or_sanitized_bytes_and_retains_original_metadata(self):
        name = "analysis/release-0.5.0-sanitized-fixture.json"
        local = json.dumps({"path": str(self.root / "fixture"), "failure": True}).encode()
        target, record = self.historical_change(name, local)
        plan = SYNC.Plan(self.root)
        self.assertEqual(plan.historical_delivery[name], record)
        target.write_bytes(SYNC.BASE.EXPORTER.public_report_content(name, local, root=self.root))
        plan = SYNC.Plan(self.root)
        selected = {row["path"]: row for row in SYNC.delivery_records(plan)}
        self.assertEqual(selected[name], record)

    def test_historical_size_mismatch_and_concurrent_change_are_refused(self):
        target, _ = self.historical_change("analysis/release-0.6.0-size-fixture.json", b'{}\n')
        plan = SYNC.Plan(self.root)
        target.write_bytes(b'{ }\n')
        with self.assertRaisesRegex(ValueError, "Historical delivery input changed"):
            SYNC.Plan(self.root)
        with self.assertRaisesRegex(ValueError, "Input changed after planning"):
            plan.assert_unchanged()

    def test_shared_current_tools_and_new_docs_are_mutable_without_historical_false_positives(self):
        protected = ["analysis/release-0.6.0-report.json", "analysis/version-0.5.0-validation.md",
                     "tools/test_060_provenance.py", "tools/sync_050_provenance.py", "tools/check_020_compliance.py"]
        mutable = ["README.md", "AGENTS.md", "source/VERSION", "tools/build_release.ps1", "tools/verify_release.py",
                   "tools/sync_070_provenance.py", "analysis/version-0.7.0-validation.md", "docs/new-guide.md"]
        self.assertTrue(all(SYNC.historical_delivery_path(name) for name in protected))
        self.assertFalse(any(SYNC.historical_delivery_path(name) for name in mutable))
        for name in ("tools/build_release.ps1", "analysis/version-0.7.0-current-fixture.json"):
            target, _ = self.historical_change(name, b'{}\n')
            target.write_bytes(b'{"current":"changed intentionally"}\n')
            SYNC.Plan(self.root)

    def test_structural_copy_is_rejected_and_derivative_reason_cannot_keep_mit(self):
        source = self.reference_560 / "raw/structural-js/batch-000/modules/reference-fixture.js"
        name = "packages/core/src/derived-reference-copy-560.ts"
        (self.root / "source" / name).write_bytes(source.read_bytes())
        catalog = SYNC.reference_560_catalog(self.reference_560)
        for data, why in ((source.read_bytes(), "New renamed copy"), (b"changed derived fragment\n", "5.6.0 adaptation: derivative")):
            (self.root / "source" / name).write_bytes(data)
            integration = copy.deepcopy(self.integration)
            row = {"path": name, "sha256": SYNC.sha(data), "bytes": len(data), "reason": why, **SYNC.INDEPENDENT_METADATA}
            integration["manualAdaptations"].append(row)
            registration = {"path": name, "reason": why, **SYNC.INDEPENDENT_METADATA}
            with self.subTest(why=why), self.assertRaisesRegex(ValueError, "Cannot reclassify.*5.6.0"):
                SYNC.protect_560_origins(SYNC.Plan(self.root), integration, catalog, [registration])
            SYNC.protect_560_origins(SYNC.Plan(self.root), integration, catalog, [])
            self.assertEqual(row["license"], "NOASSERTION")
            self.assertNotEqual(row["origin"], "independent_cathorizon_implementation")
            self.assertNotIn("licenseFile", row)
            self.assertIn("not_original_typescript", row["sourceRepresentation"])

    def authored_registration(self, name, data, evidence_name):
        target = self.root / "source" / name
        target.parent.mkdir(parents=True, exist_ok=True)
        original = target.read_bytes() if target.exists() else None
        self.addCleanup(lambda: target.write_bytes(original) if original is not None else target.unlink(missing_ok=True))
        target.write_bytes(data)
        document = {"schema_version": 1, "records": [{"path": name, "sha256": SYNC.sha(data),
            **SYNC.INDEPENDENT_METADATA, "recoveredCodeCopied": False,
            "sourceRepresentation": "independently_authored_source",
            "basis": "Original fixture text authored against a documented interface; no recovered body copied."}]}
        raw = json.dumps(document).encode()
        evidence = self.root / evidence_name
        original_evidence = evidence.read_bytes() if evidence.exists() else None
        self.addCleanup(lambda: evidence.write_bytes(original_evidence) if original_evidence is not None else evidence.unlink(missing_ok=True))
        evidence.write_bytes(raw)
        return {"path": name, "reason": "Independently authored contract implementation", **SYNC.INDEPENDENT_METADATA,
                "authorshipEvidence": {"path": evidence_name, "sha256": SYNC.sha(raw)}}

    def test_new_independent_authorship_requires_evidence_for_exact_bytes(self):
        name = "packages/core/src/own-contract-fixture.ts"
        data = b"export const independentFixture = 'authored without reference body';\n"
        registration = self.authored_registration(name, data, "analysis/release-0.7.0-authorship-fixture.json")
        integration = copy.deepcopy(self.integration)
        row = {"path": name, "reason": registration["reason"], **SYNC.INDEPENDENT_METADATA}
        integration["manualAdaptations"].append(row)
        catalog = SYNC.reference_560_catalog(self.reference_560)
        without = {key: value for key, value in registration.items() if key != "authorshipEvidence"}
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), integration, catalog, [without])
        SYNC.protect_560_origins(SYNC.Plan(self.root), integration, catalog, [registration])
        self.assertEqual(row["license"], "MIT")
        (self.root / "source" / name).write_bytes(data + b"changed")
        with self.assertRaisesRegex(ValueError, "evidence conflicts"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), integration, catalog, [registration])

    def test_new_own_documentation_with_evidence_stays_mit_and_evidence_is_exported(self):
        name = "packages/v5-web/assets/docs/new-own-guide.js"
        evidence = "analysis/release-0.7.0-new-docs-authorship-fixture.json"
        registration = self.authored_registration(name, b"// independently authored new documentation behavior\n", evidence)
        evidence_path = self.root / evidence
        document = json.loads(evidence_path.read_bytes())
        document["records"][0]["basis"] += " Source authoring workspace: " + str(self.root / "fixture-authoring")
        raw = json.dumps(document).encode()
        evidence_path.write_bytes(raw)
        registration["authorshipEvidence"]["sha256"] = SYNC.sha(raw)
        plan, _ = SYNC.build_plan(self.root, self.reference, "0.7.0", "070-fixture-1", [registration])
        integration = json.loads(plan.effective("source/packages/v5-recovery/integration.json"))
        row = next(row for row in integration["manualAdaptations"] if row["path"] == name)
        self.assertEqual(row["license"], "MIT")
        public = SYNC.BASE.EXPORTER.public_report_content(evidence, raw, root=self.root)
        self.assertNotEqual(public, raw)
        proof = row["authorshipEvidence"]
        self.assertEqual(proof["sha256"], SYNC.sha(public))
        self.assertEqual(proof["localSha256"], SYNC.sha(raw))
        evidence_path.write_bytes(public)
        self.assertEqual(SYNC.authorship_evidence(plan=SYNC.Plan(self.root), source=name,
            data=(self.root / "source" / name).read_bytes(), evidence=proof), proof)
        self.assertIn(evidence, {row["path"] for row in integration["deliveryInputs"]})
        web = json.loads(plan.effective("source/packages/v5-web/provenance.json"))
        self.assertEqual(next(row for row in web["files"] if row["path"] == "docs/new-own-guide.js")["license"], "MIT")

    def test_reference_seal_or_origin_hash_tampering_is_refused_without_recovery_execution(self):
        path = self.reference_560 / "delivery-manifest.json"
        original = path.read_bytes()
        try:
            path.write_bytes(original + b" ")
            with self.assertRaisesRegex(ValueError, "reference seal differs"):
                SYNC.reference_560_catalog(self.reference_560)
            document = json.loads(original)
            structural = next(row for row in document["files"] if row["path"] == "raw/structural-js/batch-000/modules/reference-fixture.js")
            structural["sha256"] = "a" * 64
            modified = json.dumps(document).encode()
            path.write_bytes(modified)
            with mock.patch.object(SYNC, "REFERENCE_560_SEAL_SHA256", SYNC.sha(modified)):
                with self.assertRaisesRegex(ValueError, "origin/hash differs"):
                    SYNC.reference_560_catalog(self.reference_560)
        finally:
            path.write_bytes(original)

    def legacy_web_fixture(self):
        name = self.fixture.asset
        relative = name.removeprefix("packages/v5-web/assets/")
        web_path = self.root / "source/packages/v5-web/provenance.json"
        before = web_path.read_bytes()
        self.addCleanup(lambda: web_path.write_bytes(before))
        web = json.loads(before)
        row = next(item for item in web["files"] if item["path"] == relative)
        row.update(origin="cathorizon-0.2.0", license="MIT",
                   transformation="Original CatHorizon 0.2.0 web asset (MIT; attributed own designs)")
        row.pop("licenseFile", None)
        row.pop("authorshipEvidence", None)
        web_path.write_text(json.dumps(web), encoding="utf-8")
        integration_path = self.root / "source/packages/v5-recovery/integration.json"
        old_integration = integration_path.read_bytes()
        self.addCleanup(lambda: integration_path.write_bytes(old_integration))
        integration = json.loads(old_integration)
        integration["manualAdaptations"] = [item for item in integration["manualAdaptations"] if item["path"] != name]
        integration_path.write_text(json.dumps(integration), encoding="utf-8")
        captured = next(item for item in json.loads(self.old_manifest)["web_inputs"] if item["path"] == name)
        data = (self.root / "source" / name).read_bytes()
        self.assertEqual((captured["sha256"], captured["bytes"]), (SYNC.sha(data), len(data)))
        return name, copy.deepcopy(row), data

    def test_legacy_web_mit_origin_inherits_exact_compiled_bytes_without_canonical_metadata(self):
        name, row, _ = self.legacy_web_fixture()
        web = {"files": [copy.deepcopy(row)]}
        evidence = SYNC.protect_560_web_origins(SYNC.Plan(self.root), web,
            SYNC.reference_560_catalog(self.reference_560), [])
        self.assertEqual(evidence, set())
        self.assertEqual(web["files"][0], row)
        self.assertNotIn("licenseFile", row)
        self.assertNotIn("authorshipEvidence", row)
        plan, _ = SYNC.build_plan(self.root, self.reference, "0.7.0", "070-fixture-1", self.registrations)
        planned = json.loads(plan.effective("source/packages/v5-web/provenance.json"))
        self.assertEqual(next(item for item in planned["files"] if item["path"] == row["path"]), row)
        planned_integration = json.loads(plan.effective("source/packages/v5-recovery/integration.json"))
        self.assertNotIn(name, {item["path"] for item in planned_integration["manualAdaptations"]})

    def test_legacy_web_changed_new_or_unbound_mit_still_needs_evidence_and_copy_guard_wins(self):
        name, row, data = self.legacy_web_fixture()
        target = self.root / "source" / name
        self.addCleanup(lambda: target.write_bytes(data))
        catalog = SYNC.reference_560_catalog(self.reference_560)
        target.write_bytes(b"X" * len(data))
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_web_origins(SYNC.Plan(self.root), {"files": [dict(row)]}, catalog, [])
        # Rehashing the current web inventory cannot replace the compiled proof.
        web_path = self.root / "source/packages/v5-web/provenance.json"
        old_web = web_path.read_bytes()
        forged = json.loads(old_web)
        rewritten = next(item for item in forged["files"] if item["path"] == row["path"])
        rewritten["sha256"] = SYNC.sha(target.read_bytes())
        try:
            web_path.write_text(json.dumps(forged), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "authorship evidence required"):
                SYNC.protect_560_web_origins(SYNC.Plan(self.root), {"files": [dict(rewritten)]}, catalog, [])
        finally:
            web_path.write_bytes(old_web)
        target.write_bytes(data)
        new_name = "packages/v5-web/assets/legacy-looking-new-fixture.js"
        new_target = self.root / "source" / new_name
        self.assertFalse(new_target.exists())
        new_target.write_bytes(data)
        self.addCleanup(lambda: new_target.unlink(missing_ok=True))
        new_row = {**row, "path": "legacy-looking-new-fixture.js"}
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_web_origins(SYNC.Plan(self.root), {"files": [new_row]}, catalog, [])
        # A current inventory entry by itself cannot establish historical MIT.
        previous = json.loads(web_path.read_bytes())
        previous["files"].append(dict(new_row))
        web_path.write_text(json.dumps(previous), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_web_origins(SYNC.Plan(self.root), {"files": [dict(new_row)]}, catalog, [])
        # Even matching historical bytes do not override a declared derivation.
        derived = [{"path": name, "reason": "5.6.0 adaptation: changed recovered behavior"}]
        web = {"files": [dict(row)]}
        SYNC.protect_560_web_origins(SYNC.Plan(self.root), web, catalog, derived)
        self.assertEqual(web["files"][0]["license"], "NOASSERTION")
        # A reference identity still wins when all historical metadata matches.
        matching_copy_catalog = {**catalog, "identities": catalog["identities"] | {(SYNC.sha(data), len(data))}}
        web = {"files": [dict(row)]}
        SYNC.protect_560_web_origins(SYNC.Plan(self.root), web, matching_copy_catalog, [])
        self.assertEqual(web["files"][0]["license"], "NOASSERTION")
        with self.assertRaisesRegex(ValueError, "Cannot reclassify.*5.6.0"):
            SYNC.protect_560_web_origins(SYNC.Plan(self.root), {"files": [dict(row)]}, matching_copy_catalog,
                [{"path": name, "reason": "False independent claim", **SYNC.INDEPENDENT_METADATA}])

    def test_renamed_reference_web_copy_is_not_mit_even_without_an_adaptation_registration(self):
        name = "packages/v5-web/assets/copied-reference-fixture.js"
        data = (self.reference_560 / "raw/generated-js/reference-fixture.js").read_bytes()
        (self.root / "source" / name).write_bytes(data)
        web = json.loads((self.root / "source/packages/v5-web/provenance.json").read_bytes())
        row = {"path": "copied-reference-fixture.js", "sha256": SYNC.sha(data), "bytes": len(data), **SYNC.INDEPENDENT_METADATA}
        web["files"].append(row)
        SYNC.protect_560_web_origins(SYNC.Plan(self.root), web, SYNC.reference_560_catalog(self.reference_560), [])
        self.assertEqual(row["license"], "NOASSERTION")
        self.assertIn("not_original_tsx", row["sourceRepresentation"])
        self.assertNotIn("licenseFile", row)
        old_web_path = self.root / "source/packages/v5-web/provenance.json"
        original_web = old_web_path.read_bytes()
        new_name = "packages/v5-web/assets/new-unproven-own-fixture.js"
        (self.root / "source" / new_name).write_bytes(b"// new authored claim without evidence\n")
        new_row = {"path": "new-unproven-own-fixture.js", **SYNC.INDEPENDENT_METADATA}
        web["files"].append(new_row)
        try:
            old_web_path.write_text(json.dumps(web), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "authorship evidence required"):
                SYNC.protect_560_web_origins(SYNC.Plan(self.root), web,
                    SYNC.reference_560_catalog(self.reference_560), [])
        finally:
            old_web_path.write_bytes(original_web)

    def test_delivery_rejects_new_unclassified_560_copy_without_rewriting_compiled_inputs(self):
        integration_path = self.root / "source/packages/v5-recovery/integration.json"
        original = integration_path.read_bytes()
        name = "packages/core/src/postbuild-reference-copy.ts"
        data = (self.reference_560 / "raw/generated-js/reference-fixture.js").read_bytes()
        (self.root / "source" / name).write_bytes(data)
        value = json.loads(original)
        value["manualAdaptations"].append({"path": name, "reason": "Unclassified fixture copy", **SYNC.INDEPENDENT_METADATA})
        try:
            integration_path.write_text(json.dumps(value), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "provenance changed after compilation; rebuild required"):
                SYNC.delivery_plan(self.root, "0.7.0", "070-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT,
                                   new_reference=self.reference_560)
            self.assertEqual((self.root / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes(), self.old_manifest)
        finally:
            integration_path.write_bytes(original)


if __name__ == "__main__":
    unittest.main()
