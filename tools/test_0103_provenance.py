#!/usr/bin/env python3
"""Offline 0.10.3 contracts; all migration writes target a disposable synthetic tree."""
from __future__ import annotations

import copy
import importlib.util
import io
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
import sys
import unittest
from unittest import mock

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(name + "_for_0103", ROOT / "tools" / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SYNC = load("sync_0103_provenance")
with mock.patch.dict(sys.modules, {"sync_0103_provenance": SYNC}):
    GENERATOR = load("register_0103_inputs")
OLD = load("test_0102_provenance")
encode, identity, record = OLD.encode, OLD.identity, OLD.record
INTEGRATION, WEB = SYNC.INTEGRATION, SYNC.WEB
REVISION = "0103-fixture-1"
PROOF = "analysis/release-0.10.3-independent-authorship.json"
REGISTRATIONS = SYNC.ADAPTATIONS_REPORT
ASSET = SYNC.WEB_PREFIX + "_assets/cathorizon-studio.js"


class BaselineContracts(unittest.TestCase):
    def test_published_baseline_is_read_only_and_cross_checked(self):
        result = subprocess.run([sys.executable, "-B", str(ROOT / "tools/sync_0103_provenance.py"),
                                 "--check-baseline"], capture_output=True, text=True, timeout=90)
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertTrue(report["git_cross_verified"])
        self.assertEqual(report["planned_writes"], [])
        self.assertEqual(report["version"], "0.10.3")
        self.assertEqual((report["previous_source_inputs"], report["previous_web_inputs"]), (1830, 2986))
        self.assertFalse(report["remote_checked"])

    def test_private_chain_keeps_history_and_old_tools_frozen(self):
        self.assertEqual(OLD.SYNC.VERSION, "0.10.2")
        self.assertEqual(SYNC.PRIOR.VERSION, "0.10.2")
        self.assertEqual(SYNC.PRIOR.PRIOR.VERSION, "0.10.1")
        for name in (*OLD.SYNC.CURRENT_TOOLS, OLD.PROOF, OLD.REGISTRATIONS,
                     "analysis/release-0.10.2-docs-published.json", "tools/check_0101_publication.py"):
            self.assertTrue(SYNC.historical_delivery_path(name), name)
        for name in (*SYNC.CURRENT_TOOLS, REGISTRATIONS, SYNC.BASELINE_REPORT, "README.md"):
            self.assertFalse(SYNC.historical_delivery_path(name), name)

    def test_explicit_current_evidence_is_bounded_and_atomic(self):
        selected = SYNC.BASE.DELIVERY_INPUTS
        before = dict(selected)
        valid = [REGISTRATIONS, "analysis/release-0.10.3-native.json", "analysis/version-0.10.3-validation.md",
                 "tools/test_0103_web.cjs", *SYNC.CURRENT_TOOLS, *SYNC.DELIVERY_ONLY_TOOLS]
        for name in (SYNC.TEAM_REPORT, SYNC.ENGINE_INPUTS_REPORT, OLD.PROOF, "tools/check_0102_native.py", "README.md",
                     "tools/check_0103_sub/report.py", "analysis/release-0.10.3-sub/report.json", "tools/run_0103_EVIDENCE.py"):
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
            with self.subTest(args=args), mock.patch.object(sys, "argv", ["sync_0103_provenance.py", *args]), \
                    self.assertRaisesRegex(ValueError, text):
                SYNC.main()

    def test_registration_scope_admits_assigned_inputs_and_refuses_an_unrelated_package(self):
        row = {"path": "packages/v5-web/assets/_assets/cathorizon-studio.js", "reason": "Bound palette effects"}
        self.assertEqual(SYNC.check_registration_scope([row])[0]["path"], row["path"])
        with self.assertRaisesRegex(ValueError, "input boundary"):
            SYNC.check_registration_scope([{"path": "packages/core/src/unrelated.ts", "reason": "Outside task"}])

    def test_compiled_input_outside_task_scope_must_keep_its_published_bytes(self):
        with tempfile.TemporaryDirectory(prefix="cathorizon-0103-scope-") as temporary:
            root = Path(temporary)
            integration = root / INTEGRATION
            integration.parent.mkdir(parents=True)
            integration.write_bytes(encode({"deliveryInputs": []}))
            name = "packages/v5-web/assets/index.js"
            source = root / "source" / name
            source.parent.mkdir(parents=True)
            source.write_bytes(b"published generated fixture\n")

            def plan():
                value = SYNC.SEAL._InheritedPlan(root)
                value.previous_sources = [identity(name, b"published generated fixture\n")]
                value.previous_web = []
                return value

            report = {}
            SYNC._check_task_delta(plan(), report)
            self.assertEqual(report["unchanged_outside_scope_compiled_inputs"], 1)
            source.write_bytes(b"changed outside the task\n")
            with self.assertRaisesRegex(ValueError, "input boundary"):
                SYNC._check_task_delta(plan(), {})


class Migration0103Contracts(unittest.TestCase):
    put = OLD.Migration0102Contracts.put
    document = OLD.Migration0102Contracts.document
    replace = OLD.Migration0102Contracts.replace
    versions = OLD.Migration0102Contracts.versions

    @classmethod
    def setUpClass(cls):
        previous = OLD.Migration0102Contracts
        cls.addClassCleanup(previous.doClassCleanups)
        previous.setUpClass()
        cls.root, cls.reference, cls.reference560 = previous.root, previous.reference, previous.reference560
        fixture = cls()
        put, read = fixture.put, fixture.document
        cls.enterClassContext(mock.patch.object(SYNC.PREVIOUS, "REFERENCE_560_SEAL_SHA256",
                                               SYNC.sha((cls.reference560 / "delivery-manifest.json").read_bytes())))
        for name in (*SYNC.FROZEN_HELPERS, *SYNC.CURRENT_TOOLS, *SYNC.DELIVERY_ONLY_TOOLS):
            if not (cls.root / name).exists():
                put(name, ("# Inert fixture tool: " + name + "\n").encode())
        helpers = {name: SYNC.sha((cls.root / name).read_bytes()) for name in SYNC.FROZEN_HELPERS}
        cls.enterClassContext(mock.patch.dict(SYNC.FROZEN_HELPERS, helpers, clear=True))
        cls.manifest_builder = OLD.OLD.OLD.Migration0100Contracts
        manifest = encode({**json.loads(cls.manifest_builder.manifest("0.10.2")),
                           "engine": {"sha256": SYNC.sha(b"published synthetic 0102 engine"), "bytes": 31}})
        put(SYNC.PREVIOUS_INPUTS_REPORT, manifest)
        common = {"schema_version": 1, "version": "0.10.2"}
        release = {"tag": "v0.10.2", "commit": SYNC.BASELINE_TAG_COMMIT, "release_id": 485731804}
        cls.tag_docs = {name: (name + " 0102 tag").encode() for name in (*SYNC.BRANCH_DOCUMENTS, *SYNC.CHECK.SHARED_DOCUMENTS, "docs/continuacao.md")}
        validation = identity(SYNC.BRANCH_DOCUMENTS[0], cls.tag_docs[SYNC.BRANCH_DOCUMENTS[0]])
        receipt = encode({**common, **release, "success": True, "draft": False, "prerelease": False,
                          "downloaded_manifests_byte_equal": True, "is_latest": True, "assets_count": 9,
                          "assets_matched": 9, "assets_downloaded": 9, "exact_attachment_list": True,
                          "assets": [{"name": "version-0.10.2-validation.md", **validation},
                                     *[{"name": "synthetic-" + str(i)} for i in range(8)]]})
        put(SYNC.PUBLICATION_REPORT, receipt)
        installation = encode({**common, "fixture": True})
        put(SYNC.INSTALLATION_REPORT, installation)
        # New schema: the docs receipt uses nested input identities and has no
        # docs-final receipt. The tag validation has its own published bytes.
        published = encode({**common, "phase": "post-publication-branch-docs",
                            "publication": {**release, "assets_verified": 9, "all_assets_downloaded": True,
                                            "downloaded_manifests_byte_equal": True,
                                            "receipt": identity(SYNC.PUBLICATION_REPORT, receipt)},
                            "installation": identity(SYNC.INSTALLATION_REPORT, installation),
                            "frozen": {"compiled_input_manifest": identity(SYNC.PREVIOUS_INPUTS_REPORT, manifest)},
                            "subjects": [identity(name, put(name, (name + " 0102 branch").encode()).read_bytes())
                                         for name in SYNC.DOCUMENT_SUBJECTS]})
        put(SYNC.BRANCH_DOCUMENTS[1], cls.tag_docs[SYNC.BRANCH_DOCUMENTS[1]])
        put(SYNC.PUBLISHED_DOCS_REPORT, published)
        integration = read(INTEGRATION)
        names = {r["path"] for r in integration["deliveryInputs"]}
        for name in (*SYNC.FROZEN_HELPERS, SYNC.PUBLICATION_REPORT, SYNC.INSTALLATION_REPORT, SYNC.PUBLISHED_DOCS_REPORT, *SYNC.BRANCH_DOCUMENTS):
            if name not in names:
                raw = (cls.root / name).read_bytes()
                integration["deliveryInputs"].append({**identity(name, raw), "localSha256": SYNC.sha(raw),
                                                     "localBytes": len(raw), "publicReportSanitized": False,
                                                     "reason": "Preserved 0102 fixture input"})
        integration["deliveryInputs"].sort(key=lambda row: row["path"])
        cls.before = encode(integration)
        put(INTEGRATION, cls.before)
        cls.pinned = SYNC.Plan.historical_rows(integration["deliveryInputs"])
        docs, tag = SYNC.BASELINE_DOCUMENTATION_COMMIT, SYNC.BASELINE_TAG_COMMIT
        cls.blobs = {}
        shared = (INTEGRATION, WEB, SYNC.PREVIOUS_INPUTS_REPORT, SYNC.PREVIOUS_AUTHORSHIP, SYNC.PREVIOUS_ADAPTATIONS,
                  *SYNC.BRANCH_DOCUMENTS, *SYNC.CHECK.SHARED_DOCUMENTS, "docs/continuacao.md")
        for commit in (docs, tag):
            for name in shared:
                cls.blobs[commit, name] = cls.tag_docs[name] if commit == tag and name in cls.tag_docs else (cls.root / name).read_bytes()
        for name in (SYNC.PUBLISHED_DOCS_REPORT, SYNC.PUBLICATION_REPORT, SYNC.INSTALLATION_REPORT):
            cls.blobs[docs, name] = (cls.root / name).read_bytes()
        for module in (SYNC, SYNC.SEAL):
            cls.enterClassContext(mock.patch.multiple(module, PUBLISHED_DOCS_SHA256=SYNC.sha(published),
                                                      PREVIOUS_INPUTS_SHA256=SYNC.sha(manifest)))
        baseline = encode(SYNC.project(cls.blobs))
        put(SYNC.BASELINE_REPORT, baseline)
        for module in (SYNC, SYNC.SEAL):
            cls.enterClassContext(mock.patch.object(module, "BASELINE_SHA256", SYNC.sha(baseline)))
        fixture.versions("0.10.3")
        for name in (*SYNC.NATIVE_DESKTOP_INPUTS, *SYNC.NATIVE_DESKTOP_TEST_INPUTS,
                     *SYNC.NATIVE_INSTALLER_INPUTS, *SYNC.NATIVE_INSTALLER_TEST_INPUTS):
            if not (cls.root / name).exists():
                put(name, ("// Synthetic native input: " + name + "\n").encode())
        cls.changed = (ASSET, SYNC.WEB_PREFIX + "_assets/cathorizon-studio.css")
        cls.proof = encode({"schema_version": 1, "version": "0.10.3", "records": [
            record(name, put("source/" + name, ("new 0103 " + name).encode()).read_bytes()) for name in cls.changed]})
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
        return SYNC.build_plan(cls.root, cls.reference, "0.10.3", revision, list(registrations), new_reference=cls.reference560)

    def capture(self, *, engine=None):
        target = self.root / SYNC.ENGINE_INPUTS_REPORT
        self.assertFalse(target.exists())
        self.addCleanup(target.unlink, missing_ok=True)
        manifest = json.loads(self.manifest_builder.manifest("0.10.3"))
        manifest["engine"] = engine or {"sha256": SYNC.sha(b"new 0103 synthetic engine"), "bytes": 25}
        target.write_bytes(encode(manifest))
        return target

    def delivery(self, manifest=SYNC.ENGINE_INPUTS_REPORT, revision=REVISION):
        return SYNC.delivery_plan(self.root, "0.10.3", revision, self.root / manifest, new_reference=self.reference560)

    def test_new_snapshot_preimages_and_repeat(self):
        self.assertEqual(self.before_apply, self.before)
        self.assertEqual(set(self.plan.writes), SYNC.WRITABLE)
        self.assertTrue(self.backup.startswith("analysis/provenance-0.10.3-preimage-"))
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
        name = "tools/sync_0102_provenance.py"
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
        with self.assertRaisesRegex(ValueError, "requires exact 0.10.3"):
            SYNC.authorship_evidence(plan, name, plan.read("source/" + name), plan.baseline_mit_source[OLD.ASSET]["authorshipEvidence"])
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
            proof = encode({"schema_version": 1, "version": "0.10.3", "records": rows})
            self.put(PROOF, proof)
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                SYNC.authorship_evidence(SYNC.Plan(self.root), ASSET, raw, identity(PROOF, proof))

    def test_recovered_501_and_reference_560_remain_noassertion(self):
        claim = {"path": SYNC.WEB_PREFIX + "index.js", "reason": "False MIT claim", **SYNC.INDEPENDENT_METADATA}
        with mock.patch.object(SYNC, "TASK_INPUTS", SYNC.TASK_INPUTS | {claim["path"]}):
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

    def test_reviewed_source_drift_blocks_delivery(self):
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
        extra = "analysis/release-0.10.3-native-build.json"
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

    def test_source_registration_cannot_broaden_task_boundary(self):
        name = "packages/core/test/outside-0103.ts"
        self.addCleanup(self.put("source/" + name, b"unrelated change\n").unlink)
        with self.assertRaisesRegex(ValueError, "input boundary"):
            self.build([{**identity(name, b"unrelated change\n"), "reason": "Outside task"}])

    def test_generator_blocks_explicit_reason_outside_task_boundary(self):
        with mock.patch.object(GENERATOR, "baseline", return_value=({}, {}, {}, set(), set())):
            with self.assertRaisesRegex(ValueError, "input boundary"):
                GENERATOR.review({"packages/core/test/outside-0103.ts": "Not authorized"}, {})

    def test_published_branch_and_tag_documents_keep_separate_identities(self):
        projection = SYNC.project(self.blobs)
        self.assertNotEqual(projection["published_validation"]["sha256"],
                            next(row["sha256"] for row in json.loads(self.blobs[SYNC.BASELINE_DOCUMENTATION_COMMIT, SYNC.PUBLISHED_DOCS_REPORT])["subjects"]
                                 if row["path"] == SYNC.BRANCH_DOCUMENTS[0]))
        changed = dict(self.blobs)
        changed[SYNC.BASELINE_TAG_COMMIT, SYNC.BRANCH_DOCUMENTS[0]] = b"tampered tag validation"
        with self.assertRaisesRegex(ValueError, "identity differs"):
            SYNC.project(changed)


class RegistrationContracts(unittest.TestCase):
    def setUp(self):
        temporary = self.enterContext(tempfile.TemporaryDirectory(prefix="cathorizon-0103-register-"))
        self.root = Path(temporary)
        snapshot = self.root / "github"
        snapshot.mkdir()
        self.studio = SYNC.WEB_PREFIX + "_assets/cathorizon-studio.js"
        self.logo = SYNC.WEB_PREFIX + "_assets/logo-_3Tz97HL.js"
        files = {
            SYNC.INTEGRATION: encode({"version": "0.10.2", "sourceModules": [], "manualAdaptations": []}),
            SYNC.WEB: encode({"version": "0.10.2", "files": [
                {"path": "_assets/cathorizon-studio.js", "license": "NOASSERTION"},
                {"path": "_assets/logo-_3Tz97HL.js", "license": "NOASSERTION"}]}),
            SYNC.CURRENT: encode({"files": []}),
            SYNC.RESOURCES: encode({"resources": []}),
            "source/" + self.studio: b"// published studio fixture\n",
            "source/" + self.logo: b"function composer() { return 'same'; }\r\n",
        }
        for name, raw in files.items():
            path = snapshot / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(raw)
        manifest = {"schema_version": 1, "name": "CatHorizon", "algorithm": "sha256",
                    "files": [{"path": name, "sha256": SYNC.sha(raw), "size": len(raw)} for name, raw in files.items()]}
        (snapshot / "source-manifest.json").write_bytes(encode(manifest))

        def git(*args):
            return subprocess.run(["git", "-C", str(snapshot), "-c", "core.autocrlf=false",
                                   "-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", *args],
                                  capture_output=True, check=True, timeout=30).stdout

        git("init", "-q")
        git("add", "--all")
        git("commit", "-qm", "Synthetic published baseline")
        self.commit = git("rev-parse", "HEAD").decode().strip()
        shutil.copytree(snapshot / "source", self.root / "source")
        (self.root / "source/VERSION").write_bytes(b"0.10.3\n")
        (self.root / "analysis").mkdir()
        (self.root / "source" / self.studio).write_bytes(b"// edited studio fixture\n")
        self.enterContext(mock.patch.multiple(GENERATOR, ROOT=self.root, COMMIT=self.commit))

    def test_real_git_review_preserves_noassertion_and_publishes_exclusively(self):
        report, outputs = GENERATOR.review({}, {})
        self.assertEqual(report["blocked"], [])
        self.assertEqual((report["registrations"], report["mit_records"]), (1, 0))
        proof = json.loads(outputs[PROOF])
        self.assertEqual(proof["records"], [])
        registration = json.loads(outputs[REGISTRATIONS])[0]
        self.assertEqual(registration["path"], self.studio)
        self.assertNotIn("license", registration)
        GENERATOR.publish(outputs)
        before = {name: (self.root / name).read_bytes() for name in outputs}
        with self.assertRaises(FileExistsError):
            GENERATOR.publish({name: raw + b"\n" for name, raw in outputs.items()})
        self.assertEqual({name: (self.root / name).read_bytes() for name in outputs}, before)
        self.assertEqual((self.root / "github/source" / self.studio).read_bytes(), b"// published studio fixture\n")

    def test_reason_and_claim_cannot_relicense_existing_recovered_studio(self):
        report, _ = GENERATOR.review({}, {self.studio: "False independent claim"})
        self.assertEqual(report["blocked"], [self.studio, "Expected at least one reviewed 0.10.3 source change"])
        self.assertEqual(report["mit_records"], 0)
        self.assertIn("Cannot grant MIT", report["files"][0]["issue"])

    def test_renamed_copy_of_newly_edited_noassertion_input_is_rejected(self):
        name = SYNC.WEB_PREFIX + "_assets/cathorizon-studio.css"
        (self.root / "source" / name).write_bytes((self.root / "source" / self.studio).read_bytes())
        report, _ = GENERATOR.review({}, {name: "False independently authored stylesheet"})
        self.assertEqual(report["blocked"], [name])
        self.assertEqual(report["mit_records"], 0)
        self.assertIn("Exact copy", next(row for row in report["files"] if row["path"] == name)["issue"])

    def test_composer_line_ending_normalization_is_admitted(self):
        (self.root / "source" / self.logo).write_bytes(b"function composer() { return 'same'; }\n")
        report, _ = GENERATOR.review({}, {})
        self.assertEqual(report["blocked"], [])
        self.assertEqual(report["registrations"], 2)

    def test_composer_normalization_exception_refuses_semantic_edits(self):
        (self.root / "source" / self.logo).write_bytes(b"function composer() { return 'different'; }\n")
        report, _ = GENERATOR.review({}, {})
        self.assertEqual(report["blocked"], [self.logo])
        self.assertIn("line-ending normalization only", next(row for row in report["files"] if row["path"] == self.logo)["issue"])


if __name__ == "__main__":
    unittest.main()
