#!/usr/bin/env python3
"""Offline 0.10.2 contracts; all migration writes target a disposable synthetic tree."""
from __future__ import annotations

import copy
import importlib.util
import io
import json
import os
from pathlib import Path
import sys
import unittest
from unittest import mock

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(name + "_for_0102", ROOT / "tools" / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SYNC = load("sync_0102_provenance")
with mock.patch.dict(sys.modules, {"sync_0102_provenance": SYNC}):
    GENERATOR = load("register_0102_inputs")
OLD = load("test_0101_provenance")
encode, identity, record = OLD.encode, OLD.identity, OLD.record
INTEGRATION, WEB = SYNC.INTEGRATION, SYNC.WEB
REVISION = "0102-fixture-1"
PROOF = "analysis/release-0.10.2-independent-authorship.json"
REGISTRATIONS = SYNC.ADAPTATIONS_REPORT
ASSET = SYNC.WEB_PREFIX + "_assets/fixture-0102.js"


class BaselineContracts(unittest.TestCase):
    def test_pinned_publication_without_current_product_inputs(self):
        raw = (ROOT / SYNC.BASELINE_REPORT).read_bytes()
        self.assertEqual(SYNC.sha(raw), SYNC.BASELINE_SHA256)
        baseline = json.loads(raw)
        self.assertEqual(baseline["published_documentation_commit"], "96abdcab5e79c5fc8389c0828ca84a2e98f42bff")
        self.assertEqual(baseline["published_tag_commit"], "6f906af3f7795030a2e3f9f6eb8f4d1a1a40f08f")
        self.assertEqual(baseline["published_docs_commit"], "0ccf82ce89d062130e8a9095a90de15341f3d9a9")
        self.assertEqual(baseline["historical_delivery_inputs"], 411)
        self.assertEqual((baseline["previous_manual_adaptations_mit_count"], baseline["previous_web_mit_count"]), (43, 17))
        for name, key in ((SYNC.PUBLICATION_REPORT, "publication_receipt"), (SYNC.FINAL_DOCS_REPORT, "pre_publication_freeze"),
                          (SYNC.PUBLISHED_DOCS_REPORT, "published_docs_receipt"), (SYNC.AGENT_GUIDE_REPORT, "agent_guide_receipt")):
            self.assertEqual(SYNC.CHECK.snapshot(name, (ROOT / name).read_bytes()), baseline[key])
        manifest = (ROOT / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes()
        self.assertEqual(SYNC.sha(manifest), SYNC.PREVIOUS_INPUTS_SHA256)
        sources, assets = SYNC.BASE.VERIFIER.compiled_records(json.loads(manifest), "0.10.1")
        self.assertEqual((len(sources), len(assets)), (1830, 2986))

    def test_private_chain_does_not_relabel_prior_modules(self):
        self.assertEqual(OLD.SYNC.VERSION, "0.10.1")
        self.assertEqual(SYNC.PRIOR.VERSION, "0.10.1")
        self.assertEqual(SYNC.PRIOR.PRIOR.VERSION, "0.10.0")
        for name in (*OLD.TOOLS, *OLD.LATE_TOOLS, OLD.PROOF, OLD.REGISTRATIONS, "analysis/agent-guide-0.10.1.json",
                     "tools/check_0100_ui.py", "tools/check_090_questions.py", "tools/check_0091_legacy.ts"):
            self.assertTrue(SYNC.historical_delivery_path(name), name)
        for name in (*SYNC.CURRENT_TOOLS, SYNC.BASELINE_REPORT, REGISTRATIONS, "tools/check_0103_future.py", "README.md"):
            self.assertFalse(SYNC.historical_delivery_path(name), name)

    def test_explicit_current_evidence_is_bounded_and_atomic(self):
        selected = SYNC.BASE.DELIVERY_INPUTS
        before = dict(selected)
        valid = [REGISTRATIONS, "analysis/release-0.10.2-native.json", "analysis/version-0.10.2-validation.md",
                 "tools/test_0102_web.cjs", *SYNC.CURRENT_TOOLS, *SYNC.DELIVERY_ONLY_TOOLS]
        for name in (SYNC.TEAM_REPORT, SYNC.ENGINE_INPUTS_REPORT, OLD.PROOF, "tools/check_0101_ui.py", "README.md",
                     "tools/check_0102_sub/report.py", "analysis/release-0.10.2-sub/report.json", "tools/run_0102_EVIDENCE.py"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                SYNC.include_evidence([*valid, name])
            self.assertEqual(selected, before)
        with mock.patch.dict(selected):
            SYNC.include_evidence(valid)
            self.assertTrue(set(valid) <= selected.keys())

    def test_cli_requires_correct_phase_and_freeze(self):
        cases = [(["--apply"], "--frozen"), (["--delivery-only"], "compiled inputs"),
                 (["--compiled-inputs", SYNC.ENGINE_INPUTS_REPORT], "--delivery-only")]
        for args, text in cases:
            with self.subTest(args=args), mock.patch.object(sys, "argv", ["sync_0102_provenance.py", *args]), \
                    self.assertRaisesRegex(ValueError, text):
                SYNC.main()


class Migration0102Contracts(unittest.TestCase):
    put = OLD.Migration0101Contracts.put
    document = OLD.Migration0101Contracts.document
    replace = OLD.Migration0101Contracts.replace
    versions = OLD.Migration0101Contracts.versions

    @classmethod
    def setUpClass(cls):
        previous = OLD.Migration0101Contracts
        cls.addClassCleanup(previous.doClassCleanups)
        previous.setUpClass()
        cls.root, cls.reference, cls.reference560 = previous.root, previous.reference, previous.reference560
        fixture = cls()
        put, read = fixture.put, fixture.document
        cls.enterClassContext(mock.patch.object(SYNC.PREVIOUS, "REFERENCE_560_SEAL_SHA256",
                                               SYNC.sha((cls.reference560 / "delivery-manifest.json").read_bytes())))
        helpers = {name: SYNC.sha((cls.root / name).read_bytes()) for name in SYNC.FROZEN_HELPERS}
        cls.enterClassContext(mock.patch.dict(SYNC.FROZEN_HELPERS, helpers, clear=True))
        for name in SYNC.CURRENT_TOOLS.keys() | SYNC.DELIVERY_ONLY_TOOLS:
            put(name, ("# Inert tool: " + name + "\n").encode())
        # This fixture was already sealed by the real 0101 collectors. Only the
        # synthetic publication records below turn it into the next baseline.
        manifest = encode({**json.loads(OLD.OLD.Migration0100Contracts.manifest("0.10.1")),
                           "engine": {"sha256": SYNC.sha(b"published synthetic 0101 engine"), "bytes": 31}})
        put(SYNC.PREVIOUS_INPUTS_REPORT, manifest)
        common = {"schema_version": 1, "version": "0.10.1"}
        release = {"tag": "v0.10.1", "commit": SYNC.BASELINE_TAG_COMMIT}
        receipt = encode({**common, **release, "success": True, "draft": False, "prerelease": False,
                          "downloaded_manifests_byte_equal": True, "is_latest": True, "assets_count": 28, "assets_matched": 28})
        put(SYNC.PUBLICATION_REPORT, receipt)
        tag_docs = {name: (name + " 0101 tag").encode() for name in (*SYNC.BRANCH_DOCUMENTS, *SYNC.CHECK.SHARED_DOCUMENTS)}
        frozen = encode({**common, "phase": "pre-publication-freeze",
                         "subjects": [identity(name, raw) for name, raw in tag_docs.items()]})
        put(SYNC.FINAL_DOCS_REPORT, frozen)
        published = encode({**common, "phase": "post-publication-branch-docs",
                            "publication": {**release, "assets_verified": 28, "receipt": SYNC.PUBLICATION_REPORT,
                                            "receipt_sha256": SYNC.sha(receipt)},
                            "pre_publication_freeze": identity(SYNC.FINAL_DOCS_REPORT, frozen),
                            "subjects": [identity(name, put(name, (name + " 0101 branch").encode()).read_bytes())
                                         for name in (*SYNC.BRANCH_DOCUMENTS, *SYNC.CHECK.SHARED_DOCUMENTS)]})
        put(SYNC.PUBLISHED_DOCS_REPORT, published)
        guide = encode({**common, "baseline_commit": SYNC.PUBLISHED_DOCS_COMMIT,
                        "unchanged_tag_commit": SYNC.BASELINE_TAG_COMMIT, "unchanged_release_tag": "v0.10.1",
                        "subjects": [identity(name, put(name, (name + " 0101 guide").encode()).read_bytes())
                                     for name in ("AGENTS.md", "docs/continuacao.md", "analysis/AGENTS-0.10.1-anterior.md")]})
        put(SYNC.AGENT_GUIDE_REPORT, guide)
        integration = read(INTEGRATION)
        integration["deliveryInputs"].sort(key=lambda row: row["path"])
        cls.before = encode(integration)
        put(INTEGRATION, cls.before)
        cls.pinned = SYNC.Plan.historical_rows(integration["deliveryInputs"])
        head, docs, tag = SYNC.BASELINE_DOCUMENTATION_COMMIT, SYNC.PUBLISHED_DOCS_COMMIT, SYNC.BASELINE_TAG_COMMIT
        cls.blobs = {}
        for commit in (head, docs, tag):
            for name in (INTEGRATION, WEB, SYNC.PREVIOUS_INPUTS_REPORT, SYNC.FINAL_DOCS_REPORT,
                         *SYNC.BRANCH_DOCUMENTS, *SYNC.CHECK.SHARED_DOCUMENTS):
                cls.blobs[commit, name] = tag_docs[name] if commit == tag and name in tag_docs else (cls.root / name).read_bytes()
        for commit in (head, docs):
            cls.blobs[commit, SYNC.PUBLISHED_DOCS_REPORT] = published
            cls.blobs[commit, SYNC.PUBLICATION_REPORT] = receipt
        cls.blobs[head, SYNC.AGENT_GUIDE_REPORT] = guide
        baseline = encode(SYNC.project(cls.blobs))
        put(SYNC.BASELINE_REPORT, baseline)
        for module in (SYNC, SYNC.SEAL):
            cls.enterClassContext(mock.patch.multiple(module, BASELINE_SHA256=SYNC.sha(baseline),
                                  PUBLISHED_DOCS_SHA256=SYNC.sha(published), PREVIOUS_INPUTS_SHA256=SYNC.sha(manifest)))
        fixture.versions("0.10.2")
        for name in (*SYNC.NATIVE_DESKTOP_INPUTS, *SYNC.NATIVE_DESKTOP_TEST_INPUTS,
                     *SYNC.NATIVE_INSTALLER_INPUTS, *SYNC.NATIVE_INSTALLER_TEST_INPUTS):
            if not (cls.root / name).exists():
                put(name, ("// Synthetic installer input: " + name + "\n").encode())
        cls.changed = (OLD.OLD.ONBOARDING, ASSET, "packages/core/test/new-0102.test.ts")
        cls.proof = encode({"schema_version": 1, "version": "0.10.2", "records": [
            record(name, put("source/" + name, ("new 0102 " + name).encode()).read_bytes()) for name in cls.changed]})
        put(PROOF, cls.proof)
        cls.registrations = [{**identity(name, (cls.root / "source" / name).read_bytes()), "reason": "Independent edit: " + name,
                              **SYNC.INDEPENDENT_METADATA, "authorshipEvidence": {"path": PROOF, "sha256": SYNC.sha(cls.proof)}}
                             for name in cls.changed]
        put(REGISTRATIONS, encode(cls.registrations))
        cls.enterClassContext(mock.patch.dict(SYNC.BASE.DELIVERY_INPUTS))
        SYNC.include_evidence([REGISTRATIONS])
        cls.plan, cls.report = cls.build(cls.registrations)
        cls.before_apply = (cls.root / INTEGRATION).read_bytes()
        cls.backup = SYNC.apply(cls.plan)

    @classmethod
    def build(cls, registrations=(), revision=REVISION):
        return SYNC.build_plan(cls.root, cls.reference, "0.10.2", revision, list(registrations), new_reference=cls.reference560)

    def capture(self, *, engine=None):
        target = self.root / SYNC.ENGINE_INPUTS_REPORT
        self.assertFalse(target.exists())
        self.addCleanup(target.unlink, missing_ok=True)
        manifest = json.loads(OLD.OLD.Migration0100Contracts.manifest("0.10.2"))
        manifest["engine"] = engine or {"sha256": SYNC.sha(b"new 0102 synthetic engine"), "bytes": 25}
        target.write_bytes(encode(manifest))
        return target

    def delivery(self, manifest=SYNC.ENGINE_INPUTS_REPORT, revision=REVISION):
        return SYNC.delivery_plan(self.root, "0.10.2", revision, self.root / manifest, new_reference=self.reference560)

    def test_new_snapshot_preimages_and_repeat(self):
        self.assertEqual(self.before_apply, self.before)
        self.assertEqual(set(self.plan.writes), SYNC.WRITABLE)
        self.assertTrue(self.backup.startswith("analysis/provenance-0.10.2-preimage-"))
        for name in self.plan.writes:
            self.assertEqual((self.root / self.backup / name).read_bytes(), self.plan.observed[name])
        actual, before = self.document(INTEGRATION), json.loads(self.before)
        self.assertEqual(actual["previousProductRelease"]["integrationSha256"], SYNC.sha(self.before))
        self.assertEqual(actual["historicalProductReleases"], [*before["historicalProductReleases"], before["previousProductRelease"]])
        self.assertEqual(actual["sourceArchive"]["compiledInputManifest"], SYNC.ENGINE_INPUTS_REPORT)
        self.assertEqual(SYNC.Plan.historical_rows(actual["deliveryInputs"]), self.pinned)
        self.assertEqual((self.report["module_origins"], self.report["text_resource_origins"]), (1517, 22))
        self.assertEqual(self.build()[0].writes, {})

    def test_historical_delivery_metadata_and_bytes_are_immutable(self):
        name = "tools/check_0101_build.py"
        doc = self.document(INTEGRATION)
        row = next(row for row in doc["deliveryInputs"] if row["path"] == name)
        row["reason"] = "Edited historical metadata"
        self.replace(INTEGRATION, encode(doc))
        with self.assertRaisesRegex(ValueError, "Historical delivery"):
            self.build()

    def test_exact_baseline_and_version_required(self):
        self.replace(SYNC.BASELINE_REPORT, (self.root / SYNC.BASELINE_REPORT).read_bytes() + b"\n")
        with self.assertRaisesRegex(ValueError, "baseline identity"):
            self.build()

    def test_old_revision_and_old_engine_rejected(self):
        with self.assertRaisesRegex(ValueError, "revision"):
            self.build(revision=OLD.REVISION)
        self.capture(engine=self.document(SYNC.PREVIOUS_INPUTS_REPORT)["engine"])
        with self.assertRaisesRegex(ValueError, "Historical engine"):
            self.delivery()

    def test_mit_requires_exact_current_authorship_bytes(self):
        rows = {row["path"]: row for row in self.document(INTEGRATION)["manualAdaptations"]}
        assets = {SYNC.WEB_PREFIX + row["path"]: row for row in self.document(WEB)["files"]}
        for name in self.changed:
            self.assertEqual(rows[name]["authorshipEvidence"]["sha256"], SYNC.sha(self.proof))
        self.assertEqual(assets[ASSET]["authorshipEvidence"], rows[ASSET]["authorshipEvidence"])
        self.assertEqual(assets[OLD.ASSET]["authorshipEvidence"]["path"], OLD.PROOF)
        self.assertEqual(assets[SYNC.WEB_PREFIX + "index.js"]["license"], "NOASSERTION")
        name = self.changed[0]
        plan = SYNC.Plan(self.root)
        with self.assertRaisesRegex(ValueError, "requires exact 0.10.2"):
            SYNC.authorship_evidence(plan, name, plan.read("source/" + name), plan.baseline_mit_source[name]["authorshipEvidence"])
        self.replace("source/" + ASSET, b"edited after authorship")
        with self.assertRaises(ValueError):
            self.build(self.registrations)

    def test_duplicate_or_false_current_authorship_rejected(self):
        raw = (self.root / "source" / ASSET).read_bytes()
        row = record(ASSET, raw)
        cases = [[{**row, **change}] for change in ({"bytes": True}, {"sha256": "0" * 64}, {"license": "NOASSERTION"},
                  {"basis": ""}, {"recoveredCodeCopied": True}, {"sourceRepresentation": "generated"})]
        cases += [[], [row, row], [row, {**row, "path": ASSET.upper()}]]
        self.replace(PROOF, self.proof)
        for rows in cases:
            proof = encode({"schema_version": 1, "version": "0.10.2", "records": rows})
            self.put(PROOF, proof)
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                SYNC.authorship_evidence(SYNC.Plan(self.root), ASSET, raw, identity(PROOF, proof))

    def test_recovered_501_and_reference_560_remain_noassertion(self):
        claim = {"path": SYNC.WEB_PREFIX + "index.js", "reason": "False MIT claim", **SYNC.INDEPENDENT_METADATA}
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            self.build([claim])
        self.replace("source/" + ASSET, (self.reference560 / "raw/generated-js/reference-fixture.js").read_bytes())
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            self.build([{**claim, "path": ASSET}])

    def test_native_inputs_include_installer_and_prevent_late_drift(self):
        doc = self.document(INTEGRATION)
        for key, names in (("nativeDesktopInputs", SYNC.NATIVE_DESKTOP_INPUTS),
                           ("nativeDesktopTestInputs", SYNC.NATIVE_DESKTOP_TEST_INPUTS),
                           ("nativeInstallerInputs", SYNC.NATIVE_INSTALLER_INPUTS),
                           ("nativeInstallerTestInputs", SYNC.NATIVE_INSTALLER_TEST_INPUTS)):
            self.assertEqual({row["path"] for row in doc[key]}, set(names))
        self.capture()
        for name in ("native/desktop/src/taskbar.rs", "native/installer/Cargo.lock", "native/installer/src/package.rs"):
            with self.subTest(name=name):
                original = (self.root / name).read_bytes()
                self.put(name, original + b"\n")
                try:
                    with self.assertRaisesRegex(ValueError, "native rebuild required"):
                        self.delivery()
                finally:
                    self.put(name, original)

    def test_uncompiled_reviewed_source_and_native_qa_drift_block_delivery(self):
        self.capture()
        self.replace("source/" + self.changed[-1], b"changed uncompiled regression")
        with self.assertRaisesRegex(ValueError, "Registered source|authorship evidence conflicts"):
            self.delivery()

    def test_registration_receipt_cannot_change_in_delivery(self):
        self.capture()
        self.replace(REGISTRATIONS, encode([{**row, "reason": "late review change"} for row in self.registrations]))
        with self.assertRaisesRegex(ValueError, "registration receipt changed"):
            self.delivery()

    def test_delivery_only_updates_delivery_and_never_compiled_inventories(self):
        manifest = self.capture()
        before = manifest.read_bytes()
        with self.assertRaisesRegex(ValueError, "delivery-only"):
            self.build()
        with self.assertRaises(ValueError):
            self.delivery(SYNC.PREVIOUS_INPUTS_REPORT)
        with self.assertRaisesRegex(ValueError, "revision"):
            self.delivery(revision="other")
        extra = "analysis/release-0.10.2-native-build.json"
        self.replace(INTEGRATION, (self.root / INTEGRATION).read_bytes())
        self.addCleanup(self.put(extra, encode({"fixture": True})).unlink)
        with mock.patch.dict(SYNC.BASE.DELIVERY_INPUTS):
            SYNC.include_evidence([extra])
            plan, report = self.delivery()
            self.assertEqual(set(plan.writes), {INTEGRATION})
            self.assertEqual(report["compiled_input_manifest"], SYNC.ENGINE_INPUTS_REPORT)
            self.assertFalse(report["captured_inputs_modified"])
            SYNC.apply(plan)
        self.assertEqual(manifest.read_bytes(), before)
        self.assertEqual(self.delivery()[0].writes, {})

    def test_transaction_rejects_concurrent_native_change(self):
        plan, _ = self.build()
        name = "native/desktop/src/taskbar.rs"
        self.replace(name, (self.root / name).read_bytes() + b"\n")
        with self.assertRaisesRegex(ValueError, "changed after planning"):
            SYNC.apply(plan)

    def test_generator_does_not_grant_mit_by_reason_or_renamed_copy(self):
        self.assertEqual(GENERATOR.BASES, {})
        recovered = SYNC.WEB_PREFIX + "index.js"
        manual = {recovered: {"license": "NOASSERTION"}}
        self.assertEqual(GENERATOR.provenance(recovered, manual, {}, set()), "NOASSERTION")
        for text in ("packages/core/test/new.ts=Purpose", "source/packages/core/test/new.ts=Purpose"):
            self.assertEqual(GENERATOR.options([text]), {"packages/core/test/new.ts": "Purpose"})
        for text in ("packages/core/test/../new.ts=Purpose", "packages/core/new.ts=5.6.0 adaptation: false", "native/file.rs=Purpose"):
            with self.assertRaises(ValueError):
                GENERATOR.options([text])


if __name__ == "__main__":
    unittest.main()
