#!/usr/bin/env python3
"""Offline migration contracts. All inventory writes use a disposable synthetic tree."""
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
import zipfile

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(name + "_for_0101", ROOT / "tools" / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SYNC = load("sync_0101_provenance")
with mock.patch.dict(sys.modules, {"sync_0101_provenance": SYNC}):
    GENERATOR = load("register_0101_inputs")
OLD = load("test_0100_provenance")
encode, identity, record = OLD.encode, OLD.identity, OLD.record
INTEGRATION, WEB = SYNC.INTEGRATION, SYNC.WEB
REVISION = "0101-fixture-1"
PROOF = "analysis/release-0.10.1-independent-authorship.json"
REGISTRATIONS = "analysis/release-0.10.1-adaptations.json"
ASSET = OLD.PREFIX + "_assets/fixture-0101.js"
TASKBAR = "native/desktop/src/taskbar.rs"
HOST_SOURCES = (
    "native/desktop/src/bridge.js", "native/desktop/src/desktop.rs", "native/desktop/src/instance.rs",
    "native/desktop/src/lib.rs", "native/desktop/src/main.rs", TASKBAR,
)
NATIVE_TESTS = (
    "native/desktop/tests/bridge.cjs", "native/desktop/tests/contracts.rs", "native/desktop/tests/window_controls.py",
)
NATIVE_INPUTS = ("native/desktop/Cargo.lock", "native/desktop/Cargo.toml", *HOST_SOURCES)
REGISTER = "tools/register_0101_inputs.py"
EFFORT_TEST = "tools/test_0101_effort.cjs"
LATE_TOOLS = {"tools/run_0101_evidence.py", "tools/check_0101_cleanup.py"}
TUI_TEST = "packages/tui/test/logo.test.ts"
TUI_SOURCES = ("packages/tui/src/logo.ts", "packages/tui/src/component/logo.tsx",
               "packages/tui/src/mini/footer.ts", "packages/tui/src/mini/footer.view.tsx",
               "packages/tui/src/util/presentation.ts", "packages/tui/src/mini/splash.ts")
TUI_TESTS = (TUI_TEST, "packages/tui/test/util/presentation.test.ts",
             "packages/tui/test/mini/splash.test.ts", "packages/tui/test/mini/footer.test.ts")
TOOLS = {"tools/sync_0101_provenance.py", "tools/test_0101_provenance.py", "tools/check_0101_baseline.py",
         "tools/check_0101_build.py", "tools/check_0101_hosted.py", "tools/check_0101_tabs.py",
         "tools/check_0101_enhancer.py", "tools/check_0101_publication.py", "tools/check_0101_updater.ts",
         "tools/run_0101_ci.py", "tools/run_0101_delivery.py", "tools/run_0101_hosted.ps1",
         "tools/desktop-0101.yml.template", REGISTER, EFFORT_TEST,
         "tools/check_0101_ui.py", "tools/check_0101_native.py", "tools/check_0101_runtime.py"}


class BaselineContracts(unittest.TestCase):
    def test_release_pins_without_live_inventory_or_git(self):
        raw = (ROOT / SYNC.BASELINE_REPORT).read_bytes()
        self.assertEqual(SYNC.sha(raw), SYNC.BASELINE_SHA256)
        b = json.loads(raw)
        self.assertEqual(b["historical_delivery_inputs"], 369)
        self.assertEqual(b["published_tag_commit"], "65ac91141a94386aac0f016d7d8388ed890bdb9b")
        self.assertEqual(b["published_documentation_commit"], "912fde58df3c5b7edea42d72311c7dd75fe7d21e")
        for name, key in ((SYNC.PUBLICATION_REPORT, "publication_receipt"), (SYNC.FINAL_DOCS_REPORT, "pre_publication_freeze"),
                          (SYNC.PUBLISHED_DOCS_REPORT, "published_docs_receipt")):
            self.assertEqual(OLD.snapshot(name, (ROOT / name).read_bytes()), b[key])
        manifest = (ROOT / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes()
        self.assertEqual(SYNC.sha(manifest), SYNC.PREVIOUS_INPUTS_SHA256)
        sources, assets = SYNC.BASE.VERIFIER.compiled_records(json.loads(manifest), "0.10.0")
        self.assertEqual((len(sources), len(assets)), (1830, 2986))

    def test_private_imports_and_historical_prefixes(self):
        self.assertEqual(OLD.SYNC.VERSION, "0.10.0")
        self.assertFalse(OLD.SYNC.historical_delivery_path("tools/check_0100_ui.py"))
        for name in (*OLD.TOOLS, "tools/check_090_questions.py", "tools/check_0091_legacy.ts",
                     "analysis/release-0.10.0-baseline.json", "analysis/version-0.10.0-validation.md"):
            self.assertTrue(SYNC.historical_delivery_path(name), name)
        for name in (*TOOLS, SYNC.BASELINE_REPORT, "tools/check_0102_future.py", "README.md", "tools/verify_release.py"):
            self.assertFalse(SYNC.historical_delivery_path(name), name)

    def test_explicit_evidence_is_bounded_and_atomic(self):
        selected = SYNC.BASE.DELIVERY_INPUTS
        self.assertEqual(TOOLS, set(SYNC.CURRENT_TOOLS))
        self.assertTrue(TOOLS <= selected.keys())
        self.assertFalse(LATE_TOOLS.intersection(selected))
        before = dict(selected)
        valid = [*sorted(TOOLS | LATE_TOOLS), "tools/test_0101_web.cjs", REGISTRATIONS,
                 "analysis/version-0.10.1-validation.md", "analysis/release-0.10.1-native-build.json"]
        for name in (SYNC.TEAM_REPORT, SYNC.ENGINE_INPUTS_REPORT, SYNC.PREVIOUS_AUTHORSHIP, "tools/check_0100_ui.py",
                     "tools/check_0101_sub/report.py", "analysis/release-0.10.1-sub/bad.json", "README.md", TASKBAR,
                     "tools/run_0101_EVIDENCE.py", "tools/desktop-0100.yml.template"):
            with self.subTest(name=name), self.assertRaises(ValueError):
                SYNC.include_evidence([*valid, name])
            self.assertEqual(selected, before)
        with mock.patch.dict(selected):
            SYNC.include_evidence(valid)
            self.assertTrue(set(valid) <= selected.keys())
            self.assertTrue(SYNC.CURRENT_TOOLS.items() <= selected.items())

    def test_cli_requires_freeze_and_correct_phase(self):
        for args, message in [(["--apply"], "--frozen"), (["--delivery-only"], "compiled inputs"),
                              (["--compiled-inputs", SYNC.ENGINE_INPUTS_REPORT], "--delivery-only")]:
            with mock.patch.object(sys, "argv", ["sync_0101_provenance.py", *args]), self.assertRaisesRegex(ValueError, message):
                SYNC.main()


class Migration0101Contracts(unittest.TestCase):
    put = OLD.Migration0100Contracts.put
    document = OLD.Migration0100Contracts.document
    replace = OLD.Migration0100Contracts.replace
    versions = OLD.Migration0100Contracts.versions

    @classmethod
    def setUpClass(cls):
        # Reuse the complete synthetic 0100 output, including the earlier MIT
        # proofs and all 1517 modules. Never apply a plan to the actual project.
        tree = OLD.Migration0100Contracts
        cls.addClassCleanup(tree.doClassCleanups)
        tree.setUpClass()
        cls.root, cls.reference, cls.reference560 = tree.root, tree.reference, tree.reference560
        cls.bundle = tree.bundle
        cls.enterClassContext(mock.patch.object(SYNC.PREVIOUS, "REFERENCE_560_SEAL_SHA256",
                                               SYNC.sha((cls.reference560 / "delivery-manifest.json").read_bytes())))
        fixture = cls()
        put, read = fixture.put, fixture.document
        helpers = {name: SYNC.sha((cls.root / name).read_bytes()) for name in SYNC.FROZEN_HELPERS}
        cls.enterClassContext(mock.patch.dict(SYNC.FROZEN_HELPERS, helpers, clear=True))
        for name in TOOLS | LATE_TOOLS:
            put(name, ("# Inert tool: " + name + "\n").encode())
        put(SYNC.PREVIOUS_ADAPTATIONS, encode(tree.registrations))
        manifest = tree.manifest("0.10.0")
        put(SYNC.PREVIOUS_INPUTS_REPORT, manifest)
        head, tag = SYNC.BASELINE_DOCUMENTATION_COMMIT, SYNC.BASELINE_TAG_COMMIT
        common = {"schema_version": 1, "version": "0.10.0"}
        release = {"tag": "v0.10.0", "commit": tag}
        receipt = encode({**common, **release, "success": True, "draft": False, "prerelease": False,
                          "downloaded_manifests_byte_equal": True, "is_latest": True, "assets_count": 28, "assets_matched": 28})
        put(SYNC.PUBLICATION_REPORT, receipt)
        docs = (*SYNC.CHECK.SHARED_DOCUMENTS, *SYNC.BRANCH_DOCUMENTS)
        cls.blobs = {(commit, p): (p + " at " + commit).encode() for p in docs for commit in (tag, head)}
        for name in docs:
            put(name, cls.blobs[head, name])
        frozen = encode({**common, "phase": "pre-publication-freeze",
                         "subjects": [identity(p, cls.blobs[tag, p]) for p in docs]})
        put(SYNC.FINAL_DOCS_REPORT, frozen)
        published = encode({**common, "phase": "post-publication-branch-docs",
                            "publication": {**release, "assets_verified": 28, "receipt": SYNC.PUBLICATION_REPORT,
                                            "receipt_sha256": SYNC.sha(receipt)},
                            "pre_publication_freeze": identity(SYNC.FINAL_DOCS_REPORT, frozen),
                            "subjects": [identity(p, cls.blobs[head, p]) for p in docs]})
        put(SYNC.PUBLISHED_DOCS_REPORT, published)
        integration = read(INTEGRATION)
        delivery = integration["deliveryInputs"]
        for name in (SYNC.PREVIOUS_ADAPTATIONS, SYNC.FINAL_DOCS_REPORT, *SYNC.BRANCH_DOCUMENTS):
            delivery.append(OLD.OLD.OLD.Migration082Contracts.record(fixture, name, "Preserved 0100 fixture"))
        delivery.sort(key=lambda r: r["path"])
        cls.pinned = SYNC.Plan.historical_rows(delivery)
        cls.before = encode(integration)
        put(INTEGRATION, cls.before)
        for commit in (head, tag):
            for name in (INTEGRATION, WEB, SYNC.FINAL_DOCS_REPORT, SYNC.PREVIOUS_INPUTS_REPORT):
                cls.blobs[commit, name] = (cls.root / name).read_bytes()
        cls.blobs[head, SYNC.PUBLISHED_DOCS_REPORT] = published
        cls.blobs[head, SYNC.PUBLICATION_REPORT] = receipt
        baseline = encode(SYNC.CHECK.project(cls.blobs))
        put(SYNC.BASELINE_REPORT, baseline)
        for module in (SYNC, SYNC.SEAL):
            cls.enterClassContext(mock.patch.multiple(module, BASELINE_SHA256=SYNC.sha(baseline),
                                  PUBLISHED_DOCS_SHA256=SYNC.sha(published), PREVIOUS_INPUTS_SHA256=SYNC.sha(manifest)))

        fixture.versions("0.10.1")
        put("README.md", b"# CatHorizon\n")
        for name in HOST_SOURCES:
            put(name, ("// Synthetic host input: " + name + "\n").encode())
        for name in NATIVE_TESTS:
            put(name, ("// Synthetic host contract: " + name + "\n").encode())
        cls.changed = (OLD.ONBOARDING, ASSET, "packages/core/test/new-0101.test.ts")
        cls.proof = encode({"schema_version": 1, "version": "0.10.1", "records": [
            record(p, put("source/" + p, ("new 0101 " + p).encode()).read_bytes()) for p in cls.changed]})
        put(PROOF, cls.proof)
        cls.registrations = [{**identity(p, (cls.root / "source" / p).read_bytes()),
                              "reason": "Independent edit: " + p, **SYNC.INDEPENDENT_METADATA,
                              "authorshipEvidence": {"path": PROOF, "sha256": SYNC.sha(cls.proof)}} for p in cls.changed]
        test_data = put("source/" + TUI_TEST, b"// Synthetic wordmark regression\n").read_bytes()
        cls.registrations.append({**identity(TUI_TEST, test_data), "reason": GENERATOR.REASONS[TUI_TEST]})
        put(REGISTRATIONS, encode(cls.registrations))
        cls.enterClassContext(mock.patch.dict(SYNC.BASE.DELIVERY_INPUTS))
        SYNC.include_evidence([REGISTRATIONS])
        cls.plan, cls.report = cls.build(cls.registrations)
        cls.before_apply = (cls.root / INTEGRATION).read_bytes()
        cls.backup = SYNC.apply(cls.plan)

    @classmethod
    def build(cls, registrations=(), revision=REVISION):
        return SYNC.build_plan(cls.root, cls.reference, "0.10.1", revision, list(registrations), new_reference=cls.reference560)

    def capture(self, *, engine=None):
        target = self.root / SYNC.ENGINE_INPUTS_REPORT
        self.assertFalse(target.exists())
        self.addCleanup(target.unlink, missing_ok=True)
        compiled = json.loads(OLD.Migration0100Contracts.manifest("0.10.1"))
        compiled["engine"] = engine or {"sha256": SYNC.sha(b"new synthetic engine"), "bytes": 20}
        target.write_bytes(encode(compiled))
        return target

    def delivery(self, manifest=SYNC.ENGINE_INPUTS_REPORT, revision=REVISION):
        return SYNC.delivery_plan(self.root, "0.10.1", revision, self.root / manifest, new_reference=self.reference560)

    def test_new_snapshot_preimages_and_idempotence(self):
        self.assertEqual(self.before_apply, self.before)
        self.assertEqual(set(self.plan.writes), SYNC.WRITABLE)
        self.assertTrue(self.backup.startswith("analysis/provenance-0.10.1-preimage-"))
        for name in self.plan.writes:
            self.assertEqual((self.root / self.backup / name).read_bytes(), self.plan.observed[name])
        doc, before = self.document(INTEGRATION), json.loads(self.before)
        self.assertEqual(doc["previousProductRelease"]["integrationSha256"], SYNC.sha(self.before))
        self.assertEqual(doc["historicalProductReleases"], [*before["historicalProductReleases"], before["previousProductRelease"]])
        self.assertEqual(doc["sourceArchive"]["compiledInputManifest"], SYNC.ENGINE_INPUTS_REPORT)
        self.assertEqual(SYNC.Plan.historical_rows(doc["deliveryInputs"]), self.pinned)
        self.assertEqual((self.report["module_origins"], self.report["text_resource_origins"]), (1517, 22))
        self.assertEqual(self.build()[0].writes, {})
        self.assertEqual(self.build(self.registrations)[0].writes, {})

    def test_cli_check_against_disposable_tree(self):
        argv = ["sync_0101_provenance.py", "--reference", str(self.reference), "--new-reference", str(self.reference560),
                "--build-revision", REVISION, "--register-adaptations-from", str(self.root / REGISTRATIONS),
                "--include-evidence", REGISTRATIONS, "--check-only"]
        output = io.StringIO()
        with mock.patch.object(SYNC.PREVIOUS, "ROOT", self.root), mock.patch.object(sys, "argv", argv), \
             mock.patch.object(sys, "stdout", output):
            self.assertEqual(SYNC.main(), 0)
        report = json.loads(output.getvalue())
        self.assertEqual(report["planned_writes"], [])
        self.assertTrue(report["dependency_alignment"]["aligned"])
        self.assertEqual((report["version"], report["previous_product_version"]), ("0.10.1", "0.10.0"))
        self.assertEqual(report["historical_delivery_inputs_verified"], len(self.pinned))
        self.assertEqual(report["registered_inputs_verified"], len(self.registrations))
        for key, names in (("native_desktop_inputs", NATIVE_INPUTS), ("native_desktop_test_inputs", NATIVE_TESTS)):
            expected = [identity(name, (self.root / name).read_bytes()) for name in names]
            self.assertEqual(report[key], expected)
            self.assertEqual(report[key + "_sha256"], SYNC.canonical_sha256(expected))

    def test_immutable_receipts_and_manifests(self):
        for name in (SYNC.BASELINE_REPORT, SYNC.PREVIOUS_INPUTS_REPORT, OLD.SYNC.PREVIOUS_INPUTS_REPORT,
                     SYNC.PREVIOUS_ADAPTATIONS, SYNC.PREVIOUS_AUTHORSHIP, SYNC.PUBLISHED_DOCS_REPORT,
                     SYNC.FINAL_DOCS_REPORT, SYNC.PUBLICATION_REPORT, *SYNC.BRANCH_DOCUMENTS):
            raw = (self.root / name).read_bytes()
            try:
                self.put(name, raw + b" ")
                with self.subTest(name=name), self.assertRaises(ValueError):
                    SYNC.Plan(self.root)
            finally:
                self.put(name, raw)

    def test_history_removal_rewrite_and_metadata_changes(self):
        original = self.document(INTEGRATION)
        self.replace(INTEGRATION, encode(original))
        name = "tools/check_0100_ui.py"
        for change in ("remove", "reason", "type", "release", "snapshot", "joint"):
            doc = copy.deepcopy(original)
            row = next(r for r in doc["deliveryInputs"] if r["path"] == name)
            if change == "remove":
                doc["deliveryInputs"].remove(row)
            elif change == "reason":
                row["reason"] = "changed"
            elif change == "type":
                row["publicReportSanitized"] = 0
            elif change == "release":
                doc["historicalProductReleases"].clear()
            elif change == "snapshot":
                doc["previousProductRelease"]["buildRevision"] = "other"
            else:
                self.replace(name, b"# joint edit\n")
                row.update(OLD.OLD.OLD.Migration082Contracts.record(self, name))
            self.put(INTEGRATION, encode(doc))
            with self.subTest(change=change), self.assertRaises(ValueError):
                SYNC.Plan(self.root)

    def test_short_readme_preserves_both_historical_document_sets(self):
        self.assertEqual((self.root / "README.md").read_bytes(), b"# CatHorizon\n")
        git = self.root / "github/.git"
        git.mkdir(parents=True)
        self.addCleanup(git.parent.rmdir)
        self.addCleanup(git.rmdir)
        with mock.patch.object(SYNC.CHECK, "git_snapshots", return_value=(self.blobs, False)):
            plan = SYNC.Plan(self.root)
            self.assertTrue(plan.git_cross_verified)
            self.assertFalse(plan.local_tag_ref_verified)
            for commit in (SYNC.BASELINE_TAG_COMMIT, SYNC.BASELINE_DOCUMENTATION_COMMIT):
                for name in ("README.md", SYNC.BRANCH_DOCUMENTS[0], WEB, INTEGRATION, SYNC.PREVIOUS_INPUTS_REPORT):
                    key = (commit, name)
                    with self.subTest(key=key), mock.patch.dict(self.blobs, {key: self.blobs[key] + b" "}), self.assertRaises(ValueError):
                        SYNC.Plan(self.root)

    def test_native_changed_host_and_test_sources_and_tools_exported_with_exact_bytes(self):
        self.capture()
        raw, index = self.bundle()
        doc = self.document(INTEGRATION)
        delivery = {row["path"]: row for row in doc["deliveryInputs"]}
        native = {row["path"]: row for row in doc["nativeDesktopInputs"] + doc["nativeDesktopTestInputs"]}
        self.assertEqual([row["path"] for row in doc["nativeDesktopInputs"]], list(NATIVE_INPUTS))
        self.assertEqual([row["path"] for row in doc["nativeDesktopTestInputs"]], list(NATIVE_TESTS))
        self.assertEqual((len(NATIVE_INPUTS), len(NATIVE_TESTS), len(native)), (8, 3, 11))
        self.assertFalse(native.keys() & delivery.keys())
        self.assertTrue(TOOLS | {PROOF, REGISTRATIONS, SYNC.BASELINE_REPORT} <= delivery.keys())
        self.assertFalse(LATE_TOOLS.intersection(delivery))
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            self.assertEqual(SYNC.BASE.VERIFIER.verify_source_inputs(archive, index), self.report["required_inputs"])
            self.assertEqual(archive.read("README.md"), b"# CatHorizon\n")
            for name in TOOLS | native.keys():
                row = native.get(name) or delivery[name]
                self.assertEqual(identity(name, archive.read(name)), {k: row[k] for k in ("path", "bytes", "sha256")})

    def test_tui_registration_preserves_origins_and_binds_all_reviewed_bytes(self):
        # Use the real generator and receipt parsers on a disposable package
        # tree. Only the Git projection and new-file listing are synthetic.
        recovered = set(TUI_SOURCES)
        tracked = {p: {"size": 2, "sha256": SYNC.sha(b"v1")} for p in (*recovered, *TUI_TESTS)}
        new = "packages/tui/test/fixture-new.test.ts"
        additions = ("source/" + new + "\0source/" + GENERATOR.UPSTREAM + "\0").encode()
        # setUpClass already registered TUI_TEST; keep its original preimage.
        for name in (*TUI_SOURCES, *TUI_TESTS[1:], GENERATOR.UPSTREAM, new):
            path = self.root / "source" / name
            self.assertFalse(path.exists(), name)
            self.addCleanup(self.put("source/" + name, ("// fixture " + name).encode()).unlink)
        reasons = {new: "Synthetic TUI regression"}
        with mock.patch.object(GENERATOR, "ROOT", self.root), \
             mock.patch.object(GENERATOR, "baseline", side_effect=lambda: (tracked, {}, {}, recovered, set())), \
             mock.patch.object(GENERATOR, "git", return_value=additions):
            unknown, _ = GENERATOR.review({}, {})
            self.assertEqual(unknown["blocked"], [new])
            self.assertIsNone(unknown["review_sha256"])
            report, outputs = GENERATOR.review(reasons, {})
            self.assertEqual(report["blocked"], [])
            rows = {r["path"]: r for r in json.loads(outputs[REGISTRATIONS])}
            tags = {r["path"]: r["tag"] for r in report["files"]}
            self.assertEqual({p for p in tags if tags[p] == "NOASSERTION"}, recovered)
            self.assertEqual(({tags[p] for p in TUI_SOURCES}, {tags[p] for p in TUI_TESTS}, tags[new]),
                             ({"NOASSERTION"}, {"preserve"}, "new-no-claim"))
            self.assertEqual([r["path"] for r in json.loads(outputs[PROOF])["records"]], [GENERATOR.UPSTREAM])
            for name in (*recovered, *TUI_TESTS, new):
                expected = identity(name, (self.root / "source" / name).read_bytes())
                self.assertEqual(rows[name], {**expected, "reason": reasons.get(name) or GENERATOR.REASONS[name]})
            refused, _ = GENERATOR.review(reasons, {"packages/tui/src/logo.ts": "Invalid MIT claim"})
            self.assertIsNone(refused["review_sha256"])
            self.replace("source/" + TUI_TEST, b"// Changed after review\n")
            revised, new_outputs = GENERATOR.review(reasons, {})
            self.assertNotEqual(revised["review_sha256"], report["review_sha256"])
            self.assertNotEqual(new_outputs[REGISTRATIONS], outputs[REGISTRATIONS])
            self.assertEqual(new_outputs[PROOF], outputs[PROOF])

    def test_uncompiled_tui_test_drift_blocks_both_phases(self):
        name = "source/" + TUI_TEST
        before = (self.root / name).read_bytes()
        self.replace(name, b"!" + before[1:])
        with self.assertRaisesRegex(ValueError, "changed after review"):
            self.build(self.registrations)
        self.capture()
        with self.assertRaisesRegex(ValueError, "differs from the sealed inventory"):
            self.delivery()

    def test_delivery_cannot_rewrite_the_reviewed_registration_receipt(self):
        self.capture()
        self.replace(REGISTRATIONS, encode(self.registrations[:-1]))
        with self.assertRaisesRegex(ValueError, "registration receipt changed"):
            self.delivery()

    def test_evidence_and_cleanup_tools_are_explicit_delivery_inputs_only(self):
        self.replace(INTEGRATION, (self.root / INTEGRATION).read_bytes())
        before = {row["path"] for row in self.document(INTEGRATION)["deliveryInputs"]}
        self.assertFalse(before & LATE_TOOLS)
        with mock.patch.dict(SYNC.BASE.DELIVERY_INPUTS):
            SYNC.include_evidence(sorted(LATE_TOOLS))
            with self.assertRaisesRegex(ValueError, "--delivery-only"):
                self.build()
            self.capture()
            plan, report = self.delivery()
            self.assertEqual(set(plan.writes), {INTEGRATION})
            self.assertEqual(report["required_inputs"], self.report["required_inputs"] + len(LATE_TOOLS))
            SYNC.apply(plan)
        rows = {row["path"]: row for row in self.document(INTEGRATION)["deliveryInputs"]}
        self.assertEqual(rows.keys(), before | LATE_TOOLS)
        for path in LATE_TOOLS:
            SYNC.check_identity((self.root / path).read_bytes(), rows[path])
        self.assertEqual(self.delivery()[0].writes, {})

    def test_missing_native_inputs_registration_and_harnesses_block_seal(self):
        for name in (*NATIVE_INPUTS, *NATIVE_TESTS, REGISTER, EFFORT_TEST, "tools/check_0101_runtime.py",
                     "tools/check_0101_native.py", "tools/check_0101_ui.py"):
            target = self.root / name
            raw = target.read_bytes()
            try:
                target.unlink()
                with self.subTest(name=name), self.assertRaises(FileNotFoundError):
                    self.build()
            finally:
                target.write_bytes(raw)

    def test_windows_dependency_change_refreshes_prebuild_only(self):
        path = "native/desktop/Cargo.toml"
        self.replace(path, (self.root / path).read_bytes() + b'\n[dependencies]\nwindows = "=0.61.0"\n')
        plan, report = self.build()
        self.assertEqual(set(plan.writes), {INTEGRATION})
        self.assertNotEqual(report["native_desktop_inputs_sha256"], self.report["native_desktop_inputs_sha256"])
        self.assertEqual(report["native_desktop_test_inputs_sha256"], self.report["native_desktop_test_inputs_sha256"])
        self.assertEqual(json.loads(plan.writes[INTEGRATION])["nativeDesktopInputs"], report["native_desktop_inputs"])

    def test_native_test_only_edit_changes_qa_digest_and_blocks_stale_delivery(self):
        for name in NATIVE_TESTS:
            raw = (self.root / name).read_bytes()
            try:
                self.put(name, b"!" + raw[1:])
                with self.subTest(name=name):
                    plan, report = self.build(self.registrations)
                    self.assertEqual(set(plan.writes), {INTEGRATION})
                    self.assertEqual(report["native_desktop_inputs_sha256"], self.report["native_desktop_inputs_sha256"])
                    self.assertNotEqual(report["native_desktop_test_inputs_sha256"], self.report["native_desktop_test_inputs_sha256"])
                    with self.assertRaisesRegex(ValueError, "rerun QA"):
                        SYNC._desktop_inputs(SYNC.Plan(self.root), {}, delivery_only=True)
            finally:
                self.put(name, raw)
        self.capture()
        doc = self.document(INTEGRATION)
        doc.pop("nativeDesktopTestInputs")
        self.replace(INTEGRATION, encode(doc))
        with self.assertRaisesRegex(ValueError, "rerun QA"):
            self.delivery()

    def test_native_changes_after_freeze_block_delivery(self):
        self.capture()
        for name in NATIVE_INPUTS:
            raw = (self.root / name).read_bytes()
            try:
                # Mutate the source bytes without changing their size.
                self.put(name, b"!" + raw[1:] if name in HOST_SOURCES else raw + b"\n")
                with self.subTest(name=name), self.assertRaisesRegex(ValueError, "native rebuild required"):
                    self.delivery()
            finally:
                self.put(name, raw)
        doc = self.document(INTEGRATION)
        doc.pop("nativeDesktopInputs")
        self.replace(INTEGRATION, encode(doc))
        with self.assertRaisesRegex(ValueError, "native rebuild required"):
            self.delivery()

    def test_delivery_rejects_partial_native_seal(self):
        self.capture()
        doc = self.document(INTEGRATION)
        previous = {TASKBAR, "native/desktop/Cargo.toml", "native/desktop/Cargo.lock"}
        doc["nativeDesktopInputs"] = [row for row in doc["nativeDesktopInputs"] if row["path"] in previous]
        self.replace(INTEGRATION, encode(doc))
        with self.assertRaisesRegex(ValueError, "native rebuild required"):
            self.delivery()

    def test_edited_and_unchanged_mit_sources(self):
        rows = {r["path"]: r for r in self.document(INTEGRATION)["manualAdaptations"]}
        assets = {OLD.PREFIX + r["path"]: r for r in self.document(WEB)["files"]}
        for name in self.changed:
            self.assertEqual(rows[name]["authorshipEvidence"]["sha256"], SYNC.sha(self.proof))
            if name in assets:
                self.assertEqual(rows[name]["authorshipEvidence"], assets[name]["authorshipEvidence"])
        self.assertEqual(assets[OLD.NEW_ASSET]["authorshipEvidence"]["path"], SYNC.PREVIOUS_AUTHORSHIP)
        self.assertEqual(assets[OLD.OLD.ASSET]["authorshipEvidence"]["path"], OLD.SYNC.PREVIOUS_AUTHORSHIP)
        self.assertEqual(assets[OLD.PREFIX + "index.js"]["license"], "NOASSERTION")
        plan = SYNC.Plan(self.root)
        with self.assertRaisesRegex(ValueError, "requires exact 0.10.1"):
            SYNC.authorship_evidence(plan, OLD.ONBOARDING, plan.read("source/" + OLD.ONBOARDING),
                                     plan.baseline_mit_source[OLD.ONBOARDING]["authorshipEvidence"])

    def test_one_exact_current_authorship_record_required(self):
        data = (self.root / "source" / ASSET).read_bytes()
        row = record(ASSET, data)
        self.replace(PROOF, self.proof)
        cases = [[{**row, **change}] for change in ({"bytes": True}, {"sha256": "0" * 64}, {"recoveredCodeCopied": True},
                 {"license": "NOASSERTION"}, {"basis": ""}, {"sourceRepresentation": "generated"})]
        cases.extend([[], [row, row], [row, {**row, "path": ASSET.upper()}]])
        for idx, rows in enumerate(cases):
            raw = encode({"schema_version": 1, "version": "0.10.1", "records": rows})
            self.put(PROOF, raw)
            with self.subTest(idx=idx), self.assertRaises(ValueError):
                SYNC.authorship_evidence(SYNC.Plan(self.root), ASSET, data, identity(PROOF, raw))
        raw = encode({"schema_version": 1, "records": [row]})
        self.put(PROOF, raw)
        with self.assertRaises(ValueError):
            SYNC.authorship_evidence(SYNC.Plan(self.root), ASSET, data, identity(PROOF, raw))

    def test_recovered_and_derived_material_cannot_be_registered_as_mit(self):
        registration = {"path": OLD.PREFIX + "index.js", "reason": "False claim", **SYNC.INDEPENDENT_METADATA}
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            self.build([registration])
        self.replace("source/" + ASSET, (self.reference560 / "raw/generated-js/reference-fixture.js").read_bytes())
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            self.build([{**registration, "path": ASSET}])

    def test_transaction_rolls_back_and_preserves_concurrent_native_edit(self):
        plan, _ = self.build()
        for name in (SYNC.CURRENT, WEB):
            plan.put(name, plan.read(name) + b" ")
        replace = os.replace

        def interrupt(src, dst):
            if dst == self.root / WEB:
                raise OSError("fixture interruption")
            replace(src, dst)

        with mock.patch.object(os, "replace", side_effect=interrupt), self.assertRaisesRegex(OSError, "interruption"):
            SYNC.apply(plan)
        plan.assert_unchanged()
        changed = plan.observed[TASKBAR] + b"\n"
        self.replace(TASKBAR, changed)
        with self.assertRaisesRegex(ValueError, "changed after planning"):
            SYNC.apply(plan)
        self.assertEqual((self.root / TASKBAR).read_bytes(), changed)

    def test_relabelled_old_engine_or_revision_blocked(self):
        with self.assertRaisesRegex(ValueError, "revision"):
            self.build(revision=OLD.REVISION)
        previous = self.document(SYNC.PREVIOUS_INPUTS_REPORT)["engine"]
        self.capture(engine={**previous, "sha256": previous["sha256"].upper()})
        with self.assertRaisesRegex(ValueError, "Historical engine"):
            self.delivery()

    def test_delivery_only_adds_evidence_and_preserves_compiled_inputs(self):
        manifest = self.capture()
        before = manifest.read_bytes()
        with self.assertRaisesRegex(ValueError, "delivery-only"):
            self.build()
        with self.assertRaises(ValueError):
            self.delivery(SYNC.PREVIOUS_INPUTS_REPORT)
        with self.assertRaisesRegex(ValueError, "revision"):
            self.delivery(revision="other")
        self.replace(INTEGRATION, (self.root / INTEGRATION).read_bytes())
        extra = "analysis/release-0.10.1-native-build.json"
        self.addCleanup(self.put(extra, encode({"fixture": True})).unlink)
        with mock.patch.dict(SYNC.BASE.DELIVERY_INPUTS):
            SYNC.include_evidence([extra])
            plan, report = self.delivery()
            self.assertEqual(set(plan.writes), {INTEGRATION})
            self.assertEqual(report["compiled_input_manifest"], SYNC.ENGINE_INPUTS_REPORT)
            self.assertFalse(report["captured_inputs_modified"])
            self.assertEqual(report["native_desktop_inputs"], self.report["native_desktop_inputs"])
            self.assertEqual(report["native_desktop_inputs_sha256"], self.report["native_desktop_inputs_sha256"])
            self.assertEqual(report["native_desktop_test_inputs"], self.report["native_desktop_test_inputs"])
            self.assertEqual(report["native_desktop_test_inputs_sha256"], self.report["native_desktop_test_inputs_sha256"])
            SYNC.apply(plan)
        self.assertIn(extra, {r["path"] for r in self.document(INTEGRATION)["deliveryInputs"]})
        self.assertEqual(self.delivery()[0].writes, {})
        self.assertEqual(manifest.read_bytes(), before)
        self.replace("source/VERSION", b"0.10.2\n")
        with self.assertRaisesRegex(ValueError, "rebuild required"):
            self.delivery()


if __name__ == "__main__":
    unittest.main()
