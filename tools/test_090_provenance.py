#!/usr/bin/env python3
"""Offline 0.9.0 migration and Source ZIP contracts. Writes only to a disposable fixture."""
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

ROOT = Path(__file__).resolve().parents[1]


def load(name):
    spec = importlib.util.spec_from_file_location(name + "_for_090", ROOT / "tools" / (name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SYNC = load("sync_090_provenance")
OLD = load("test_082_provenance")
FIXTURE = load("test_030_provenance")
encode = OLD.encoded
INTEGRATION, WEB = SYNC.INTEGRATION, SYNC.WEB
REVISION = "090-fixture-1"
ASSET = "packages/v5-web/assets/own.js"
LEGACY = "packages/v5-web/assets/legacy.js"
ADAPTER = OLD.BROWSER_EXT
NEW_TEST = "packages/core/test/own-090.test.ts"
PROOF = "analysis/release-0.9.0-independent-authorship.json"
TOOLS = {"tools/sync_090_provenance.py", "tools/test_090_provenance.py",
         "tools/check_090_questions.py", "tools/check_090_enhancer.py",
         "tools/check_090_visuals.py", "tools/test_090_review.cjs"}


def identity(path, raw):
    return {"path": path, "sha256": SYNC.sha(raw), "bytes": len(raw)}


def record(path, raw):
    return {**identity(path, raw), **SYNC.INDEPENDENT_METADATA, "sourceRepresentation": "independently_authored_source",
            "recoveredCodeCopied": False, "basis": "Original synthetic fixture against a public contract: " + path}


class Migration090Contracts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Reuse the complete 1517-module/22-resource synthetic tree. Only the
        # pinned identities change; all collectors and license guards run.
        fixture = FIXTURE.ProvenanceContracts
        fixture.setUpClass()
        cls.addClassCleanup(fixture.tearDownClass)
        cls.root, cls.reference = fixture.root, fixture.reference
        cls.reference560 = OLD.OLD.reference_560_fixture(cls.reference)
        cls.versions = OLD.Migration082Contracts.versions
        cls.put = OLD.Migration082Contracts.put
        cls.document = OLD.Migration082Contracts.document
        cls.bundle = fixture().bundle
        cls.instance = cls()
        put, read = cls.instance.put, cls.instance.document
        cls.instance.versions("0.8.2")
        put("LICENSE", b'MIT License\nPermission is hereby granted, free of charge\nTHE SOFTWARE IS PROVIDED "AS IS"\n')
        seal = (cls.reference560 / "delivery-manifest.json").read_bytes()
        cls.enterClassContext(mock.patch.object(SYNC.PREVIOUS, "REFERENCE_560_SEAL_SHA256", SYNC.sha(seal)))
        for name in set(SYNC.BASE.DELIVERY_INPUTS) | {"tools/test_080_provenance.py"}:
            if not (cls.root / name).is_file():
                put(name, b"# Inert fixture tool\n")
        helpers = {}
        for path in SYNC.FROZEN_HELPERS:
            helpers[path] = SYNC.sha(put(path, path.encode()).read_bytes())
        cls.enterClassContext(mock.patch.dict(SYNC.FROZEN_HELPERS, helpers, clear=True))

        # As in 082, docs-published contains neither success nor 082 tag subjects.
        common = {"version": "0.8.2", "schema_version": 1}
        release = {"tag": "v0.8.2", "commit": SYNC.BASELINE_TAG_COMMIT}
        publication = encode({**common, **release, "success": True, "draft": False, "prerelease": False,
                              "assets_count": 21, "assets_matched": 21})
        put(SYNC.PUBLICATION_REPORT, publication)
        cls.tag_docs = {p: (p + " tag").encode() for p in SYNC.BRANCH_DOCUMENTS}
        frozen = encode({**common, "phase": "pre-publication-freeze",
                         "subjects": [identity(p, raw) for p, raw in cls.tag_docs.items()]})
        put(SYNC.FINAL_DOCS_REPORT, frozen)
        published = encode({**common, "phase": "post-publication-branch-docs",
                            "publication": {**release, "assets_verified": 21, "receipt": SYNC.PUBLICATION_REPORT,
                                            "receipt_sha256": SYNC.sha(publication)},
                            "pre_publication_freeze": identity(SYNC.FINAL_DOCS_REPORT, frozen),
                            "previous_release_subjects": [identity(OLD.VAL_081, b"older release")],
                            "subjects": [identity(p, put(p, (p + " branch").encode()).read_bytes())
                                         for p in SYNC.BRANCH_DOCUMENTS]})
        put(SYNC.PUBLISHED_DOCS_REPORT, published)

        for path, field in ((SYNC.CURRENT, "version"), (SYNC.RESOURCES, "version"), (SYNC.RECOVERY, "productVersion")):
            put(path, encode({**read(path), field: "0.8.2"}))
        integration, web = read(INTEGRATION), read(WEB)
        asset = put("source/" + ASSET, b"// 082 original asset\n").read_bytes()
        legacy = put("source/" + LEGACY, b"// 020 original asset\n").read_bytes()
        authored = record(ASSET, asset)
        report = encode({**common, "records": [authored]})
        put(SYNC.PREVIOUS_AUTHORSHIP, report)
        evidence = {**identity(SYNC.PREVIOUS_AUTHORSHIP, report), "localSha256": SYNC.sha(report), "localBytes": len(report)}
        source = {**identity(ASSET, asset), **SYNC.INDEPENDENT_METADATA, "reason": authored["basis"],
                  "authorshipEvidence": evidence}
        integration["manualAdaptations"].append(source)
        web["version"] = "0.8.2"
        web["files"].extend([{**identity("own.js", asset), **SYNC.INDEPENDENT_METADATA, "authorshipEvidence": evidence},
                             {**identity("legacy.js", legacy), "license": "MIT", "origin": "cathorizon-0.2.0"}])
        put(WEB, encode(web))
        sources = {r["path"]: r for r in integration["manualAdaptations"] if r.get("license") == "MIT"}
        assets = {r["path"]: r for r in web["files"] if r.get("license") == "MIT"}
        old = copy.deepcopy({"previous_manual_adaptations_mit": list(sources.values()), "previous_web_mit": list(assets.values())})
        for rows in old.values():
            for row in rows:
                if row.pop("authorshipEvidence", None):
                    row.update(sha256="0" * 64, bytes=1)
        put(SYNC.PREVIOUS_BASELINE, encode(old))
        manifest = cls.manifest("0.8.2")
        put(SYNC.PREVIOUS_INPUTS_REPORT, manifest)
        history = {"version": "0.3.0", "compiledInputManifest": FIXTURE.VERIFY.ENGINE_INPUTS_REPORT,
                   "compiledInputManifestSha256": SYNC.sha((cls.root / FIXTURE.VERIFY.ENGINE_INPUTS_REPORT).read_bytes())}
        names = {r["path"] for r in integration["deliveryInputs"]} | set(helpers) | set(SYNC.BASE.DELIVERY_INPUTS) | {
            "tools/test_080_provenance.py", SYNC.PREVIOUS_BASELINE, SYNC.PREVIOUS_AUTHORSHIP, SYNC.PUBLISHED_DOCS_REPORT,
            SYNC.FINAL_DOCS_REPORT, SYNC.PUBLICATION_REPORT, *SYNC.BRANCH_DOCUMENTS}
        delivery = [OLD.Migration082Contracts.record(cls.instance, p, "Preserved 082 fixture") for p in sorted(names)
                    if p not in TOOLS | {SYNC.BASELINE_REPORT}]
        integration.update(version="0.8.2", buildRevision="082-fixture", deliveryInputs=delivery,
                           historicalProductReleases=[], previousProductRelease=history,
                           currentIntegrationSha256=SYNC.sha((cls.root / SYNC.CURRENT).read_bytes()))
        integration["sourceArchive"]["compiledInputManifest"] = SYNC.PREVIOUS_INPUTS_REPORT
        cls.before = encode(integration)
        cls.tag_bytes = encode({**integration, "buildRevision": "tag fixture"})
        put(INTEGRATION, cls.before)
        pinned = SYNC.Plan.historical_rows(delivery)

        def snapshot(name, raw):
            return {**identity(name, raw), "git_blob": "b" * 40}

        baseline = encode({
            "schema_version": 1, "product": "CatHorizon", "version": "0.9.0", "previous_product_version": "0.8.2",
            "previous_build_revision": "082-fixture", "published_documentation_commit": SYNC.BASELINE_DOCUMENTATION_COMMIT,
            "published_tag_commit": SYNC.BASELINE_TAG_COMMIT, "previous_integration": snapshot(INTEGRATION, cls.before),
            "tag_integration": snapshot(INTEGRATION, cls.tag_bytes), "previous_web_provenance": snapshot(WEB, encode(web)),
            "previous_compiled_manifest_sha256": SYNC.sha(manifest), "previous_compiled_manifest_bytes": len(manifest),
            "published_docs_receipt": snapshot(SYNC.PUBLISHED_DOCS_REPORT, published),
            "pre_publication_freeze": snapshot(SYNC.FINAL_DOCS_REPORT, frozen),
            "publication_receipt": snapshot(SYNC.PUBLICATION_REPORT, publication),
            "historical_delivery_inputs": len(pinned), "historical_delivery_sha256": SYNC.canonical_sha256(pinned),
            "historical_releases_sha256": SYNC.canonical_sha256([history]),
            "previous_manual_adaptations_mit_count": len(sources), "previous_manual_adaptations_mit_sha256": SYNC.canonical_sha256(sources),
            "previous_web_mit_count": len(assets), "previous_web_mit_sha256": SYNC.canonical_sha256(assets),
        })
        put(SYNC.BASELINE_REPORT, baseline)
        for module in (SYNC, SYNC.SEAL):
            cls.enterClassContext(mock.patch.multiple(module, BASELINE_SHA256=SYNC.sha(baseline),
                                  PUBLISHED_DOCS_SHA256=SYNC.sha(published), PREVIOUS_INPUTS_SHA256=SYNC.sha(manifest)))
        cls.instance.versions("0.9.0")
        cls.original_web = encode(web)
        cls.proof = encode({"schema_version": 1, "version": "0.9.0", "records": [
            record(p, put("source/" + p, ("// New fixture " + p).encode()).read_bytes()) for p in (ADAPTER, ASSET, NEW_TEST)]})
        put(PROOF, cls.proof)
        cls.registrations = [{"path": r["path"], "reason": r["basis"], **SYNC.INDEPENDENT_METADATA,
                              "authorshipEvidence": identity(PROOF, cls.proof)} for r in json.loads(cls.proof)["records"]]
        cls.registrations.append({"path": "packages/v5-web/assets/index.js", "reason": "Recovered asset layout adaptation"})
        cls.plan, cls.report = cls.build(cls.registrations)
        cls.before_apply = (cls.root / INTEGRATION).read_bytes()
        cls.backup = SYNC.apply(cls.plan)
        put(SYNC.ENGINE_INPUTS_REPORT, cls.manifest("0.9.0"))

    @classmethod
    def manifest(cls, version):
        names = SYNC.BASE.VERIFIER.COMPILED_SOURCE_MINIMUM | {SYNC.CURRENT[7:], WEB[7:], ADAPTER}
        def entry(p):
            return identity(p, (cls.root / "source" / p).read_bytes())
        return encode({"version": version, "source_root": "source", "engine": {"bytes": 2, "sha256": "f" * 64},
                       "source_inputs": [entry(p) for p in sorted(names)],
                       "web_inputs": [entry(p) for p in (ASSET, LEGACY, "packages/v5-web/assets/index.js")]})

    @classmethod
    def build(cls, registrations=(), revision=REVISION):
        return SYNC.build_plan(cls.root, cls.reference, "0.9.0", revision, list(registrations), new_reference=cls.reference560)

    def delivery(self, manifest=SYNC.ENGINE_INPUTS_REPORT):
        return SYNC.delivery_plan(self.root, "0.9.0", REVISION, self.root / manifest, new_reference=self.reference560)

    def replace(self, path, data):
        target = self.root / path
        self.addCleanup(target.write_bytes, target.read_bytes())
        target.write_bytes(data)

    def test_dry_migration_preimages_and_repeat(self):
        self.assertEqual(self.before_apply, self.before)
        self.assertEqual(set(self.plan.writes), SYNC.WRITABLE)
        self.assertTrue(self.backup.startswith("analysis/provenance-0.9.0-preimage-"))
        for name in self.plan.writes:
            self.assertEqual((self.root / self.backup / name).read_bytes(), self.plan.observed[name])
        doc = self.document(INTEGRATION)
        self.assertEqual(doc["previousProductRelease"]["integrationSha256"], SYNC.sha(self.before))
        self.assertEqual(doc["historicalProductReleases"], [json.loads(self.before)["previousProductRelease"]])
        self.assertEqual(doc["sourceArchive"]["compiledInputManifest"], SYNC.ENGINE_INPUTS_REPORT)
        self.assertEqual((self.report["module_origins"], self.report["text_resource_origins"]), (1517, 22))
        self.assertFalse(self.report["git_cross_verified"])
        self.assertEqual(self.build()[0].writes, {})
        self.assertEqual(self.build(self.registrations)[0].writes, {})

    def test_history_immutable_on_reseal_and_after_joint_rewrite(self):
        name = "tools/sync_082_provenance.py"
        original = self.document(INTEGRATION)
        self.replace(INTEGRATION, encode(original))
        for change in ("remove", "reason", "metadata_type", "release", "snapshot"):
            doc = copy.deepcopy(original)
            row = next(r for r in doc["deliveryInputs"] if r["path"] == name)
            if change == "remove":
                doc["deliveryInputs"].remove(row)
            elif change == "reason":
                row["reason"] = "Rewritten history"
            elif change == "metadata_type":
                row["publicReportSanitized"] = 0
            elif change == "release":
                doc["historicalProductReleases"].clear()
            else:
                doc["previousProductRelease"]["buildRevision"] = "other"
            self.put(INTEGRATION, encode(doc))
            with self.subTest(change=change), self.assertRaises(ValueError):
                SYNC.Plan(self.root)
        self.replace(name, b"# changed\n")
        row = next(r for r in original["deliveryInputs"] if r["path"] == name)
        row.update(OLD.Migration082Contracts.record(self, name))
        self.put(INTEGRATION, encode(original))
        for action in (self.build, self.delivery):
            with self.assertRaisesRegex(ValueError, "baseline"):
                action()

    def test_publication_link_and_tag_use_separate_receipts(self):
        # Model local cat-file results without initializing or writing a Git repo.
        (self.root / "github/.git").mkdir(parents=True)
        self.addCleanup((self.root / "github").rmdir)
        self.addCleanup((self.root / "github/.git").rmdir)
        blobs = {(SYNC.BASELINE_TAG_COMMIT, INTEGRATION): self.tag_bytes,
                 (SYNC.BASELINE_DOCUMENTATION_COMMIT, INTEGRATION): self.before,
                 (SYNC.BASELINE_DOCUMENTATION_COMMIT, WEB): self.original_web,
                 **{(SYNC.BASELINE_TAG_COMMIT, p): raw for p, raw in self.tag_docs.items()}}
        def blob(root, commit, path):
            return blobs.get((commit, path), (root / path).read_bytes())
        with mock.patch.object(SYNC, "_git_blob", side_effect=blob):
            self.assertTrue(SYNC.Plan(self.root).git_cross_verified)
            blobs[SYNC.BASELINE_TAG_COMMIT, SYNC.BRANCH_DOCUMENTS[0]] = b"wrong tag bytes"
            with self.assertRaisesRegex(ValueError, "identity differs"):
                SYNC.Plan(self.root)

    def test_baseline_publication_and_manifest_tampering(self):
        for path in (SYNC.BASELINE_REPORT, SYNC.PREVIOUS_INPUTS_REPORT, FIXTURE.VERIFY.ENGINE_INPUTS_REPORT,
                     SYNC.PUBLICATION_REPORT, SYNC.PUBLISHED_DOCS_REPORT, SYNC.FINAL_DOCS_REPORT, SYNC.PREVIOUS_AUTHORSHIP):
            raw = (self.root / path).read_bytes()
            try:
                self.put(path, raw + b" ")
                with self.subTest(path=path), self.assertRaises(ValueError):
                    SYNC.Plan(self.root)
            finally:
                self.put(path, raw)

    def test_original_guard_and_current_evidence_selection(self):
        self.assertEqual(OLD.SYNC.VERSION, "0.8.2")
        self.assertTrue(SYNC.historical_delivery_path("tools/check_082_chat_ui.py"))
        self.assertFalse(SYNC.historical_delivery_path("tools/check_090_questions.py"))
        before = dict(SYNC.BASE.DELIVERY_INPUTS)
        for bad in (SYNC.TEAM_REPORT, SYNC.PREVIOUS_AUTHORSHIP, SYNC.ENGINE_INPUTS_REPORT, "tools/check_082_chat_ui.py",
                    "analysis/release-0.9.0-subdir/result.json"):
            with self.subTest(path=bad), self.assertRaises(ValueError):
                SYNC.include_evidence(["analysis/release-0.9.0-ok.json", bad])
            self.assertEqual(SYNC.BASE.DELIVERY_INPUTS, before)
        with mock.patch.object(sys, "argv", ["sync_090_provenance.py", "--apply"]), self.assertRaisesRegex(ValueError, "--frozen"):
            SYNC.main()

    def test_mit_evidence_persists_for_browser_assets_and_noncompiled_tests(self):
        rows = {r["path"]: r for r in self.document(INTEGRATION)["manualAdaptations"]}
        web = {r["path"]: r for r in self.document(WEB)["files"]}
        for path in (ASSET, ADAPTER, NEW_TEST):
            self.assertEqual(rows[path]["authorshipEvidence"]["sha256"], SYNC.sha(self.proof))
            self.assertEqual(rows[path]["license"], "MIT")
        self.assertEqual(web["own.js"]["authorshipEvidence"], rows[ASSET]["authorshipEvidence"])
        self.assertEqual(web["legacy.js"]["origin"], "cathorizon-0.2.0")
        self.assertEqual(web["index.js"]["license"], "NOASSERTION")
        self.assertIn(PROOF, {r["path"] for r in self.document(INTEGRATION)["deliveryInputs"]})

    def test_changed_legacy_web_and_forged_live_hash_need_proof(self):
        self.replace("source/" + LEGACY, b"// Unproven change\n")
        web = self.document(WEB)
        next(r for r in web["files"] if r["path"] == "legacy.js").update(identity("legacy.js", b"// Unproven change\n"))
        self.replace(WEB, encode(web))
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            self.build()

    def test_stale_proof_and_false_authorship(self):
        plan = SYNC.Plan(self.root)
        data = (self.root / "source" / ASSET).read_bytes()
        old = plan.baseline_mit_source[ASSET]["authorshipEvidence"]
        with self.assertRaisesRegex(ValueError, "requires exact 0.9.0"):
            SYNC.authorship_evidence(plan, ASSET, data, old)
        for evidence in (None, identity(SYNC.TEAM_REPORT, self.proof), identity(PROOF, b"incorrect"),
                         {**identity(PROOF, self.proof), "bytes": 1},
                         {**identity(PROOF, self.proof), "localSha256": SYNC.sha(self.proof), "localBytes": 1}):
            with self.assertRaises(ValueError):
                SYNC.authorship_evidence(plan, ASSET, data, evidence)
        self.replace(PROOF, self.proof)
        for change in ({"bytes": 1}, {"basis": " "}, {"license": "NOASSERTION"}, {"recoveredCodeCopied": True}):
            raw = encode({"schema_version": 1, "records": [{**record(ASSET, data), **change}]})
            self.put(PROOF, raw)
            with self.subTest(change=change), self.assertRaises(ValueError):
                SYNC.authorship_evidence(SYNC.Plan(self.root), ASSET, data, identity(PROOF, raw))

    def test_sanitized_authorship_keeps_exact_local_and_public_identities(self):
        data = (self.root / "source" / NEW_TEST).read_bytes()
        raw = encode({"schema_version": 1, "version": "0.9.0", "records": [record(NEW_TEST, data)],
                      "fixture": str(self.root / "asset")})
        self.replace(PROOF, raw)
        plan = SYNC.Plan(self.root)
        evidence = SYNC.authorship_evidence(plan, NEW_TEST, data, identity(PROOF, raw))
        public = SYNC.BASE.EXPORTER.public_report_content(PROOF, raw, root=self.root)
        self.assertNotEqual(raw, public)
        self.assertEqual(evidence, {**identity(PROOF, public), "localSha256": SYNC.sha(raw), "localBytes": len(raw)})
        self.put(PROOF, public)
        self.assertEqual(SYNC.authorship_evidence(SYNC.Plan(self.root), NEW_TEST, data, evidence), evidence)

    def test_recovered_501_and_560_cannot_be_claimed_as_independent(self):
        recovered = "packages/v5-web/assets/index.js"
        registration = {"path": recovered, "reason": "False claim", **SYNC.INDEPENDENT_METADATA}
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            self.build([registration])
        copied = (self.reference560 / "raw/generated-js/reference-fixture.js").read_bytes()
        self.replace("source/" + NEW_TEST, copied)
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            self.build([{**registration, "path": NEW_TEST}])

    def test_delivery_only_preserves_compiled_inputs_and_rejects_drift(self):
        self.replace(INTEGRATION, (self.root / INTEGRATION).read_bytes())
        plan, report = self.delivery()
        self.assertEqual(set(plan.writes), {INTEGRATION})
        self.assertEqual(report["compiled_input_manifest"], SYNC.ENGINE_INPUTS_REPORT)
        SYNC.apply(plan)
        self.assertEqual(self.delivery()[0].writes, {})
        with self.assertRaises(ValueError):
            self.delivery(SYNC.PREVIOUS_INPUTS_REPORT)
        self.replace("source/VERSION", b"0.9.1\n")
        with self.assertRaisesRegex(ValueError, "rebuild required"):
            self.delivery()

    def test_export_requires_all_090_tools(self):
        raw, index = self.bundle()
        with zipfile.ZipFile(io.BytesIO(raw)) as zf:
            self.assertEqual(SYNC.BASE.VERIFIER.verify_source_inputs(zf, index), self.report["required_inputs"])
        original = self.document(INTEGRATION)
        paths = {r["path"] for r in original["deliveryInputs"]}
        self.assertTrue(TOOLS | {SYNC.BASELINE_REPORT} <= paths)
        for missing in TOOLS:
            doc = copy.deepcopy(original)
            doc["deliveryInputs"] = [r for r in doc["deliveryInputs"] if r["path"] != missing]
            doc["sourceArchive"]["requiredInputFiles"] -= 1
            raw, index = self.bundle(overrides={INTEGRATION: encode(doc)}, omit=(missing,))
            with self.subTest(missing=missing), zipfile.ZipFile(io.BytesIO(raw)) as zf, self.assertRaisesRegex(ValueError, "0.9.0 ausentes"):
                SYNC.BASE.VERIFIER.verify_source_inputs(zf, index)

    def test_version_and_manifest_write_guards(self):
        plan = SYNC.Plan(self.root)
        with self.assertRaisesRegex(ValueError, "only seals"):
            SYNC.check_versions(plan, "0.8.2")
        for name in (SYNC.BASELINE_REPORT, SYNC.PREVIOUS_INPUTS_REPORT, SYNC.ENGINE_INPUTS_REPORT, "source/VERSION"):
            with self.assertRaises(ValueError):
                plan.put(name, b"forbidden")
        self.replace("source/packages/cli/script/v5-web-assets.ts", b'manifest.version !== (process.env.OPENCODE_VERSION ?? "0.8.2")')
        with self.assertRaisesRegex(ValueError, "standalone V5"):
            SYNC.check_versions(SYNC.Plan(self.root), "0.9.0")

    def test_interrupted_apply_rolls_back_and_refuses_concurrent_edit(self):
        plan = SYNC.Plan(self.root)
        for name in (SYNC.CURRENT, WEB):
            plan.put(name, plan.read(name) + b" ")
        replace = os.replace
        def interrupt(src, dst):
            if dst == self.root / WEB:
                raise OSError("fixture interruption")
            replace(src, dst)
        with mock.patch.object(SYNC.os, "replace", side_effect=interrupt), self.assertRaisesRegex(OSError, "interruption"):
            SYNC.apply(plan)
        plan.assert_unchanged()
        self.replace(WEB, plan.observed[WEB] + b"\n")
        with self.assertRaisesRegex(ValueError, "changed after planning"):
            SYNC.apply(plan)


if __name__ == "__main__":
    unittest.main()
