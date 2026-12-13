#!/usr/bin/env python3
"""Offline fixtures for the additive 0.8.2 provenance synchronizer and verifier.

Uses only disposable directories under %TEMP%/opencode. Never modifies workspace
files, never runs product builds, browsers, models, or external services.
"""
from __future__ import annotations

import copy
import importlib.util
import io
import json
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest import mock
import zipfile

ROOT = Path(__file__).resolve().parents[1]
TEMP_ROOT = Path(tempfile.gettempdir()) / "opencode"


def load(name: str, filename: str):
    spec = importlib.util.spec_from_file_location(name, ROOT / "tools" / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SYNC = load("sync_082_subject", "sync_082_provenance.py")
OLD = load("fixture_070_catalog_for_082", "test_070_provenance.py")
VERIFY = load("verify_release_082_subject", "verify_release.py")
EXPORT = load("export_082_subject", "make_source_archive.py")

INTEGRATION = SYNC.INTEGRATION
WEB = SYNC.WEB
CURRENT = SYNC.CURRENT
RECOVERY = SYNC.RECOVERY
RESOURCES = SYNC.RESOURCES
OWN = "packages/core/src/independent-fixture.ts"
BROWSER_EXT = "packages/plugin-browser/src/external/runtime.ts"
ONBOARDING_WEB = "packages/v5-web/assets/_assets/cathorizon-onboarding.js"
LEGACY_WEB = "packages/v5-web/assets/_assets/cathorizon-ascii-scenes.js"
RECOVERED_CSS = "packages/v5-web/assets/_assets/index-HTq0aDIH.css"
STUDIO_CSS = "packages/v5-web/assets/_assets/cathorizon-studio.css"
REPORT_081 = "analysis/release-0.8.1-failure-fixture.json"
VAL_081 = "analysis/version-0.8.1-validation.md"
NOTES_081 = "analysis/release-0.8.1-release-notes.md"


def encoded(data) -> bytes:
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


class Migration082Contracts(unittest.TestCase):
    def put(self, name: str, data: bytes) -> Path:
        target = self.root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return target

    def document(self, name: str):
        return json.loads((self.root / name).read_bytes())

    def record(self, name: str, reason: str = "Preserved 0.8.1 fixture identity") -> dict:
        raw = (self.root / name).read_bytes()
        public = SYNC.BASE.EXPORTER.public_report_content(name, raw, root=self.root)
        return {
            "path": name,
            "sha256": SYNC.sha(public),
            "bytes": len(public),
            "localSha256": SYNC.sha(raw),
            "localBytes": len(raw),
            "publicReportSanitized": public != raw,
            "reason": reason,
        }

    def compiled(self, version: str) -> dict:
        def entry(name: str) -> dict:
            data = (self.root / "source" / name).read_bytes()
            return {"path": name, "sha256": SYNC.sha(data), "bytes": len(data)}

        names = (
            SYNC.BASE.VERIFIER.COMPILED_SOURCE_MINIMUM
            | {
                CURRENT.removeprefix("source/"),
                WEB.removeprefix("source/"),
                OWN,
                BROWSER_EXT,
            }
        )
        web_assets = [ONBOARDING_WEB, LEGACY_WEB, RECOVERED_CSS, STUDIO_CSS]
        return {
            "schema_version": 1,
            "version": version,
            "source_root": "source",
            "engine": {"sha256": "f" * 64, "bytes": 32},
            "source_inputs": [entry(name) for name in sorted(names)],
            "web_inputs": [entry(name) for name in sorted(web_assets)],
        }

    def setUp(self) -> None:
        TEMP_ROOT.mkdir(exist_ok=True)
        temp = tempfile.TemporaryDirectory(prefix="cathorizon082-provenance-fixture-", dir=TEMP_ROOT)
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name) / "product"
        self.reference = Path(temp.name) / "reference"
        self.reference560 = OLD.reference_560_fixture(self.reference)
        for patcher in (
            mock.patch.object(
                SYNC.PREVIOUS,
                "REFERENCE_560_SEAL_SHA256",
                SYNC.sha((self.reference560 / "delivery-manifest.json").read_bytes()),
            ),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

        for name in SYNC.BASE.VERIFIER.COMPILED_SOURCE_MINIMUM:
            self.put("source/" + name, b"// Inert compiled input fixture\n")
        self.put("LICENSE", b"MIT License\n\nPermission is hereby granted, free of charge.\nTHE SOFTWARE IS PROVIDED \"AS IS\".\n")
        self.put("source/VERSION", b"0.8.1\n")
        self.put("source/bun.lock", b'{"workspaces":{"packages/plugin":{"dependencies":{"@ai-sdk/provider":"3.0.19"}}}}\n')
        self.put("source/packages/plugin/package.json", encoded({"dependencies": {"@ai-sdk/provider": "3.0.19"}}))
        self.put("source/" + OWN, b"export const fixture = 'independent own contract';\n")
        self.put("source/" + BROWSER_EXT, b"export const externalBrowserRuntime = '0.8.1-mit';\n")
        self.put("source/" + ONBOARDING_WEB, b"// 0.8.1 MIT onboarding fixture\n")
        self.put("source/" + LEGACY_WEB, b"// 0.2.0 legacy MIT web fixture\n")
        self.put("source/" + RECOVERED_CSS, b".recovered-fixture { color: inherit; }\n")
        self.put("source/" + STUDIO_CSS, b".studio-560-fixture { display: grid; }\n")

        self.put(
            CURRENT,
            encoded({
                "version": "0.8.1",
                "reference_version": "5.0.1",
                "reference_revision": "5.0.1-recovered.2",
                "hashes_synchronized": True,
                "files": [],
            }),
        )

        onb_raw = (self.root / "source" / ONBOARDING_WEB).read_bytes()
        leg_raw = (self.root / "source" / LEGACY_WEB).read_bytes()
        css_raw = (self.root / "source" / RECOVERED_CSS).read_bytes()
        stu_raw = (self.root / "source" / STUDIO_CSS).read_bytes()
        web_doc = {
            "version": "0.8.1",
            "files": [
                {
                    "path": LEGACY_WEB.removeprefix("packages/v5-web/assets/"),
                    "bytes": len(leg_raw),
                    "sha256": SYNC.sha(leg_raw),
                    "license": "MIT",
                    "origin": "cathorizon-0.2.0",
                    "transformation": "Original CatHorizon 0.2.0 web asset",
                },
                {
                    "path": ONBOARDING_WEB.removeprefix("packages/v5-web/assets/"),
                    "bytes": len(onb_raw),
                    "sha256": SYNC.sha(onb_raw),
                    **SYNC.INDEPENDENT_METADATA,
                },
                {
                    "path": STUDIO_CSS.removeprefix("packages/v5-web/assets/"),
                    "bytes": len(stu_raw),
                    "sha256": SYNC.sha(stu_raw),
                    "license": "NOASSERTION",
                    "origin": "cathorizon_adaptation_of_recovered_source",
                    "additionalReferenceVersion": "5.6.0",
                    "sourceRepresentation": "adapted_generated_web_asset_not_original_tsx",
                },
                {
                    "path": RECOVERED_CSS.removeprefix("packages/v5-web/assets/"),
                    "bytes": len(css_raw),
                    "sha256": SYNC.sha(css_raw),
                    "license": "NOASSERTION",
                    "upstreamVersion": "5.0.1",
                    "sourcePath": "raw/web-assets/_assets/index-HTq0aDIH.css",
                    "sourceSha256": SYNC.sha(css_raw),
                },
            ],
        }
        self.put(WEB, encoded(web_doc))
        self.put(RESOURCES, encoded({"version": "0.8.1", "resources": []}))
        self.put(RECOVERY, encoded({"productVersion": "0.8.1", "upstreamVersion": "5.0.1"}))

        self.put(REPORT_081, encoded({"status": "failed", "path": str(self.root / "fixture-private-path")}))
        self.tag_val_081 = b"# 0.8.1 validation pre-pub\n"
        self.tag_notes_081 = b"# 0.8.1 notes pre-pub\n"
        self.head_val_081 = b"# 0.8.1 validation post-pub\n"
        self.head_notes_081 = b"# 0.8.1 notes post-pub\n"
        self.put(VAL_081, self.head_val_081)
        self.put(NOTES_081, self.head_notes_081)

        docs_pub = encoded({
            "schema_version": 1,
            "product": "CatHorizon",
            "version": "0.8.1",
            "success": True,
            "subjects": [
                {"path": VAL_081, "sha256": SYNC.sha(self.head_val_081), "bytes": len(self.head_val_081)},
                {"path": NOTES_081, "sha256": SYNC.sha(self.head_notes_081), "bytes": len(self.head_notes_081)},
            ],
            "previous_release_subjects": [
                {"path": VAL_081, "sha256": SYNC.sha(self.tag_val_081), "bytes": len(self.tag_val_081)},
                {"path": NOTES_081, "sha256": SYNC.sha(self.tag_notes_081), "bytes": len(self.tag_notes_081)},
            ],
        })
        self.put(SYNC.PUBLISHED_DOCS_REPORT, docs_pub)
        self.docs_pub_bytes = docs_pub

        helper_shas = {}
        for helper in ("tools/sync_030_provenance.py", "tools/sync_070_provenance.py",
                       "tools/sync_080_provenance.py", "tools/sync_081_provenance.py"):
            data = f"# Inert frozen helper fixture: {helper}\n".encode("utf-8")
            self.put(helper, data)
            helper_shas[helper] = SYNC.sha(data)
        for current_tool in ("tools/sync_082_provenance.py", "tools/test_082_provenance.py", "tools/check_082_chat_ui.py"):
            self.put(current_tool, b"# Inert 0.8.2 tool fixture; never executed\n")

        self.manifest081 = encoded(self.compiled("0.8.1"))
        self.put(SYNC.PREVIOUS_INPUTS_REPORT, self.manifest081)

        own_raw = (self.root / "source" / OWN).read_bytes()
        ext_raw = (self.root / "source" / BROWSER_EXT).read_bytes()
        manual_adaptations = [
            {
                "path": OWN,
                "sha256": SYNC.sha(own_raw),
                "bytes": len(own_raw),
                "reason": "Historical independent fixture",
                **SYNC.INDEPENDENT_METADATA,
            },
            {
                "path": BROWSER_EXT,
                "sha256": SYNC.sha(ext_raw),
                "bytes": len(ext_raw),
                "reason": "New independent CatHorizon adapter for external Chromium",
                **SYNC.INDEPENDENT_METADATA,
            },
            {
                "path": ONBOARDING_WEB,
                "sha256": SYNC.sha(onb_raw),
                "bytes": len(onb_raw),
                "reason": "Independent onboarding web asset",
                **SYNC.INDEPENDENT_METADATA,
            },
            {
                "path": STUDIO_CSS,
                "sha256": SYNC.sha(stu_raw),
                "bytes": len(stu_raw),
                "reason": "5.6.0 adaptation: studio CSS fixture",
                "license": "NOASSERTION",
                "origin": "cathorizon_adaptation_of_recovered_source",
                "additionalReferenceVersion": "5.6.0",
            },
        ]
        delivery_inputs = [
            self.record(REPORT_081),
            self.record(VAL_081),
            self.record(NOTES_081),
            self.record(SYNC.PUBLISHED_DOCS_REPORT),
            self.record("tools/sync_030_provenance.py"),
            self.record("tools/sync_070_provenance.py"),
            self.record("tools/sync_080_provenance.py"),
            self.record("tools/sync_081_provenance.py"),
            self.record(SYNC.PREVIOUS_INPUTS_REPORT),
        ]
        self.put(
            INTEGRATION,
            encoded({
                "version": "0.8.1",
                "upstreamVersion": "5.0.1",
                "buildRevision": "081-fixture-final",
                "sourceArchive": {"compiledInputManifest": SYNC.PREVIOUS_INPUTS_REPORT, "requiredInputFiles": 0},
                "previousProductRelease": {"version": "0.8.0", "compiledInputManifestSha256": "a" * 64},
                "historicalProductReleases": [{"version": "0.7.0"}],
                "sourceModules": [{"path": OWN, "license": "NOASSERTION", "origin": "stored_source_text_fixture"}],
                "manualAdaptations": manual_adaptations,
                "independentSources": {
                    "root": "packages/plugin-browser/src/external",
                    "license": "MIT",
                    "licenseFile": "LICENSE",
                    "files": [BROWSER_EXT],
                },
                "deliveryInputs": delivery_inputs,
            }),
        )
        integration_bytes = (self.root / INTEGRATION).read_bytes()
        self.tag_integration_bytes = integration_bytes.replace(b"081-fixture-final", b"081-fixture-tag00")

        baseline = encoded({
            "schema_version": 1,
            "product": "CatHorizon",
            "version": "0.8.2",
            "previous_product_version": "0.8.1",
            "published_documentation_commit": SYNC.BASELINE_DOCUMENTATION_COMMIT,
            "published_tag_commit": SYNC.BASELINE_TAG_COMMIT,
            "published_docs_receipt": {
                "path": SYNC.PUBLISHED_DOCS_REPORT,
                "sha256": SYNC.sha(docs_pub),
                "bytes": len(docs_pub),
                "git_blob": "c" * 40,
            },
            "previous_integration": {
                "path": INTEGRATION,
                "sha256": SYNC.sha(integration_bytes),
                "bytes": len(integration_bytes),
                "git_blob": "b" * 40,
            },
            "tag_integration": {
                "path": INTEGRATION,
                "sha256": SYNC.sha(self.tag_integration_bytes),
                "bytes": len(self.tag_integration_bytes),
                "git_blob": "d" * 40,
            },
            "previous_compiled_manifest_sha256": SYNC.sha(self.manifest081),
            "previous_manual_adaptations_mit": [
                row for row in manual_adaptations if row.get("license") == "MIT"
            ],
            "previous_web_mit": [
                row for row in web_doc["files"] if row.get("license") == "MIT"
            ],
            "deliveryInputs": copy.deepcopy(delivery_inputs),
        })
        self.put(SYNC.BASELINE_REPORT, baseline)

        for patcher in (
            mock.patch.object(SYNC, "PREVIOUS_INPUTS_SHA256", SYNC.sha(self.manifest081)),
            mock.patch.object(SYNC, "PUBLISHED_DOCS_SHA256", SYNC.sha(docs_pub)),
            mock.patch.object(SYNC, "BASELINE_SHA256", SYNC.sha(baseline)),
            mock.patch.dict(SYNC.FROZEN_HELPERS, helper_shas, clear=True),
            mock.patch.dict(
                SYNC.BASE.DELIVERY_INPUTS,
                {
                    SYNC.BASELINE_REPORT: "Fixture 0.8.1 baseline",
                    "tools/sync_082_provenance.py": "Current fixture tool",
                    "tools/test_082_provenance.py": "Current fixture tests",
                    "tools/check_082_chat_ui.py": "Current fixture chat UI check",
                },
                clear=True,
            ),
            mock.patch.dict(
                SYNC.BASE.OPTIONAL_EVIDENCE,
                {
                    "analysis/release-0.8.2-release-notes.md": "Optional current notes",
                    "analysis/version-0.8.2-validation.md": "Optional current validation",
                },
                clear=True,
            ),
        ):
            patcher.start()
            self.addCleanup(patcher.stop)

        self.versions("0.8.2")

    def versions(self, version: str) -> None:
        self.put("source/VERSION", (version + "\n").encode())
        for crate in ("desktop", "installer"):
            for extension in ("toml", "lock"):
                self.put(
                    f"native/{crate}/Cargo.{extension}",
                    f'name = "cathorizon-{crate}"\nversion = "{version}"\n'.encode(),
                )
        for name in ("tools/build_source.ps1", "tools/build_release.ps1"):
            self.put(name, f"[string]$Version = '{version}'\n".encode())
        self.put(
            "source/packages/cli/script/v5-web-assets.ts",
            f'if (manifest.version !== (process.env.OPENCODE_VERSION ?? "{version}")) throw Error();\n'.encode(),
        )

    def tiny_collector(self, root, reference, version, revision, registrations):
        """Stub only the 1517-module disk collector; exercise real sync_030 browser overwrite & outer 070/082 guards."""
        plan = SYNC.Plan(root)
        SYNC.check_versions(plan, version)
        for name, field in ((CURRENT, "version"), (RESOURCES, "version"), (RECOVERY, "productVersion")):
            doc = plan.document(name)
            doc[field] = version
            plan.put_json(name, doc)

        web = plan.document(WEB)
        web["version"] = version
        for row in web["files"]:
            data = plan.read("source/packages/v5-web/assets/" + row["path"])
            row["sha256"] = SYNC.sha(data)
            row["bytes"] = len(data)
        plan.put_json(WEB, web)

        doc = plan.document(INTEGRATION)
        adaptations = {row["path"]: dict(row) for row in doc["manualAdaptations"]}
        # Reproduce sync_030:471 behavior faithfully: recreate external browser row from scratch.
        for path in SYNC.BASE.independent_browser_files(root):
            adaptations[path] = {
                "path": path,
                "origin": "independent_cathorizon_implementation",
                "license": "MIT",
                "licenseFile": "LICENSE",
                "reason": "Default sync_030 external Chromium adapter reason",
            }
        for item in registrations:
            name = item["path"].removeprefix("source/")
            adaptations[name] = {**adaptations.get(name, {}), "path": name, "reason": item["reason"]}
            if SYNC.INDEPENDENT_METADATA.keys() <= item.keys():
                adaptations[name].update(SYNC.INDEPENDENT_METADATA)
        for row in adaptations.values():
            data = plan.read("source/" + row["path"])
            row["sha256"] = SYNC.sha(data)
            row["bytes"] = len(data)
        doc.update(
            version=version,
            buildRevision=revision,
            manualAdaptations=sorted(adaptations.values(), key=lambda r: r["path"]),
            currentIntegrationSha256=SYNC.sha(plan.effective(CURRENT)),
            deliveryInputs=SYNC.BASE.delivery_records(plan),
        )
        plan.put_json(INTEGRATION, doc)
        return plan, {"ok": True, "required_inputs": 0, "dependency_alignment": SYNC.BASE.dependency_alignment(plan)}

    def seal_fixture(self, revision: str = "082-fixture-1", registrations: list[dict] | None = None):
        regs = registrations or []
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector), \
             mock.patch.object(SYNC.PREVIOUS.PREVIOUS.PREVIOUS, "registration_metadata", return_value={}):
            plan, report = SYNC.build_plan(
                self.root, self.reference, "0.8.2", revision, regs, new_reference=self.reference560
            )
        backup = SYNC.apply(plan)
        self.put(SYNC.ENGINE_INPUTS_REPORT, encoded(self.compiled("0.8.2")))
        return plan, report, backup

    def proof(self, name: str, version: str, *, report_name: str | None = None, basis: str | None = None) -> dict:
        source = (self.root / "source" / name).read_bytes()
        path = report_name or f"analysis/release-{version}-authorship-fixture.json"
        raw = encoded({
            "schema_version": 1,
            "records": [{
                "path": name,
                "sha256": SYNC.sha(source),
                "bytes": len(source),
                **SYNC.INDEPENDENT_METADATA,
                "sourceRepresentation": "independently_authored_source",
                "recoveredCodeCopied": False,
                "basis": basis if basis is not None else "Inert fixture authored against a contract without recovered code.",
            }],
        })
        self.put(path, raw)
        return {"path": path, "sha256": SYNC.sha(raw), "bytes": len(raw)}

    # 1
    def test_snapshot_and_outer_dry_plan_are_additive_and_idempotent(self):
        before = (self.root / INTEGRATION).read_bytes()
        historical = self.document(INTEGRATION)
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector):
            plan, report = SYNC.build_plan(
                self.root, self.reference, "0.8.2", "082-fixture-1", [], new_reference=self.reference560
            )
        self.assertEqual((self.root / INTEGRATION).read_bytes(), before)
        self.assertEqual(len(plan.writes), 5)
        planned = json.loads(plan.effective(INTEGRATION))
        self.assertEqual(planned["previousProductRelease"]["version"], "0.8.1")
        self.assertEqual(planned["previousProductRelease"]["integrationSha256"], SYNC.sha(before))
        self.assertEqual(planned["previousProductRelease"]["compiledInputManifestSha256"], SYNC.sha(self.manifest081))
        self.assertEqual(planned["sourceArchive"]["compiledInputManifest"], SYNC.ENGINE_INPUTS_REPORT)
        self.assertIn(historical["previousProductRelease"], planned["historicalProductReleases"])
        self.assertEqual(report["previous_product_version"], "0.8.1")
        backup = SYNC.apply(plan)
        self.assertTrue(backup.startswith("analysis/provenance-0.8.2-preimage-"))
        self.assertTrue((self.root / backup / "preimages.json").is_file())
        self.assertEqual((self.root / backup / INTEGRATION).read_bytes(), before)
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector):
            repeat, _ = SYNC.build_plan(
                self.root, self.reference, "0.8.2", "082-fixture-1", [], new_reference=self.reference560
            )
        self.assertEqual(repeat.writes, {})
        # Re-seal on an already-0.8.2 tree with a new buildRevision keeps the immutable 0.8.1 snapshot.
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector):
            reseal, _ = SYNC.build_plan(
                self.root, self.reference, "0.8.2", "082-fixture-2", [], new_reference=self.reference560
            )
        resealed = json.loads(reseal.effective(INTEGRATION))
        self.assertEqual(resealed["buildRevision"], "082-fixture-2")
        self.assertEqual(resealed["previousProductRelease"]["integrationSha256"], SYNC.sha(before))
        self.assertEqual((self.root / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes(), self.manifest081)

    # 2
    def test_changed_081_report_or_sync081_stops_full_and_delivery_before_collectors(self):
        for target, mutation in (
            (REPORT_081, (self.root / REPORT_081).read_bytes().replace(b"failed", b"passed")),
            ("tools/sync_081_provenance.py", b"# tampered sync_081\n"),
        ):
            original = (self.root / target).read_bytes()
            self.put(target, mutation)
            try:
                with mock.patch.object(SYNC.PREVIOUS.PREVIOUS, "build_plan") as full, \
                     mock.patch.object(SYNC.BASE, "delivery_plan") as delivery:
                    for mode in ("full", "delivery"):
                        with self.subTest(target=target, mode=mode), \
                             self.assertRaisesRegex(ValueError, "Historical delivery input changed|Frozen historical helper"):
                            if mode == "full":
                                SYNC.build_plan(self.root, self.reference, "0.8.2", "082-fixture-1", [], new_reference=self.reference560)
                            else:
                                SYNC.delivery_plan(self.root, "0.8.2", None, self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560)
                    full.assert_not_called()
                    delivery.assert_not_called()
            finally:
                self.put(target, original)

    # 3
    def test_sanitized_historical_report_keeps_original_record(self):
        old = next(r for r in self.document(INTEGRATION)["deliveryInputs"] if r["path"] == REPORT_081)
        public = SYNC.BASE.EXPORTER.public_report_content(REPORT_081, (self.root / REPORT_081).read_bytes(), root=self.root)
        self.put(REPORT_081, public)
        rows = {row["path"]: row for row in SYNC.BASE.delivery_records(SYNC.Plan(self.root))}
        self.assertEqual(rows[REPORT_081], old)
        self.assertEqual(json.loads(public)["status"], "failed")

    # 4
    def test_receipt_and_mutable_history_row_rewritten_together_are_refused(self):
        self.put(REPORT_081, (self.root / REPORT_081).read_bytes().replace(b"failed", b"passed"))
        doc = self.document(INTEGRATION)
        doc["deliveryInputs"][0] = self.record(REPORT_081)
        self.put(INTEGRATION, encoded(doc))
        with self.assertRaisesRegex(ValueError, "baseline"):
            SYNC.Plan(self.root)
        baseline = self.document(SYNC.BASELINE_REPORT)
        baseline["deliveryInputs"][0] = self.record(REPORT_081)
        self.put(SYNC.BASELINE_REPORT, encoded(baseline))
        with self.assertRaisesRegex(ValueError, "baseline identity differs"):
            SYNC.Plan(self.root)

    # 5
    def test_missing_added_and_metadata_changed_historical_rows_are_refused(self):
        original = (self.root / INTEGRATION).read_bytes()
        extra = "analysis/release-0.8.1-invented-fixture.json"
        self.put(extra, b'{"status":"invented 081 history"}\n')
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
                    doc["deliveryInputs"][0]["path"] = REPORT_081.replace("failure", "FAILURE")
                elif mutation == "metadata_type":
                    doc["deliveryInputs"][0]["publicReportSanitized"] = int(doc["deliveryInputs"][0]["publicReportSanitized"])
                else:
                    doc["deliveryInputs"][0]["operatorAddedField"] = "Unproven metadata"
                self.put(INTEGRATION, encoded(doc))
                with self.assertRaisesRegex(ValueError, "baseline"):
                    SYNC.Plan(self.root)
        self.put(INTEGRATION, original)
        shared = "tools/verify_release.py"
        current = "analysis/release-0.8.2-current-fixture.json"
        self.put(shared, b"# Shared verifier v1\n")
        self.put(current, b'{"status":"current 082 evidence"}\n')
        doc = json.loads(original)
        doc["deliveryInputs"].extend([self.record(shared), self.record(current)])
        self.put(INTEGRATION, encoded(doc))
        plan = SYNC.Plan(self.root)
        self.put(shared, b"# Shared verifier v2 evolved\n")
        self.assertEqual(SYNC.Plan(self.root).writes, {})
        with self.assertRaisesRegex(ValueError, "baseline cannot be rewritten"):
            plan.put(SYNC.BASELINE_REPORT, (self.root / SYNC.BASELINE_REPORT).read_bytes() + b" ")
        with self.assertRaisesRegex(ValueError, "Write outside the five versioned inventories"):
            plan.put("tools/verify_release.py", b"# forbidden write\n")

    # 6
    def test_only_current_082_root_evidence_is_selected_atomically(self):
        good_json = "analysis/release-0.8.2-fixture-evidence.json"
        good_val = "analysis/version-0.8.2-validation.md"
        good_tool = "tools/check_082_extra_fixture.py"
        before = dict(SYNC.BASE.DELIVERY_INPUTS)
        for invalid in (
            REPORT_081,
            SYNC.ENGINE_INPUTS_REPORT,
            "analysis/release-0.8.2-team.json",
            "analysis/private.json",
            "analysis/release-0.8.2-nested/result.json",
            "tools/check_081_old.py",
        ):
            with self.subTest(path=invalid), self.assertRaises(ValueError):
                SYNC.include_evidence([good_json, invalid])
            self.assertEqual(SYNC.BASE.DELIVERY_INPUTS, before)
        self.put(good_json, b'{"success":false}\n')
        self.put(good_val, b"# 0.8.2 validation\n")
        self.put(good_tool, b"# 0.8.2 extra check\n")
        self.put("analysis/release-0.8.2-release-notes.md", b"# 0.8.2 notes\n")
        SYNC.include_evidence([good_json, good_val, good_tool])
        # Also verify an existing 0.8.2 deliveryInputs row preserves its reason without "Historical evidence:" prefix.
        existing_082 = "analysis/release-0.8.2-custom-authorship.json"
        self.put(existing_082, b'{"schema_version":1}\n')
        doc = self.document(INTEGRATION)
        doc["deliveryInputs"].append(self.record(existing_082, reason="Exact-source independent authorship evidence"))
        self.put(INTEGRATION, encoded(doc))
        rows = {row["path"]: row for row in SYNC.BASE.delivery_records(SYNC.Plan(self.root))}
        self.assertIn(good_json, rows)
        self.assertIn(good_val, rows)
        self.assertIn(good_tool, rows)
        self.assertIn("analysis/release-0.8.2-release-notes.md", rows)
        self.assertEqual(rows[existing_082]["reason"], "Exact-source independent authorship evidence")

    # 7
    def test_actual_delivery_guard_preserves_captured_inputs_and_is_idempotent(self):
        self.seal_fixture()
        plan, report = SYNC.delivery_plan(
            self.root, "0.8.2", "082-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560
        )
        self.assertTrue(set(plan.writes) <= {INTEGRATION})
        self.assertEqual(report["compiled_input_manifest"], SYNC.ENGINE_INPUTS_REPORT)
        SYNC.apply(plan)
        repeat, _ = SYNC.delivery_plan(
            self.root, "0.8.2", "082-fixture-1", self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560
        )
        self.assertEqual(repeat.writes, {})
        version_path = self.root / "source/VERSION"
        version_path.write_bytes(b"0.8.3\n")
        with self.assertRaisesRegex(ValueError, "rebuild required"):
            SYNC.delivery_plan(self.root, "0.8.2", None, self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560)
        version_path.write_bytes(b"0.8.2\n")
        with self.assertRaises(ValueError):
            SYNC.delivery_plan(self.root, "0.8.2", None, self.root / SYNC.PREVIOUS_INPUTS_REPORT, new_reference=self.reference560)
        with self.assertRaisesRegex(ValueError, "cannot be rewritten"):
            SYNC.Plan(self.root).put(SYNC.ENGINE_INPUTS_REPORT, b"{}\n")

    # 8
    def test_versions_and_v5_fallback_082_checked_without_writing(self):
        plan = SYNC.Plan(self.root)
        SYNC.check_versions(plan, "0.8.2")
        with self.assertRaisesRegex(ValueError, "only seals"):
            SYNC.check_versions(plan, "0.8.1")
        self.put("source/packages/cli/script/v5-web-assets.ts", b'if (manifest.version !== (process.env.OPENCODE_VERSION ?? "0.8.1")) throw Error();\n')
        with self.assertRaisesRegex(ValueError, "standalone V5"):
            SYNC.check_versions(SYNC.Plan(self.root), "0.8.2")
        self.versions("0.8.2")
        self.put("native/desktop/Cargo.toml", b'name = "cathorizon-desktop"\nversion = "0.8.1"\n')
        with self.assertRaisesRegex(ValueError, "Finalize product version 0.8.2"):
            SYNC.check_versions(SYNC.Plan(self.root), "0.8.2")
        self.assertEqual(plan.writes, {})

    # 9 (Regression for sync_030:471 + packages/plugin-browser/src/external/runtime.ts)
    def test_browser_external_mit_edit_and_sync030_471_idempotence_fix(self):
        # First seal unedited runtime.ts -> inherits 0.8.1 MIT without requiring 0.8.2 receipt.
        self.seal_fixture()
        # Now edit packages/plugin-browser/src/external/runtime.ts while inventories are ALREADY 0.8.2.
        self.put("source/" + BROWSER_EXT, b"export const externalBrowserRuntime = '0.8.2-mit-fix';\n")
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector), \
             self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.build_plan(self.root, self.reference, "0.8.2", "082-fixture-2", [], new_reference=self.reference560)

        proof = self.proof(BROWSER_EXT, "0.8.2", report_name="analysis/release-0.8.2-browser-authorship.json")
        custom_reason = "0.8.2 external browser runtime hardening (MIT)"
        registration = {
            "path": BROWSER_EXT,
            "reason": custom_reason,
            **SYNC.INDEPENDENT_METADATA,
            "authorshipEvidence": proof,
        }
        plan, _, _ = self.seal_fixture("082-fixture-2", [registration])
        integ = self.document(INTEGRATION)
        ext_row = next(r for r in integ["manualAdaptations"] if r["path"] == BROWSER_EXT)
        self.assertEqual(ext_row["license"], "MIT")
        self.assertEqual(ext_row["reason"], custom_reason)
        self.assertEqual(ext_row["authorshipEvidence"]["path"], proof["path"])
        self.assertIn(proof["path"], {r["path"] for r in integ["deliveryInputs"]})

        # Critical idempotence check WITHOUT --register-adaptations-from (sync_030:471 wipes & sync_082 restores!).
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector):
            repeat, _ = SYNC.build_plan(
                self.root, self.reference, "0.8.2", "082-fixture-2", [], new_reference=self.reference560
            )
        self.assertEqual(repeat.writes, {})

        # Delivery-only also passes cleanly on the sealed 0.8.2 tree and is idempotent.
        dplan, _ = SYNC.delivery_plan(
            self.root, "0.8.2", "082-fixture-2", self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560
        )
        self.assertTrue(set(dplan.writes) <= {INTEGRATION})
        SYNC.apply(dplan)
        drepeat, _ = SYNC.delivery_plan(
            self.root, "0.8.2", "082-fixture-2", self.root / SYNC.ENGINE_INPUTS_REPORT, new_reference=self.reference560
        )
        self.assertEqual(drepeat.writes, {})

        # Editing runtime.ts again without refreshing the 0.8.2 receipt must be refused.
        self.put("source/" + BROWSER_EXT, b"export const externalBrowserRuntime = '0.8.2-unproven-second-edit';\n")
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector), \
             self.assertRaisesRegex(ValueError, "evidence conflicts"):
            SYNC.build_plan(self.root, self.reference, "0.8.2", "082-fixture-2", [], new_reference=self.reference560)

    # 10 (cathorizon-onboarding.js MIT web asset + legacy 0.2.0 MIT web asset)
    def test_edited_mit_web_asset_onboarding_and_legacy_web_require_082_proof(self):
        # Unedited onboarding inherits cleanly.
        self.seal_fixture()
        # Edit cathorizon-onboarding.js WITHOUT proof (and even tamper live v5-web/provenance.json hash).
        new_onb = b"// 0.8.2 updated MIT onboarding experience\n"
        self.put("source/" + ONBOARDING_WEB, new_onb)
        web = self.document(WEB)
        for row in web["files"]:
            if row["path"] == ONBOARDING_WEB.removeprefix("packages/v5-web/assets/"):
                row["sha256"], row["bytes"] = SYNC.sha(new_onb), len(new_onb)
        self.put(WEB, encoded(web))
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_web_origins(
                SYNC.Plan(self.root), web, SYNC.reference_560_catalog(self.reference560), []
            )

        # Registering cathorizon-onboarding.js WITH exact 0.8.2 authorshipEvidence succeeds and is idempotent.
        proof = self.proof(ONBOARDING_WEB, "0.8.2", report_name="analysis/release-0.8.2-ui-authorship.json")
        reg = {
            "path": ONBOARDING_WEB,
            "reason": "0.8.2 onboarding accessibility and layout fix",
            **SYNC.INDEPENDENT_METADATA,
            "authorshipEvidence": proof,
        }
        self.seal_fixture("082-fixture-2", [reg])
        integ = self.document(INTEGRATION)
        web_after = self.document(WEB)
        ma_row = next(r for r in integ["manualAdaptations"] if r["path"] == ONBOARDING_WEB)
        web_row = next(r for r in web_after["files"] if r["path"] == ONBOARDING_WEB.removeprefix("packages/v5-web/assets/"))
        self.assertEqual(ma_row["authorshipEvidence"]["path"], proof["path"])
        self.assertEqual(web_row["authorshipEvidence"]["path"], proof["path"])
        with mock.patch.object(SYNC.BASE, "build_plan", side_effect=self.tiny_collector):
            repeat, _ = SYNC.build_plan(
                self.root, self.reference, "0.8.2", "082-fixture-2", [], new_reference=self.reference560
            )
        self.assertEqual(repeat.writes, {})

        # Editing legacy cathorizon-0.2.0 MIT web asset without 0.8.2 proof is refused.
        new_leg = b"// tampered legacy MIT web asset\n"
        self.put("source/" + LEGACY_WEB, new_leg)
        web_tampered = self.document(WEB)
        for row in web_tampered["files"]:
            if row["path"] == LEGACY_WEB.removeprefix("packages/v5-web/assets/"):
                row["sha256"], row["bytes"] = SYNC.sha(new_leg), len(new_leg)
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_web_origins(
                SYNC.Plan(self.root), web_tampered, SYNC.reference_560_catalog(self.reference560), []
            )

    # 11
    def test_new_independent_test_and_source_registration_needs_082_proof_and_exports_identity(self):
        name = "packages/server/test/new-082-fixture.test.ts"
        data = b"// New independent 0.8.2 test fixture; never executed\n"
        self.put("source/" + name, data)
        doc = self.document(INTEGRATION)
        doc["manualAdaptations"].append({
            "path": name,
            "bytes": len(data),
            "sha256": SYNC.sha(data),
            "reason": "New 0.8.2 independent test",
            **SYNC.INDEPENDENT_METADATA,
        })
        registration = {"path": name, "reason": "New 0.8.2 independent test", **SYNC.INDEPENDENT_METADATA}
        catalog = SYNC.reference_560_catalog(self.reference560)
        with self.assertRaisesRegex(ValueError, "authorship evidence required"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), copy.deepcopy(doc), catalog, [registration])
        proof = self.proof(name, "0.8.2")
        registration["authorshipEvidence"] = proof
        planned = copy.deepcopy(doc)
        selected = SYNC.protect_560_origins(SYNC.Plan(self.root), planned, catalog, [registration])
        row = next(r for r in planned["manualAdaptations"] if r["path"] == name)
        self.assertEqual(selected, {proof["path"]})
        self.assertEqual(row["license"], "MIT")
        self.assertEqual(row["authorshipEvidence"]["sha256"], proof["sha256"])
        self.put("source/" + name, b"X" * len(data))
        with self.assertRaisesRegex(ValueError, "evidence conflicts"):
            SYNC.protect_560_origins(SYNC.Plan(self.root), copy.deepcopy(doc), catalog, [registration])

    # 12
    def test_authorship_refuses_team_manifest_baseline_duplicates_and_wrong_report_hash(self):
        proof = self.proof(OWN, "0.8.2")
        source = (self.root / "source" / OWN).read_bytes()
        for bad_name in (SYNC.ENGINE_INPUTS_REPORT, "analysis/release-0.8.2-team.json", SYNC.BASELINE_REPORT):
            if bad_name != SYNC.BASELINE_REPORT:
                self.put(bad_name, (self.root / proof["path"]).read_bytes())
            with self.subTest(path=bad_name), self.assertRaisesRegex(ValueError, "public versioned root"):
                SYNC.authorship_evidence(SYNC.Plan(self.root), OWN, source, {**proof, "path": bad_name})
        with self.assertRaisesRegex(ValueError, "hash differs"):
            SYNC.authorship_evidence(SYNC.Plan(self.root), OWN, source, {**proof, "sha256": "a" * 64})
        doc = self.document(proof["path"])
        doc["records"].append(dict(doc["records"][0]))
        raw = encoded(doc)
        self.put(proof["path"], raw)
        with self.assertRaisesRegex(ValueError, "one exact source record"):
            SYNC.authorship_evidence(SYNC.Plan(self.root), OWN, source, {**proof, "sha256": SYNC.sha(raw)})
        # Historical 0.8.0 proof cannot authorize edited bytes in 0.8.2.
        self.put("source/" + OWN, b"export const fixture = 'edited in 0.8.2';\n")
        old_proof = self.proof(OWN, "0.8.0")
        with self.assertRaisesRegex(ValueError, "requires exact 0.8.2"):
            SYNC.authorship_evidence(SYNC.Plan(self.root), OWN, (self.root / "source" / OWN).read_bytes(), old_proof)

    # 13
    def test_recovered_module_and_web_assets_keep_noassertion_precedence(self):
        catalog = SYNC.reference_560_catalog(self.reference560)
        # 5.6.0 copied bytes and derived reason must retain NOASSERTION and reject MIT.
        copied_data = (self.reference560 / "raw/generated-js/reference-fixture.js").read_bytes()
        self.put("source/" + OWN, copied_data)
        for reason in ("Renamed copied fixture", "5.6.0 adaptation: derived fixture"):
            planned = self.document(INTEGRATION)
            planned["manualAdaptations"][0]["reason"] = reason
            with self.subTest(reason=reason), self.assertRaisesRegex(ValueError, "Cannot reclassify"):
                SYNC.protect_560_origins(
                    SYNC.Plan(self.root), planned, catalog, [{"path": OWN, **SYNC.INDEPENDENT_METADATA}]
                )
            SYNC.protect_560_origins(SYNC.Plan(self.root), planned, catalog, [])
            self.assertEqual(planned["manualAdaptations"][0]["license"], "NOASSERTION")
            self.assertEqual(planned["manualAdaptations"][0]["additionalReferenceVersion"], "5.6.0")

        # Newly adapted recovered web asset (_assets/index-HTq0aDIH.css) receives NOASSERTION + adapted metadata.
        self.put("source/" + OWN, b"export const fixture = 'independent own contract';\n")
        new_css = b".recovered-fixture { color: var(--cat-fg); }\n"
        self.put("source/" + RECOVERED_CSS, new_css)
        planned = self.document(INTEGRATION)
        planned["manualAdaptations"].append({
            "path": RECOVERED_CSS,
            "sha256": SYNC.sha(new_css),
            "bytes": len(new_css),
            "reason": "0.8.2 layout CSS fix",
            "license": "NOASSERTION",
        })
        SYNC.protect_560_origins(
            SYNC.Plan(self.root), planned, catalog, [{"path": RECOVERED_CSS, "reason": "0.8.2 layout CSS fix"}]
        )
        css_row = next(r for r in planned["manualAdaptations"] if r["path"] == RECOVERED_CSS)
        self.assertEqual(css_row["license"], "NOASSERTION")
        self.assertEqual(css_row["origin"], "cathorizon_adaptation_of_recovered_source")
        self.assertEqual(css_row["sourceRepresentation"], "adapted_generated_web_asset_not_original_tsx")

        # cathorizon-studio.css (adapted from 5.6.0) cannot be reclassified to MIT.
        planned_studio = self.document(INTEGRATION)
        with self.assertRaisesRegex(ValueError, "Cannot reclassify"):
            SYNC.protect_560_origins(
                SYNC.Plan(self.root),
                planned_studio,
                catalog,
                [{"path": STUDIO_CSS, "reason": "5.6.0 adaptation: studio", **SYNC.INDEPENDENT_METADATA}],
            )

    # 14 (private import independence, reference seal & local github/.git cross-check)
    def test_080_and_081_private_import_git_crosscheck_and_reference_seal(self):
        old_080 = load("unmodified_080_contract_for_082", "sync_080_provenance.py")
        old_081 = load("unmodified_081_contract_for_082", "sync_081_provenance.py")
        self.assertEqual(old_080.VERSION, "0.8.0")
        self.assertEqual(old_081.VERSION, "0.8.1")
        self.assertEqual(SYNC.VERSION, "0.8.2")
        self.assertTrue(SYNC.historical_delivery_path(REPORT_081))
        self.assertTrue(SYNC.historical_delivery_path("tools/sync_081_provenance.py"))
        self.assertFalse(SYNC.historical_delivery_path("tools/sync_082_provenance.py"))
        self.assertFalse(SYNC.historical_delivery_path("tools/test_082_provenance.py"))

        # Test github/.git cross-verification path using a disposable local git repo.
        gh = self.root / "github"
        gh.mkdir()
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith("GIT_")}
        env.update({
            "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_AUTHOR_NAME": "Fixture",
            "GIT_AUTHOR_EMAIL": "fixture@local",
            "GIT_COMMITTER_NAME": "Fixture",
            "GIT_COMMITTER_EMAIL": "fixture@local",
        })

        def git(*args: str) -> str:
            return subprocess.run(
                ["git", "-C", str(gh), *args], env=env, capture_output=True, text=True, check=True
            ).stdout.strip()

        git("init", "-q")
        for rel, data in (
            (INTEGRATION, self.tag_integration_bytes),
            (VAL_081, self.tag_val_081),
            (NOTES_081, self.tag_notes_081),
        ):
            p = gh / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(data)
        git("add", ".")
        git("commit", "-q", "-m", "v0.8.1 tag fixture")
        tag_commit = git("rev-parse", "HEAD")

        for rel, data in (
            (INTEGRATION, (self.root / INTEGRATION).read_bytes()),
            (VAL_081, self.head_val_081),
            (NOTES_081, self.head_notes_081),
            (SYNC.PUBLISHED_DOCS_REPORT, self.docs_pub_bytes),
        ):
            p = gh / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(data)
        git("add", ".")
        git("commit", "-q", "-m", "0.8.1 docs post-pub fixture")
        docs_commit = git("rev-parse", "HEAD")

        baseline_doc = self.document(SYNC.BASELINE_REPORT)
        baseline_doc["published_tag_commit"] = tag_commit
        baseline_doc["published_documentation_commit"] = docs_commit
        baseline_raw = encoded(baseline_doc)
        self.put(SYNC.BASELINE_REPORT, baseline_raw)
        with mock.patch.object(SYNC, "BASELINE_TAG_COMMIT", tag_commit), \
             mock.patch.object(SYNC, "BASELINE_DOCUMENTATION_COMMIT", docs_commit), \
             mock.patch.object(SYNC, "BASELINE_SHA256", SYNC.sha(baseline_raw)):
            plan = SYNC.Plan(self.root)
            self.assertTrue(plan.git_cross_verified)
            # Tampering tag blob expectation must fail git cross-check.
            tampered = copy.deepcopy(baseline_doc)
            tampered["tag_integration"]["sha256"] = "0" * 64
            tampered_raw = encoded(tampered)
            self.put(SYNC.BASELINE_REPORT, tampered_raw)
            with mock.patch.object(SYNC, "BASELINE_SHA256", SYNC.sha(tampered_raw)), \
                 self.assertRaisesRegex(ValueError, "Git tag v0.8.1 integration blob differs"):
                SYNC.Plan(self.root)

        seal = self.reference560 / "delivery-manifest.json"
        seal.write_bytes(seal.read_bytes() + b" ")
        with self.assertRaisesRegex(ValueError, "reference seal differs"):
            SYNC.reference_560_catalog(self.reference560)

    # 15 (verify_release.py 0.8.0/0.8.1/0.8.2 sync tool checks + resources.json version check)
    def test_verify_release_requires_080_081_082_sync_tools_and_resources_version(self):
        def make_source_zip(version: str, *, omit_delivery: set[str] | None = None, resources_version: str | None = None):
            omit_delivery = omit_delivery or set()
            files: dict[str, bytes] = {}
            for name in VERIFY.SOURCE_REQUIRED | SYNC.BASE.FIXED_INPUTS | {"LICENSE"}:
                files[name] = b"Synthetic required input\n"
            for name in VERIFY.COMPILED_SOURCE_MINIMUM:
                files["source/" + name] = b"Synthetic compiled input\n"
            files["source/VERSION"] = (version + "\n").encode("utf-8")

            # 1517 modules + 22 resources + 2 deps
            modules = [
                "packages/plugin-browser/src/connection.ts",
                "packages/plugin-browser/src/tools.ts",
                "packages/cli/src/services/update-preflight.tsx",
            ] + [f"packages/core/src/mod-{i:04d}.ts" for i in range(1514)]
            resources_list = [f"packages/core/src/res-{i:02d}.txt" for i in range(22)]
            ci_rows, src_modules, prov_changes, res_rows = [], [], [], []
            for m in modules:
                data = b"// recovered module fixture\n"
                files["source/" + m] = data
                h = SYNC.sha(data)
                ci_rows.append({
                    "path": m, "origin": SYNC.BASE.MODULE_ORIGIN, "upstreamVersion": "5.0.1",
                    "license": "NOASSERTION", "final_sha256": h, "final_bytes": len(data),
                })
                src_modules.append({"path": m, "finalSha256": h, "bytes": len(data), "license": "NOASSERTION"})
                prov_changes.append({"path": m, "finalSha256": h})
            for r in resources_list:
                data = b"resource fixture\n"
                files["source/" + r] = data
                h = SYNC.sha(data)
                ci_rows.append({
                    "path": r, "origin": SYNC.BASE.RESOURCE_ORIGIN, "upstreamVersion": "5.0.1",
                    "license": "NOASSERTION", "final_sha256": h, "final_bytes": len(data),
                })
                res_rows.append({"path": r, "sha256": h, "bytes": len(data), "license": "NOASSERTION"})
            for dep in ("bun.lock", "packages/plugin/package.json"):
                data = b"{}\n"
                files["source/" + dep] = data
                ci_rows.append({
                    "path": dep, "origin": "reconciled_frozen_dependency_input", "upstreamVersion": "5.0.1",
                    "final_sha256": SYNC.sha(data), "final_bytes": len(data),
                })

            ext_name = "packages/plugin-browser/src/external/runtime.ts"
            ext_data = b"// MIT browser external fixture\n"
            files["source/" + ext_name] = ext_data
            files["source/packages/plugin-browser/README.md"] = b"# Browser\n"

            web_asset = "_assets/index.js"
            web_data = b"// web asset\n"
            files["source/packages/v5-web/assets/" + web_asset] = web_data

            ci_bytes = encoded({
                "schema_version": 1, "version": version, "reference_version": "5.0.1",
                "reference_revision": "5.0.1-recovered.2", "upstreamVersion": "5.0.1",
                "hashes_synchronized": True, "files": ci_rows,
            })
            files["source/packages/v5-recovery/current-integration.json"] = ci_bytes
            files["source/packages/v5-recovery/provenance.json"] = encoded({
                "productVersion": version, "upstreamVersion": "5.0.1", "changes": prov_changes,
            })
            files["source/packages/v5-recovery/resources.json"] = encoded({
                "version": resources_version or version, "upstreamVersion": "5.0.1", "resources": res_rows,
            })
            files["source/packages/v5-web/provenance.json"] = encoded({
                "version": version, "upstreamVersion": "5.0.1",
                "files": [{"path": web_asset, "sha256": SYNC.sha(web_data), "bytes": len(web_data), "license": "NOASSERTION"}],
            })

            adaptations = []
            for p, extra in (
                ("VERSION", {}),
                ("packages/cli/script/opencode-pty.ts", {}),
                ("packages/core/src/models-dev/snapshot.txt", {}),
                ("packages/plugin-browser/src/connection.ts", {"license": "NOASSERTION"}),
                ("packages/plugin-browser/src/tools.ts", {"license": "NOASSERTION"}),
                ("packages/plugin-browser/README.md", {}),
                ("packages/cli/src/services/update-preflight.tsx", {"license": "NOASSERTION"}),
                (ext_name, dict(SYNC.INDEPENDENT_METADATA)),
            ):
                d = files["source/" + p]
                adaptations.append({"path": p, "sha256": SYNC.sha(d), "bytes": len(d), **extra})

            required_delivery = {
                "tools/check_current_photon.build.ts", "tools/check_current_photon.runtime.ts",
                "tools/integrate_current_source.py", "tools/integrate_current_web.py", "tools/smoke_native.py",
                "analysis/release-0.3.0-photon-contract.json", "tools/sync_030_provenance.py",
                "tools/check_current_runtime.py", "tools/inspect_current_build.py",
                "tools/check_current_dependency_resolution.cjs", "analysis/release-0.3.0-pty-binding.json",
                "analysis/release-0.3.0-source-tests-coverage.json",
                "analysis/current-web-integration/report.json",
                "analysis/current-web-integration/pet-contracts.json",
                "analysis/current-tui-integration/report.json",
                "tools/sync_040_provenance.py", "tools/test_040_provenance.py",
                "tools/sync_050_provenance.py", "tools/test_050_provenance.py",
                "tools/sync_060_provenance.py", "tools/test_060_provenance.py",
                "tools/sync_070_provenance.py", "tools/test_070_provenance.py",
                "tools/sync_080_provenance.py", "tools/test_080_provenance.py",
                "tools/sync_081_provenance.py",
            }
            if tuple(map(int, version.split("."))) >= (0, 8, 2):
                required_delivery |= {"tools/sync_082_provenance.py", "tools/test_082_provenance.py"}
            required_delivery -= omit_delivery

            delivery_rows = []
            for name in sorted(required_delivery):
                data = b'{"fixture":true}\n' if name.startswith("analysis/") else b"# fixture\n"
                files[name] = data
                delivery_rows.append({"path": name, "sha256": SYNC.sha(data), "bytes": len(data)})

            required_set = (
                {"source/" + row["path"] for row in src_modules + adaptations + res_rows}
                | {"source/" + row["path"] for row in ci_rows}
                | {"source/packages/v5-web/assets/" + web_asset}
                | SYNC.BASE.FIXED_INPUTS
                | {"LICENSE"}
                | {row["path"] for row in delivery_rows}
            )
            compiled_report = f"analysis/release-{version}-engine-inputs.json"
            files["source/packages/v5-recovery/integration.json"] = encoded({
                "version": version,
                "upstreamVersion": "5.0.1",
                "currentIntegrationSha256": SYNC.sha(ci_bytes),
                "sourceModules": src_modules,
                "manualAdaptations": adaptations,
                "independentSources": {
                    "root": "packages/plugin-browser/src/external",
                    "license": "MIT",
                    "licenseFile": "LICENSE",
                    "files": [ext_name],
                },
                "deliveryInputs": delivery_rows,
                "buildContract": {
                    "recoveredTransformedJsxCount": 136,
                    "transformedJsxLoaderCount": 135,
                    "restored_jsx_sources": [{
                        "path": "packages/cli/src/services/update-preflight.tsx",
                        "jsxLiteralCount": 22,
                        "reason": "Restore CatHorizon TSX",
                    }],
                },
                "sourceArchive": {
                    "compiledInputManifest": compiled_report,
                    "requiredInputFiles": len(required_set),
                },
            })
            files[compiled_report] = encoded({
                "schema_version": 1,
                "version": version + "+local",
                "source_root": "source",
                "engine": {"sha256": "e" * 64, "bytes": 64},
                "source_inputs": [
                    {"path": name, "sha256": SYNC.sha(files["source/" + name]), "bytes": len(files["source/" + name])}
                    for name in sorted(VERIFY.COMPILED_SOURCE_MINIMUM)
                ],
                "web_inputs": [
                    {"path": "packages/v5-web/assets/" + web_asset, "sha256": SYNC.sha(web_data), "bytes": len(web_data)}
                ],
            })
            index = {k: {"path": k, "size": len(v), "sha256": SYNC.sha(v)} for k, v in files.items()}
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
                for k, v in files.items():
                    zf.writestr(k, v)
                zf.writestr("source-manifest.json", encoded({"schema_version": 1, "algorithm": "sha256", "files": list(index.values())}))
            return buf.getvalue(), index

        # 0.8.1 passes WITHOUT sync_082/test_082/test_081.
        raw_081, idx_081 = make_source_zip("0.8.1")
        with zipfile.ZipFile(io.BytesIO(raw_081)) as zf:
            self.assertGreater(VERIFY.verify_source_inputs(zf, idx_081), 1500)

        # 0.8.1 fails if sync_081 or sync_080 is missing.
        for missing in ("tools/sync_081_provenance.py", "tools/sync_080_provenance.py"):
            raw_bad, idx_bad = make_source_zip("0.8.1", omit_delivery={missing})
            with self.subTest(version="0.8.1", missing=missing), \
                 zipfile.ZipFile(io.BytesIO(raw_bad)) as zf, \
                 self.assertRaisesRegex(ValueError, "ausente"):
                VERIFY.verify_source_inputs(zf, idx_bad)

        # 0.8.2 passes WITH sync_082 and test_082.
        raw_082, idx_082 = make_source_zip("0.8.2")
        with zipfile.ZipFile(io.BytesIO(raw_082)) as zf:
            self.assertGreater(VERIFY.verify_source_inputs(zf, idx_082), 1500)

        # 0.8.2 fails if sync_082 or test_082 is missing, or if resources.json version mismatches.
        for missing in ("tools/sync_082_provenance.py", "tools/test_082_provenance.py"):
            raw_bad, idx_bad = make_source_zip("0.8.2", omit_delivery={missing})
            with self.subTest(version="0.8.2", missing=missing), \
                 zipfile.ZipFile(io.BytesIO(raw_bad)) as zf, \
                 self.assertRaisesRegex(ValueError, "0.8.2 ausentes"):
                VERIFY.verify_source_inputs(zf, idx_bad)

        raw_res_bad, idx_res_bad = make_source_zip("0.8.2", resources_version="0.8.1")
        with zipfile.ZipFile(io.BytesIO(raw_res_bad)) as zf, \
             self.assertRaisesRegex(ValueError, "incompatíveis"):
            VERIFY.verify_source_inputs(zf, idx_res_bad)


if __name__ == "__main__":
    unittest.main()
