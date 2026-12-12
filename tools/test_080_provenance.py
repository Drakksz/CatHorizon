#!/usr/bin/env python3
"""Small offline fixtures for the 0.8.0 specialization; no product or real seal.

The inherited full 1517-module collector is replaced only in one fixture test.
History, authorship, reference catalog, writers and delivery guards run normally.
"""
from __future__ import annotations

import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
TEMP_ROOT = Path(tempfile.gettempdir()) / "opencode"


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / "tools" / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SYNC = load("sync_080_subject", "sync_080_provenance.py")
OLD = load("fixture_070_catalog_for_080", "test_070_provenance.py")
INTEGRATION = SYNC.INTEGRATION
WEB = "source/packages/v5-web/provenance.json"
CURRENT = "source/packages/v5-recovery/current-integration.json"
OWN = "packages/core/src/independent-fixture.ts"
ASSET = "packages/v5-web/assets/own-fixture.js"
REPORT = "analysis/release-0.7.0-failure-fixture.json"


def encoded(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


class MigrationContracts(unittest.TestCase):
    def put(self, name, data):
        target = self.root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return target

    def document(self, name):
        return json.loads((self.root / name).read_bytes())

    def record(self, name, reason="Preserved fixture identity"):
        raw = (self.root / name).read_bytes()
        public = SYNC.BASE.EXPORTER.public_report_content(name, raw, root=self.root)
        return {"path": name, "sha256": SYNC.sha(public), "bytes": len(public),
                "localSha256": SYNC.sha(raw), "localBytes": len(raw),
                "publicReportSanitized": public != raw, "reason": reason}

    def compiled(self, version):
        def entry(name):
            data = (self.root / "source" / name).read_bytes()
            return {"path": name, "sha256": SYNC.sha(data), "bytes": len(data)}
        names = SYNC.BASE.VERIFIER.COMPILED_SOURCE_MINIMUM | {CURRENT.removeprefix("source/"), WEB.removeprefix("source/"), OWN}
        return {"schema_version": 1, "version": version, "source_root": "source",
                "engine": {"sha256": "f" * 64, "bytes": 32},
                "source_inputs": [entry(name) for name in sorted(names)], "web_inputs": [entry(ASSET)]}

    def setUp(self):
        TEMP_ROOT.mkdir(exist_ok=True)
        temp = tempfile.TemporaryDirectory(prefix="cathorizon080-provenance-fixture-", dir=TEMP_ROOT)
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / "product"
        self.reference = Path(temp.name) / "reference"
        self.reference560 = OLD.reference_560_fixture(self.reference)
        patcher = mock.patch.object(SYNC.PREVIOUS, "REFERENCE_560_SEAL_SHA256",
                                    SYNC.sha((self.reference560 / "delivery-manifest.json").read_bytes()))
        patcher.start()
        self.addCleanup(patcher.stop)
        for name in SYNC.BASE.VERIFIER.COMPILED_SOURCE_MINIMUM:
            self.put("source/" + name, b"// Inert compiled input fixture\n")
        self.put("source/VERSION", b"0.7.0\n")
        self.put("source/bun.lock", b'{"workspaces":{"packages/plugin":{"dependencies":{"@ai-sdk/provider":"3.0.19"}}}}\n')
        self.put("source/packages/plugin/package.json", encoded({"dependencies": {"@ai-sdk/provider": "3.0.19"}}))
        self.put("source/" + OWN, b"export const fixture = 'independent own contract';\n")
        self.put("source/" + ASSET, b"// Historical own MIT browser fixture\n")
        self.put(CURRENT, encoded({"version": "0.7.0", "reference_version": "5.0.1",
                                   "reference_revision": "5.0.1-recovered.2", "hashes_synchronized": True, "files": []}))
        raw = (self.root / "source" / ASSET).read_bytes()
        self.put(WEB, encoded({"version": "0.7.0", "files": [{"path": ASSET.removeprefix("packages/v5-web/assets/"),
            "bytes": len(raw), "sha256": SYNC.sha(raw), "license": "MIT", "origin": "cathorizon-0.2.0",
            "transformation": "Historical independent fixture attribution"}]}))
        self.put("source/packages/v5-recovery/resources.json", encoded({"version": "0.7.0", "resources": []}))
        self.put("source/packages/v5-recovery/provenance.json", encoded({"productVersion": "0.7.0", "upstreamVersion": "5.0.1"}))
        self.put(REPORT, encoded({"status": "failed", "path": str(self.root / "fixture-private-path")}))
        for name in ("tools/sync_070_provenance.py", "tools/sync_080_provenance.py", "tools/test_080_provenance.py"):
            self.put(name, b"# Inert tool fixture; never executed\n")
        self.manifest070 = encoded(self.compiled("0.7.0"))
        self.put(SYNC.PREVIOUS_INPUTS_REPORT, self.manifest070)
        patcher = mock.patch.object(SYNC, "PREVIOUS_INPUTS_SHA256", SYNC.sha(self.manifest070))
        patcher.start()
        self.addCleanup(patcher.stop)
        raw = (self.root / "source" / OWN).read_bytes()
        self.put(INTEGRATION, encoded({
            "version": "0.7.0", "upstreamVersion": "5.0.1", "buildRevision": "070-fixture-final",
            "sourceArchive": {"compiledInputManifest": SYNC.PREVIOUS_INPUTS_REPORT, "requiredInputFiles": 0},
            "previousProductRelease": {"version": "0.6.0", "compiledInputManifestSha256": "a" * 64},
            "historicalProductReleases": [{"version": "0.5.0"}],
            "sourceModules": [{"path": OWN, "license": "NOASSERTION", "origin": "stored_source_text_fixture"}],
            "manualAdaptations": [{"path": OWN, "sha256": SYNC.sha(raw), "bytes": len(raw),
                "reason": "Historical independent fixture", **SYNC.INDEPENDENT_METADATA}],
            "deliveryInputs": [self.record(REPORT), self.record("tools/sync_070_provenance.py"),
                               self.record(SYNC.PREVIOUS_INPUTS_REPORT)],
        }))
        integration = (self.root / INTEGRATION).read_bytes()
        baseline = encoded({
            "schema_version": 1, "product": "CatHorizon", "version": "0.8.0",
            "previous_product_version": "0.7.0",
            "published_documentation_commit": SYNC.BASELINE_DOCUMENTATION_COMMIT,
            "published_tag_commit": SYNC.BASELINE_TAG_COMMIT,
            "previous_integration": {"path": INTEGRATION, "sha256": SYNC.sha(integration),
                                     "bytes": len(integration), "git_blob": "b" * 40},
            "previous_compiled_manifest_sha256": SYNC.sha(self.manifest070),
            "deliveryInputs": copy.deepcopy(self.document(INTEGRATION)["deliveryInputs"]),
        })
        self.put(SYNC.BASELINE_REPORT, baseline)
        patcher = mock.patch.object(SYNC, "BASELINE_SHA256", SYNC.sha(baseline))
        patcher.start()
        self.addCleanup(patcher.stop)
        for mapping, values in ((SYNC.BASE.DELIVERY_INPUTS, {
                "tools/sync_080_provenance.py": "Current fixture tool", "tools/test_080_provenance.py": "Current fixture tests"}),
                (SYNC.BASE.OPTIONAL_EVIDENCE, {"analysis/release-0.8.0-release-notes.md": "Optional current evidence"})):
            patcher = mock.patch.dict(mapping, values, clear=True)
            patcher.start()
            self.addCleanup(patcher.stop)
        self.versions("0.8.0")

    def versions(self, version):
        self.put("source/VERSION", (version + "\n").encode())
        for crate in ("desktop", "installer"):
            for extension in ("toml", "lock"):
                self.put(f"native/{crate}/Cargo.{extension}", f'name = "cathorizon-{crate}"\nversion = "{version}"\n'.encode())
        for name in ("tools/build_source.ps1", "tools/build_release.ps1"):
            self.put(name, f"[string]$Version = '{version}'\n".encode())
        self.put("source/packages/cli/script/v5-web-assets.ts",
                 f'if (manifest.version !== (process.env.OPENCODE_VERSION ?? "{version}")) throw Error();\n'.encode())

    def tiny_collector(self, root, reference, version, revision, registrations):
        """Only the old full collector is stubbed; exercise real outer 070/080 stages."""
        self.assertEqual(registrations, [])
        plan = SYNC.Plan(root)
        SYNC.check_versions(plan, version)
        for name, field in ((CURRENT, "version"), (WEB, "version"),
                            ("source/packages/v5-recovery/resources.json", "version"),
                            ("source/packages/v5-recovery/provenance.json", "productVersion")):
            doc = plan.document(name)
            doc[field] = version
            plan.put_json(name, doc)
        doc = plan.document(INTEGRATION)
        doc.update(version=version, buildRevision=revision, currentIntegrationSha256=SYNC.sha(plan.effective(CURRENT)),
                   deliveryInputs=SYNC.BASE.delivery_records(plan))
        plan.put_json(INTEGRATION, doc)
        return plan, {"ok": True, "required_inputs": 0, "dependency_alignment": SYNC.BASE.dependency_alignment(plan)}

    def seal_fixture(self):
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector):
            plan, report = SYNC.build_plan(self.root, self.reference, "0.8.0", "080-fixture-1", [], new_reference=self.reference560)
        SYNC.apply(plan)
        self.put(SYNC.ENGINE_INPUTS_REPORT, encoded(self.compiled("0.8.0")))
        return plan, report

    def test_snapshot_and_outer_dry_plan_are_additive_and_idempotent(self):
        before = (self.root / INTEGRATION).read_bytes()
        historical = self.document(INTEGRATION)
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector):
            plan, report = SYNC.build_plan(self.root, self.reference, "0.8.0", "080-fixture-1", [], new_reference=self.reference560)
        self.assertEqual((self.root / INTEGRATION).read_bytes(), before)
        self.assertEqual(len(plan.writes), 5)
        planned = json.loads(plan.effective(INTEGRATION))
        self.assertEqual(planned["previousProductRelease"]["integrationSha256"], SYNC.sha(before))
        self.assertEqual(planned["previousProductRelease"]["compiledInputManifestSha256"], SYNC.sha(self.manifest070))
        self.assertEqual(planned["sourceArchive"]["compiledInputManifest"], SYNC.ENGINE_INPUTS_REPORT)
        self.assertEqual(planned["sourceModules"], historical["sourceModules"])
        self.assertEqual(planned["manualAdaptations"], historical["manualAdaptations"])
        self.assertIn(historical["previousProductRelease"], planned["historicalProductReleases"])
        self.assertEqual(report["previous_product_version"], "0.7.0")
        backup = SYNC.apply(plan)
        self.assertTrue(backup.startswith("analysis/provenance-0.8.0-preimage-"))
        self.assertEqual((self.root / backup / INTEGRATION).read_bytes(), before)
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector):
            repeat, _ = SYNC.build_plan(self.root, self.reference, "0.8.0", "080-fixture-1", [], new_reference=self.reference560)
        self.assertEqual(repeat.writes, {})
        self.assertEqual((self.root / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes(), self.manifest070)

    def test_changed_070_report_stops_full_and_delivery_before_collectors(self):
        self.put(REPORT, (self.root / REPORT).read_bytes().replace(b"failed", b"passed"))
        with mock.patch.object(SYNC.PREVIOUS.PREVIOUS, "build_plan") as full, mock.patch.object(SYNC.BASE, "delivery_plan") as delivery:
            for mode in ("full", "delivery"):
                with self.subTest(mode=mode), self.assertRaisesRegex(ValueError, "Historical delivery input changed"):
                    if mode == "full":
                        SYNC.build_plan(self.root, self.reference, "0.8.0", "080-fixture-1", [], new_reference=self.reference560)
                    else:
                        SYNC.delivery_plan(self.root, "0.8.0", None, self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560)
            full.assert_not_called()
            delivery.assert_not_called()

    def test_sanitized_070_history_keeps_entire_original_record(self):
        old = self.document(INTEGRATION)["deliveryInputs"][0]
        public = SYNC.BASE.EXPORTER.public_report_content(REPORT, (self.root / REPORT).read_bytes(), root=self.root)
        self.put(REPORT, public)
        rows = {row["path"]: row for row in SYNC.BASE.delivery_records(SYNC.Plan(self.root))}
        self.assertEqual(rows[REPORT], old)
        self.assertEqual(json.loads(public)["status"], "failed")

    def test_receipt_and_mutable_history_row_rewritten_together_are_refused(self):
        self.put(REPORT, (self.root / REPORT).read_bytes().replace(b"failed", b"passed"))
        doc = self.document(INTEGRATION)
        doc["deliveryInputs"][0] = self.record(REPORT)
        self.put(INTEGRATION, encoded(doc))
        with self.assertRaisesRegex(ValueError, "baseline"):
            SYNC.Plan(self.root)
        with mock.patch.object(SYNC.PREVIOUS.PREVIOUS, "build_plan") as full, mock.patch.object(SYNC.BASE, "delivery_plan") as delivery:
            for mode in ("full", "delivery"):
                with self.subTest(mode=mode), self.assertRaisesRegex(ValueError, "baseline"):
                    if mode == "full":
                        SYNC.build_plan(self.root, self.reference, "0.8.0", "080-fixture-1", [], new_reference=self.reference560)
                    else:
                        SYNC.delivery_plan(self.root, "0.8.0", None, self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560)
            full.assert_not_called()
            delivery.assert_not_called()
        baseline = self.document(SYNC.BASELINE_REPORT)
        baseline["deliveryInputs"][0] = self.record(REPORT)
        self.put(SYNC.BASELINE_REPORT, encoded(baseline))
        with self.assertRaisesRegex(ValueError, "baseline identity differs"):
            SYNC.Plan(self.root)

    def test_missing_added_and_metadata_changed_historical_rows_are_refused(self):
        original = (self.root / INTEGRATION).read_bytes()
        extra = "analysis/release-0.7.0-invented-fixture.json"
        self.put(extra, b'{"status":"invented history"}\n')
        for mutation in ("missing", "added", "reason", "metadata", "path_case", "metadata_type"):
            with self.subTest(mutation=mutation):
                doc = json.loads(original)
                if mutation == "missing":
                    doc["deliveryInputs"].pop(0)
                elif mutation == "added":
                    doc["deliveryInputs"].append(self.record(extra))
                elif mutation == "reason":
                    doc["deliveryInputs"][0]["reason"] = "Rewritten historical meaning"
                elif mutation == "path_case":
                    doc["deliveryInputs"][0]["path"] = REPORT.replace("failure", "FAILURE")
                elif mutation == "metadata_type":
                    doc["deliveryInputs"][0]["publicReportSanitized"] = int(doc["deliveryInputs"][0]["publicReportSanitized"])
                else:
                    doc["deliveryInputs"][0]["operatorAddedField"] = "Unproven metadata"
                self.put(INTEGRATION, encoded(doc))
                with self.assertRaisesRegex(ValueError, "baseline"):
                    SYNC.Plan(self.root)
        self.put(INTEGRATION, original)
        current = "analysis/release-0.8.0-current-fixture.json"
        shared = "tools/shared-fixture.py"
        self.put(current, b'{"status":"current 080 evidence"}\n')
        self.put(shared, b"# Shared tool can evolve\n")
        doc = json.loads(original)
        doc["deliveryInputs"].extend([self.record(current), self.record(shared)])
        doc["deliveryInputs"].reverse()
        self.put(INTEGRATION, encoded(doc))
        plan = SYNC.Plan(self.root)
        expected = self.document(SYNC.BASELINE_REPORT)["deliveryInputs"]
        self.assertEqual(len(plan.historical_delivery), len(expected))
        self.put(shared, b"# New current shared implementation\n")
        self.assertEqual(SYNC.Plan(self.root).writes, {})
        tampered = copy.deepcopy(doc)
        tampered["deliveryInputs"] = [row for row in tampered["deliveryInputs"] if row["path"] != REPORT]
        with self.assertRaisesRegex(ValueError, "baseline"):
            plan.put_json(INTEGRATION, tampered)
        self.assertEqual(plan.writes, {})
        with self.assertRaisesRegex(ValueError, "baseline cannot be rewritten"):
            plan.put(SYNC.BASELINE_REPORT, (self.root / SYNC.BASELINE_REPORT).read_bytes() + b" ")
        self.put(SYNC.BASELINE_REPORT, (self.root / SYNC.BASELINE_REPORT).read_bytes() + b" ")
        with self.assertRaisesRegex(ValueError, "Input changed after planning"):
            plan.assert_unchanged()

    def test_history_and_manifest_cannot_be_rewritten_or_silently_rehashed(self):
        plan = SYNC.Plan(self.root)
        for name in (REPORT, "tools/sync_070_provenance.py", SYNC.PREVIOUS_INPUTS_REPORT):
            with self.subTest(path=name), self.assertRaises(ValueError):
                plan.put(name, (self.root / name).read_bytes() + b"changed")
        self.put(SYNC.PREVIOUS_INPUTS_REPORT, self.manifest070 + b" ")
        with self.assertRaisesRegex(ValueError, "Historical delivery input changed|compiled manifest identity differs"):
            SYNC.Plan(self.root)
        with self.assertRaisesRegex(ValueError, "Input changed after planning"):
            plan.assert_unchanged()

    def test_only_current_root_evidence_is_selected_atomically(self):
        name = "analysis/release-0.8.0-fixture-evidence.json"
        before = dict(SYNC.BASE.DELIVERY_INPUTS)
        for invalid in (REPORT, SYNC.ENGINE_INPUTS_REPORT, "analysis/release-0.8.0-team.json",
                        "analysis/private.json", "analysis/release-0.8.0-nested/result.json"):
            with self.subTest(path=invalid), self.assertRaises(ValueError):
                SYNC.include_evidence([name, invalid])
            self.assertEqual(SYNC.BASE.DELIVERY_INPUTS, before)
        self.put(name, b'{"success":false}\n')
        self.put("analysis/release-0.8.0-release-notes.md", b"# Current fixture notes\n")
        SYNC.include_evidence([name])
        rows = {row["path"] for row in SYNC.BASE.delivery_records(SYNC.Plan(self.root))}
        self.assertIn(name, rows)
        self.assertIn("analysis/release-0.8.0-release-notes.md", rows)
        self.assertFalse(self.document(name)["success"])

    def test_actual_delivery_guard_preserves_captured_inputs_and_is_idempotent(self):
        self.seal_fixture()
        plan, report = SYNC.delivery_plan(self.root, "0.8.0", "080-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560)
        self.assertTrue(set(plan.writes) <= {INTEGRATION})
        self.assertEqual(report["compiled_input_manifest"], SYNC.ENGINE_INPUTS_REPORT)
        SYNC.apply(plan)
        repeat, _ = SYNC.delivery_plan(self.root, "0.8.0", "080-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560)
        self.assertEqual(repeat.writes, {})
        self.assertEqual((self.root / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes(), self.manifest070)

    def test_actual_delivery_rejects_postbuild_source_changes_and_old_manifest(self):
        self.seal_fixture()
        version_path = self.root / "source/VERSION"
        version_path.write_bytes(b"0.8.1\n")
        with self.assertRaisesRegex(ValueError, "rebuild required"):
            SYNC.delivery_plan(self.root, "0.8.0", None, self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560)
        version_path.write_bytes(b"0.8.0\n")
        with self.assertRaises(ValueError):
            SYNC.delivery_plan(self.root, "0.8.0", None, self.root / SYNC.PREVIOUS_INPUTS_REPORT, new_reference=self.reference560)
        with self.assertRaisesRegex(ValueError, "cannot be rewritten"):
            SYNC.Plan(self.root).put(SYNC.ENGINE_INPUTS_REPORT, b"{}\n")

    def test_versions_and_v5_fallback_are_checked_without_writing_metadata(self):
        plan = SYNC.Plan(self.root)
        SYNC.check_versions(plan, "0.8.0")
        with self.assertRaisesRegex(ValueError, "only seals"):
            SYNC.check_versions(plan, "0.7.0")
        self.put("source/packages/cli/script/v5-web-assets.ts", b'if (manifest.version !== (process.env.OPENCODE_VERSION ?? "0.7.0")) throw Error();\n')
        with self.assertRaisesRegex(ValueError, "standalone V5"):
            SYNC.check_versions(SYNC.Plan(self.root), "0.8.0")
        self.assertEqual(plan.writes, {})

    def proof(self, name, version):
        source = (self.root / "source" / name).read_bytes()
        path = f"analysis/release-{version}-authorship-fixture.json"
        raw = encoded({"schema_version": 1, "records": [{"path": name, "sha256": SYNC.sha(source),
            **SYNC.INDEPENDENT_METADATA, "sourceRepresentation": "independently_authored_source",
            "recoveredCodeCopied": False, "basis": "Inert fixture authored against a contract without recovered code."}]})
        self.put(path, raw)
        return {"path": path, "sha256": SYNC.sha(raw), "bytes": len(raw)}

    def test_exact_070_authorship_is_not_reissued_as_080_and_edits_need_new_proof(self):
        doc = self.document(INTEGRATION)
        oldproof = self.proof(OWN, "0.7.0")
        doc["manualAdaptations"][0]["authorshipEvidence"] = oldproof
        self.put(INTEGRATION, encoded(doc))
        catalog = SYNC.reference_560_catalog(self.reference560)
        planned = copy.deepcopy(doc)
        SYNC.protect_560_origins(SYNC.Plan(self.root), planned, catalog, [])
        self.assertEqual(planned["manualAdaptations"][0]["authorshipEvidence"], oldproof)
        self.put("source/" + OWN, b"export const fixture = 'edited own contract';\n")
        with self.assertRaisesRegex(ValueError, "requires exact 0.8.0"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), copy.deepcopy(doc), catalog, [])
        proof = self.proof(OWN, "0.8.0")
        planned = copy.deepcopy(doc)
        SYNC.protect_560_origins(SYNC.Plan(self.root), planned, catalog, [{"path": OWN, "authorshipEvidence": proof}])
        self.assertEqual(planned["manualAdaptations"][0]["authorshipEvidence"]["path"], proof["path"])

    def test_edited_canonical_mit_without_proof_and_legacy_web_rehash_are_refused(self):
        self.put("source/" + OWN, b"// New bytes do not inherit authorship just by path\n")
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), self.document(INTEGRATION), SYNC.reference_560_catalog(self.reference560), [])
        web = self.document(WEB)
        raw = (self.root / "source" / ASSET).read_bytes()
        self.put("source/" + ASSET, b"X" * len(raw))
        web["files"][0]["sha256"] = SYNC.sha(b"X" * len(raw))
        self.put(WEB, encoded(web))
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_web_origins(SYNC.Plan(self.root), web, SYNC.reference_560_catalog(self.reference560), [])

    def test_new_independent_registration_needs_current_exact_proof_and_exports_its_identity(self):
        name = "packages/core/src/new-080-fixture.ts"
        data = b"// New independent fixture, never executed\n"
        self.put("source/" + name, data)
        doc = self.document(INTEGRATION)
        doc["manualAdaptations"].append({"path": name, "bytes": len(data), "sha256": SYNC.sha(data),
                                        "reason": "New independent fixture", **SYNC.INDEPENDENT_METADATA})
        registration = {"path": name, "reason": "New independent fixture", **SYNC.INDEPENDENT_METADATA}
        catalog = SYNC.reference_560_catalog(self.reference560)
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), copy.deepcopy(doc), catalog, [registration])
        proof = self.proof(name, "0.8.0")
        registration["authorshipEvidence"] = proof
        planned = copy.deepcopy(doc)
        selected = SYNC.protect_560_origins(SYNC.Plan(self.root), planned, catalog, [registration])
        row = planned["manualAdaptations"][-1]
        self.assertEqual(selected, {proof["path"]})
        self.assertEqual(row["license"], "MIT")
        self.assertEqual(row["authorshipEvidence"]["sha256"], proof["sha256"])
        self.put("source/" + name, b"X" * len(data))
        with self.assertRaisesRegex(ValueError, "evidence conflicts"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), copy.deepcopy(doc), catalog, [registration])

    def test_authorship_refuses_team_manifest_duplicates_and_wrong_report_hash(self):
        proof = self.proof(OWN, "0.8.0")
        source = (self.root / "source" / OWN).read_bytes()
        for name in (SYNC.ENGINE_INPUTS_REPORT, "analysis/release-0.8.0-team.json"):
            self.put(name, (self.root / proof["path"]).read_bytes())
            with self.subTest(path=name), self.assertRaisesRegex(ValueError, "public versioned root"):
                SYNC.authorship_evidence(SYNC.Plan(self.root), OWN, source, {**proof, "path": name})
        with self.assertRaisesRegex(ValueError, "hash differs"):
            SYNC.authorship_evidence(SYNC.Plan(self.root), OWN, source, {**proof, "sha256": "a" * 64})
        doc = self.document(proof["path"])
        doc["records"].append(dict(doc["records"][0]))
        raw = encoded(doc)
        self.put(proof["path"], raw)
        with self.assertRaisesRegex(ValueError, "one exact source record"):
            SYNC.authorship_evidence(SYNC.Plan(self.root), OWN, source, {**proof, "sha256": SYNC.sha(raw)})

    def test_reference_copy_and_derivation_keep_noassertion_precedence(self):
        catalog = SYNC.reference_560_catalog(self.reference560)
        data = (self.reference560 / "raw/generated-js/reference-fixture.js").read_bytes()
        self.put("source/" + OWN, data)
        for reason in ("Renamed copied fixture", "5.6.0 adaptation: derived fixture"):
            planned = self.document(INTEGRATION)
            planned["manualAdaptations"][0]["reason"] = reason
            with self.subTest(reason=reason), self.assertRaisesRegex(ValueError, "Cannot reclassify"):
                SYNC.protect_560_origins(SYNC.Plan(self.root), planned, catalog, [{"path": OWN, **SYNC.INDEPENDENT_METADATA}])
            SYNC.protect_560_origins(SYNC.Plan(self.root), planned, catalog, [])
            self.assertEqual(planned["manualAdaptations"][0]["license"], "NOASSERTION")
            self.assertEqual(planned["manualAdaptations"][0]["additionalReferenceVersion"], "5.6.0")

    def test_070_private_import_and_reference_seal_remain_independent(self):
        old = load("unmodified_070_contract_for_080", "sync_070_provenance.py")
        self.assertEqual(old.VERSION, "0.7.0")
        self.assertEqual(SYNC.VERSION, "0.8.0")
        self.assertTrue(SYNC.historical_delivery_path(REPORT))
        self.assertTrue(SYNC.historical_delivery_path("tools/test_070_provenance.py"))
        self.assertFalse(SYNC.historical_delivery_path("tools/test_080_provenance.py"))
        seal = self.reference560 / "delivery-manifest.json"
        seal.write_bytes(seal.read_bytes() + b" ")
        with self.assertRaisesRegex(ValueError, "reference seal differs"):
            SYNC.reference_560_catalog(self.reference560)


if __name__ == "__main__":
    unittest.main()
