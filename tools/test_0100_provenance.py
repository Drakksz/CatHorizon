#!/usr/bin/env python3
"""Offline 0.10.0 migration and source export contracts. Writes only to a disposable fixture."""
from __future__ import annotations

import copy
import hashlib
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
    spec = importlib.util.spec_from_file_location(name + '_for_0100', ROOT / 'tools' / (name + '.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def snapshot(name, data):
    return dict(path=name, sha256=hashlib.sha256(data).hexdigest(), bytes=len(data),
                git_blob=hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest())


SYNC = load('sync_0100_provenance')
OLD = load('test_090_provenance')
encode, identity, record = OLD.encode, OLD.identity, OLD.record
INTEGRATION, WEB = SYNC.INTEGRATION, SYNC.WEB
REVISION = '0100-fixture-1'
PREFIX = 'packages/v5-web/assets/'
ONBOARDING = PREFIX + '_assets/cathorizon-onboarding.js'
CSS = PREFIX + '_assets/cathorizon-onboarding.css'
NEW_ASSET = PREFIX + '_assets/new-fixture.js'
PROOF = 'analysis/release-0.10.0-independent-authorship.json'
TOOLS = {'tools/sync_0100_provenance.py', 'tools/test_0100_provenance.py', 'tools/check_0100_ui.py'}


class BaselineContracts(unittest.TestCase):
    def test_portable_reference_paths_preserve_identity_and_input(self):
        for directory in ('recovered', 'extracted-original'):
            relative = directory + '/vault/opencode-cli.exe'
            for prefix in ('C:/Users/fixture/build/', '/home/fixture/work/'):
                source = dict(path=prefix + relative, size=23, sha256='a' * 64)
                original = source.copy()
                if prefix.startswith('C:'):
                    source['path'] = original['path'] = source['path'].replace('/', '\\')
                record = SYNC.portable_artifact(source, relative)
                self.assertEqual(record, {**original, 'path': relative})
                self.assertEqual(source, original)
                self.assertEqual(SYNC.portable_artifact(record, relative), record)
            with self.assertRaisesRegex(ValueError, 'artifact path'):
                SYNC.portable_artifact(dict(path='unrelated/opencode-cli.exe'), relative)

    def test_frozen_receipts_without_live_inventory_or_clone(self):
        raw = (ROOT / SYNC.BASELINE_REPORT).read_bytes()
        self.assertEqual(SYNC.sha(raw), SYNC.BASELINE_SHA256)
        baseline = json.loads(raw)
        self.assertEqual(baseline['historical_delivery_inputs'], 335)
        self.assertEqual(baseline['published_tag_commit'], SYNC.BASELINE_TAG_COMMIT)
        self.assertEqual(baseline['published_documentation_commit'], SYNC.BASELINE_DOCUMENTATION_COMMIT)
        for name, key in ((SYNC.PUBLICATION_REPORT, 'publication_receipt'), (SYNC.FINAL_DOCS_REPORT, 'pre_publication_freeze'),
                          (SYNC.PUBLISHED_DOCS_REPORT, 'published_docs_receipt')):
            self.assertEqual(snapshot(name, (ROOT / name).read_bytes()), baseline[key])
        manifest = (ROOT / SYNC.PREVIOUS_INPUTS_REPORT).read_bytes()
        self.assertEqual(SYNC.sha(manifest), SYNC.PREVIOUS_INPUTS_SHA256)
        sources, web = SYNC.BASE.VERIFIER.compiled_records(json.loads(manifest), '0.9.0')
        self.assertEqual((len(sources), len(web)), (1830, 2984))

    def test_prefixes_and_private_imports(self):
        self.assertEqual(OLD.SYNC.VERSION, '0.9.0')
        self.assertFalse(OLD.SYNC.historical_delivery_path('tools/check_090_questions.py'))
        for name in ('tools/check_090_questions.py', 'tools/check_0091_legacy.ts', 'tools/sync_082_provenance.py',
                     'analysis/release-0.9.0-baseline.json', 'analysis/version-0.8.2-validation.md'):
            self.assertTrue(SYNC.historical_delivery_path(name), name)
        for name in (*TOOLS, 'tools/check_0101_future.py', 'tools/run_0110_delivery.py', SYNC.BASELINE_REPORT,
                     'tools/verify_release.py'):
            self.assertFalse(SYNC.historical_delivery_path(name), name)
        with mock.patch.object(SYNC, 'VERSION', '0.10.1'):
            self.assertTrue(SYNC.historical_delivery_path('tools/check_0100_ui.py'))

    def test_include_evidence_is_atomic_and_bounded(self):
        selected = SYNC.BASE.DELIVERY_INPUTS
        self.assertEqual({p for p in selected if '_0100_' in p}, TOOLS)
        before = dict(selected)
        valid = ['tools/test_0100_extra.cjs', 'tools/run_0100_delivery.py', 'analysis/release-0.10.0-ui.json',
                 'analysis/version-0.10.0-validation.md']
        for path in (SYNC.TEAM_REPORT, SYNC.ENGINE_INPUTS_REPORT, SYNC.PREVIOUS_AUTHORSHIP, 'tools/check_090_visuals.py',
                     'tools/check_010_ui.py', 'tools/check_0100_sub/result.py', 'analysis/release-0.10.0-sub/report.json'):
            with self.subTest(path=path), self.assertRaises(ValueError):
                SYNC.include_evidence([*valid, path])
            self.assertEqual(before, selected)
        with mock.patch.dict(selected):
            SYNC.include_evidence(valid)
            self.assertEqual(selected.keys() - before.keys(), set(valid))

    def test_apply_requires_freeze_and_delivery_needs_manifest(self):
        for args, message in [(['--apply'], '--frozen'), (['--delivery-only'], 'compiled inputs'),
                              (['--compiled-inputs', SYNC.ENGINE_INPUTS_REPORT], '--delivery-only')]:
            with mock.patch.object(sys, 'argv', ['sync_0100_provenance.py', *args]), self.assertRaisesRegex(ValueError, message):
                SYNC.main()


class Migration0100Contracts(unittest.TestCase):
    """Run the full collectors, origin guards and ZIP verifier on a disposable product."""

    put = OLD.OLD.Migration082Contracts.put
    document = OLD.OLD.Migration082Contracts.document
    versions = OLD.OLD.Migration082Contracts.versions
    replace = OLD.Migration090Contracts.replace

    @classmethod
    def setUpClass(cls):
        # Keep imported TestCase classes out of module globals: unittest would
        # otherwise collect the 030/082 suites as part of this release's count.
        tree = OLD.FIXTURE.ProvenanceContracts
        tree.setUpClass()
        cls.addClassCleanup(tree.tearDownClass)
        cls.root, cls.reference = tree.root, tree.reference
        cls.bundle = tree().bundle
        cls.reference560 = OLD.OLD.OLD.reference_560_fixture(cls.reference)
        seal = (cls.reference560 / 'delivery-manifest.json').read_bytes()
        cls.enterClassContext(mock.patch.object(SYNC.PREVIOUS, 'REFERENCE_560_SEAL_SHA256', SYNC.sha(seal)))
        cls.enterClassContext(mock.patch.object(SYNC.subprocess, 'run', side_effect=AssertionError('unexpected subprocess')))
        fixture = cls()
        fixture.versions('0.9.0')
        put, read = fixture.put, fixture.document
        put('LICENSE', b'MIT License\nPermission is hereby granted, free of charge\nTHE SOFTWARE IS PROVIDED "AS IS"\n')
        for name in set(SYNC.BASE.DELIVERY_INPUTS) | {'tools/test_080_provenance.py'}:
            if not (cls.root / name).exists():
                put(name, b'# Inert fixture tool\n')
        helpers = {p: SYNC.sha(put(p, p.encode()).read_bytes()) for p in SYNC.FROZEN_HELPERS}
        cls.enterClassContext(mock.patch.dict(SYNC.FROZEN_HELPERS, helpers, clear=True))
        for path, field in ((SYNC.CURRENT, 'version'), (SYNC.RESOURCES, 'version'), (SYNC.RECOVERY, 'productVersion')):
            put(path, encode({**read(path), field: '0.9.0'}))

        common = {'schema_version': 1, 'version': '0.9.0'}
        release = {'tag': 'v0.9.0', 'commit': SYNC.BASELINE_TAG_COMMIT}
        receipt = encode({**common, **release, 'success': True, 'draft': False, 'prerelease': False,
                          'downloaded_manifests_byte_equal': True, 'is_latest': True, 'assets_count': 24, 'assets_matched': 24})
        put(SYNC.PUBLICATION_REPORT, receipt)
        cls.tag_docs = {p: (p + ' tag').encode() for p in SYNC.BRANCH_DOCUMENTS}
        frozen = encode({**common, 'phase': 'pre-publication-freeze',
                         'subjects': [identity(p, raw) for p, raw in cls.tag_docs.items()]})
        put(SYNC.FINAL_DOCS_REPORT, frozen)
        published = encode({**common, 'phase': 'post-publication-branch-docs',
                            'publication': {**release, 'assets_verified': 24, 'receipt': SYNC.PUBLICATION_REPORT,
                                            'receipt_sha256': SYNC.sha(receipt)},
                            'pre_publication_freeze': identity(SYNC.FINAL_DOCS_REPORT, frozen),
                            'subjects': [identity(p, put(p, (p + ' branch').encode()).read_bytes())
                                         for p in SYNC.BRANCH_DOCUMENTS]})
        put(SYNC.PUBLISHED_DOCS_REPORT, published)

        # The old JS has an 082 receipt, the CSS predates individual receipts,
        # and a separate 090 web asset must inherit a proof with a distinct reason.
        integration, web = read(INTEGRATION), read(WEB)
        sources = {r['path']: r for r in integration['manualAdaptations'] if r.get('license') == 'MIT'}
        assets = {}
        for name in (ONBOARDING, CSS):
            raw = put('source/' + name, ('old ' + name).encode()).read_bytes()
            relative = name.removeprefix(PREFIX)
            sources[name] = {**identity(name, raw), **SYNC.INDEPENDENT_METADATA, 'reason': 'original'}
            assets[relative] = {**identity(relative, raw), **SYNC.INDEPENDENT_METADATA}
        put(SYNC.PRIOR.PREVIOUS_BASELINE, encode({'previous_manual_adaptations_mit': list(sources.values()),
                                                 'previous_web_mit': list(assets.values())}))

        def mit_pins():
            return {'previous_manual_adaptations_mit_count': len(sources),
                    'previous_manual_adaptations_mit_sha256': SYNC.canonical_sha256(sources),
                    'previous_web_mit_count': len(assets), 'previous_web_mit_sha256': SYNC.canonical_sha256(assets)}

        for name, proof_path, version in ((ONBOARDING, SYNC.PRIOR.PREVIOUS_AUTHORSHIP, '0.8.2'),
                                          (OLD.ASSET, SYNC.PREVIOUS_AUTHORSHIP, '0.9.0')):
            raw = put('source/' + name, (version + ' ' + name).encode()).read_bytes()
            authored = record(name, raw)
            proof = encode({'schema_version': 1, 'version': version, 'records': [authored]})
            put(proof_path, proof)
            evidence = {**identity(proof_path, proof), 'localSha256': SYNC.sha(proof), 'localBytes': len(proof)}
            relative = name.removeprefix(PREFIX)
            metadata = {**SYNC.INDEPENDENT_METADATA, 'authorshipEvidence': evidence}
            reason = authored['basis'] if version == '0.8.2' else 'Separate 090 registration reason'
            sources[name] = {**identity(name, raw), **metadata, 'reason': reason}
            assets[relative] = {**identity(relative, raw), **metadata}
            if version == '0.8.2':
                put(SYNC.PREVIOUS_BASELINE, encode(mit_pins()))
            else:
                put(SYNC.PREVIOUS_ADAPTATIONS, encode([{'path': name, **metadata, 'reason': reason}]))
        integration['manualAdaptations'] = [r for r in integration['manualAdaptations'] if r.get('license') != 'MIT']
        integration['manualAdaptations'].extend(sources.values())
        web['version'] = '0.9.0'
        web['files'].extend(assets.values())
        cls.before_web = encode(web)
        put(WEB, cls.before_web)
        manifest = cls.manifest('0.9.0')
        put(SYNC.PREVIOUS_INPUTS_REPORT, manifest)
        names = {r['path'] for r in integration['deliveryInputs']} | set(helpers) | set(SYNC.BASE.DELIVERY_INPUTS) | {
            'tools/test_080_provenance.py', SYNC.PRIOR.PREVIOUS_BASELINE, SYNC.PRIOR.PREVIOUS_AUTHORSHIP,
            SYNC.PREVIOUS_BASELINE, SYNC.PREVIOUS_AUTHORSHIP, SYNC.PREVIOUS_ADAPTATIONS, SYNC.PUBLISHED_DOCS_REPORT,
            SYNC.FINAL_DOCS_REPORT, SYNC.PUBLICATION_REPORT, *SYNC.BRANCH_DOCUMENTS}
        delivery = [OLD.OLD.Migration082Contracts.record(fixture, p, 'Preserved 090 fixture')
                    for p in sorted(names - TOOLS - {SYNC.BASELINE_REPORT})]
        history = {'version': '0.3.0', 'compiledInputManifest': OLD.FIXTURE.VERIFY.ENGINE_INPUTS_REPORT,
                   'compiledInputManifestSha256': SYNC.sha((cls.root / OLD.FIXTURE.VERIFY.ENGINE_INPUTS_REPORT).read_bytes())}
        integration.update(version='0.9.0', buildRevision='090-fixture', deliveryInputs=delivery,
                           historicalProductReleases=[], previousProductRelease=history,
                           currentIntegrationSha256=SYNC.sha((cls.root / SYNC.CURRENT).read_bytes()))
        integration['sourceArchive']['compiledInputManifest'] = SYNC.PREVIOUS_INPUTS_REPORT
        cls.before = encode(integration)
        cls.tag_bytes = encode({**integration, 'buildRevision': 'tag fixture'})
        put(INTEGRATION, cls.before)
        cls.pinned = SYNC.Plan.historical_rows(delivery)
        baseline = encode({
            'schema_version': 1, 'product': 'CatHorizon', 'version': '0.10.0', 'previous_product_version': '0.9.0',
            'previous_build_revision': '090-fixture', 'published_documentation_commit': SYNC.BASELINE_DOCUMENTATION_COMMIT,
            'published_tag_commit': SYNC.BASELINE_TAG_COMMIT, 'previous_integration': snapshot(INTEGRATION, cls.before),
            'tag_integration': snapshot(INTEGRATION, cls.tag_bytes), 'previous_web_provenance': snapshot(WEB, cls.before_web),
            'previous_compiled_manifest_sha256': SYNC.sha(manifest), 'previous_compiled_manifest_bytes': len(manifest),
            'previous_compiled_manifest_git_blob': snapshot(SYNC.PREVIOUS_INPUTS_REPORT, manifest)['git_blob'],
            'published_docs_receipt': snapshot(SYNC.PUBLISHED_DOCS_REPORT, published),
            'pre_publication_freeze': snapshot(SYNC.FINAL_DOCS_REPORT, frozen),
            'publication_receipt': snapshot(SYNC.PUBLICATION_REPORT, receipt),
            'historical_delivery_inputs': len(cls.pinned), 'historical_delivery_sha256': SYNC.canonical_sha256(cls.pinned),
            'historical_releases_sha256': SYNC.canonical_sha256([history]), **mit_pins(),
        })
        put(SYNC.BASELINE_REPORT, baseline)
        for module in (SYNC, SYNC.SEAL):
            cls.enterClassContext(mock.patch.multiple(module, BASELINE_SHA256=SYNC.sha(baseline),
                                  PUBLISHED_DOCS_SHA256=SYNC.sha(published), PREVIOUS_INPUTS_SHA256=SYNC.sha(manifest)))
        fixture.versions('0.10.0')
        cls.changed = (ONBOARDING, CSS, NEW_ASSET, OLD.ADAPTER)
        cls.proof = encode({'schema_version': 1, 'version': '0.10.0', 'records': [
            record(p, put('source/' + p, ('new ' + p).encode()).read_bytes()) for p in cls.changed]})
        put(PROOF, cls.proof)
        cls.registrations = [{'path': p, 'reason': 'Independent edit: ' + p, **SYNC.INDEPENDENT_METADATA,
                              'authorshipEvidence': identity(PROOF, cls.proof)} for p in cls.changed]
        cls.plan, cls.report = cls.build(cls.registrations)
        cls.before_apply = (cls.root / INTEGRATION).read_bytes()
        cls.backup = SYNC.apply(cls.plan)

    @classmethod
    def manifest(cls, version):
        def entry(p):
            return identity(p, (cls.root / 'source' / p).read_bytes())
        names = SYNC.BASE.VERIFIER.COMPILED_SOURCE_MINIMUM | {SYNC.CURRENT[7:], WEB[7:], OLD.ADAPTER}
        assets = [PREFIX + r['path'] for r in json.loads((cls.root / WEB).read_bytes())['files']]
        return encode({'version': version, 'source_root': 'source', 'engine': {'bytes': 2, 'sha256': 'f' * 64},
                       'source_inputs': [entry(p) for p in sorted(names)], 'web_inputs': [entry(p) for p in assets]})

    @classmethod
    def build(cls, registrations=()):
        return SYNC.build_plan(cls.root, cls.reference, '0.10.0', REVISION, list(registrations), new_reference=cls.reference560)

    def capture(self):
        target = self.root / SYNC.ENGINE_INPUTS_REPORT
        self.assertFalse(target.exists())
        self.addCleanup(target.unlink, missing_ok=True)
        target.write_bytes(self.manifest('0.10.0'))
        return target

    def delivery(self, manifest=SYNC.ENGINE_INPUTS_REPORT, revision=REVISION):
        return SYNC.delivery_plan(self.root, '0.10.0', revision, self.root / manifest, new_reference=self.reference560)

    def test_migration_preimages_and_idempotence(self):
        self.assertEqual(self.before_apply, self.before)
        self.assertEqual(set(self.plan.writes), SYNC.WRITABLE)
        self.assertTrue(self.backup.startswith('analysis/provenance-0.10.0-preimage-'))
        for name in self.plan.writes:
            self.assertEqual((self.root / self.backup / name).read_bytes(), self.plan.observed[name])
        doc = self.document(INTEGRATION)
        self.assertEqual(doc['currentIntegrationSha256'], SYNC.sha((self.root / SYNC.CURRENT).read_bytes()))
        self.assertEqual(doc['previousProductRelease']['integrationSha256'], SYNC.sha(self.before))
        self.assertEqual(doc['historicalProductReleases'], [json.loads(self.before)['previousProductRelease']])
        self.assertEqual(doc['sourceArchive']['compiledInputManifest'], SYNC.ENGINE_INPUTS_REPORT)
        self.assertEqual(SYNC.Plan.historical_rows(doc['deliveryInputs']), self.pinned)
        self.assertEqual((self.report['module_origins'], self.report['text_resource_origins']), (1517, 22))
        self.assertEqual(self.build()[0].writes, {})
        self.assertEqual(self.build(self.registrations)[0].writes, {})

    def test_cli_checks_the_disposable_tree(self):
        argv = ['sync_0100_provenance.py', '--build-revision', REVISION, '--reference', str(self.reference),
                '--new-reference', str(self.reference560), '--check-only']
        output = io.StringIO()
        with mock.patch.object(SYNC.PREVIOUS, 'ROOT', self.root), mock.patch.object(sys, 'argv', argv), \
             mock.patch.object(sys, 'stdout', output):
            self.assertEqual(SYNC.main(), 0)
        report = json.loads(output.getvalue())
        self.assertEqual(report['planned_writes'], [])
        self.assertTrue(report['dependency_alignment']['aligned'])
        self.assertEqual((report['version'], report['previous_product_version']), ('0.10.0', '0.9.0'))
        self.assertEqual(report['historical_delivery_inputs_verified'], len(self.pinned))

    def test_historical_metadata_and_joint_rewrite_rejected(self):
        original = self.document(INTEGRATION)
        self.replace(INTEGRATION, encode(original))
        path = 'tools/sync_090_provenance.py'
        for change in ('remove', 'reason', 'metadata_type', 'release', 'snapshot'):
            doc = copy.deepcopy(original)
            row = next(r for r in doc['deliveryInputs'] if r['path'] == path)
            if change == 'remove':
                doc['deliveryInputs'].remove(row)
            elif change == 'reason':
                row['reason'] = 'Rewritten history'
            elif change == 'metadata_type':
                row['publicReportSanitized'] = 0
            elif change == 'release':
                doc['historicalProductReleases'].clear()
            else:
                doc['previousProductRelease']['buildRevision'] = 'other'
            self.put(INTEGRATION, encode(doc))
            with self.subTest(change=change), self.assertRaises(ValueError):
                SYNC.Plan(self.root)
        self.replace(path, b'# joint edit\n')
        row = next(r for r in original['deliveryInputs'] if r['path'] == path)
        row.update(OLD.OLD.Migration082Contracts.record(self, path))
        self.put(INTEGRATION, encode(original))
        with self.assertRaisesRegex(ValueError, 'baseline'):
            self.build()
        self.capture()
        with self.assertRaisesRegex(ValueError, 'baseline'):
            self.delivery()

    def test_frozen_baseline_and_each_manifest_are_immutable(self):
        for name in (SYNC.BASELINE_REPORT, SYNC.PREVIOUS_INPUTS_REPORT, OLD.FIXTURE.VERIFY.ENGINE_INPUTS_REPORT,
                     SYNC.PREVIOUS_ADAPTATIONS, SYNC.PREVIOUS_AUTHORSHIP, SYNC.PUBLISHED_DOCS_REPORT,
                     SYNC.FINAL_DOCS_REPORT, SYNC.PUBLICATION_REPORT):
            raw = (self.root / name).read_bytes()
            try:
                self.put(name, raw + b' ')
                with self.subTest(name=name), self.assertRaises(ValueError):
                    SYNC.Plan(self.root)
            finally:
                self.put(name, raw)

    def test_branch_and_tag_have_distinct_blob_and_document_pins(self):
        head = SYNC.BASELINE_DOCUMENTATION_COMMIT.ljust(40, 'a')
        tag = SYNC.BASELINE_TAG_COMMIT
        files = {(head, INTEGRATION): self.before, (tag, INTEGRATION): self.tag_bytes, (head, WEB): self.before_web,
                 **{(tag, p): raw for p, raw in self.tag_docs.items()}}

        def blob(root, commit, name):
            self.assertEqual(root, self.root)
            self.assertIn(commit, {head, tag})
            return files.get((commit, name), (root / name).read_bytes())

        with mock.patch.object(SYNC, '_documentation_commit', return_value=head), mock.patch.object(SYNC, '_git_blob', blob):
            self.assertTrue(SYNC.Plan(self.root).git_cross_verified)
            for key in ((tag, INTEGRATION), (head, INTEGRATION), (head, WEB), (tag, SYNC.BRANCH_DOCUMENTS[0]),
                        (head, SYNC.BRANCH_DOCUMENTS[1])):
                with self.subTest(key=key), mock.patch.dict(files, {key: b'wrong bytes'}), self.assertRaisesRegex(ValueError, 'identity differs'):
                    SYNC.Plan(self.root)

    def test_independent_web_assets_and_adapter(self):
        doc = self.document(INTEGRATION)
        rows = {r['path']: r for r in doc['manualAdaptations']}
        web = {PREFIX + r['path']: r for r in self.document(WEB)['files']}
        self.assertIn(PROOF, {r['path'] for r in doc['deliveryInputs']})
        for path in self.changed:
            self.assertEqual(rows[path]['authorshipEvidence']['sha256'], SYNC.sha(self.proof))
            self.assertEqual(rows[path]['license'], 'MIT')
            if path.startswith(PREFIX):
                self.assertEqual(web[path]['authorshipEvidence'], rows[path]['authorshipEvidence'])
                self.assertEqual(web[path]['sha256'], SYNC.sha((self.root / 'source' / path).read_bytes()))
        self.assertEqual(web[OLD.ASSET]['authorshipEvidence']['path'], SYNC.PREVIOUS_AUTHORSHIP)
        self.assertEqual(web[PREFIX + 'index.js']['license'], 'NOASSERTION')

    def test_changed_onboarding_cannot_reuse_old_authorship(self):
        plan = SYNC.Plan(self.root)
        old = plan.baseline_mit_source[ONBOARDING]['authorshipEvidence']
        self.assertEqual(old['path'], SYNC.PRIOR.PREVIOUS_AUTHORSHIP)
        raw = plan.read('source/' + ONBOARDING)
        with self.assertRaisesRegex(ValueError, 'requires exact 0.10.0'):
            SYNC.authorship_evidence(plan, ONBOARDING, raw, old)
        live = self.document(WEB)
        self.replace('source/' + ONBOARDING, b'new unproven edit')
        row = next(r for r in live['files'] if PREFIX + r['path'] == ONBOARDING)
        row.update(identity(row['path'], b'new unproven edit'))
        self.replace(WEB, encode(live))
        with self.assertRaisesRegex(ValueError, 'authorship evidence conflicts'):
            self.build()

    def test_new_web_claim_requires_one_exact_versioned_record(self):
        data = (self.root / 'source' / NEW_ASSET).read_bytes()
        row = record(NEW_ASSET, data)
        self.replace(PROOF, self.proof)
        cases = [[{**row, **change}] for change in ({'bytes': 1}, {'sha256': '0' * 64}, {'recoveredCodeCopied': True},
                 {'license': 'NOASSERTION'}, {'basis': ''}, {'sourceRepresentation': 'generated'})]
        cases.extend([[], [row, row], [row, {**row, 'path': NEW_ASSET.upper()}]])
        for i, rows in enumerate(cases):
            raw = encode({'schema_version': 1, 'version': '0.10.0', 'records': rows})
            self.put(PROOF, raw)
            with self.subTest(case=i), self.assertRaises(ValueError):
                SYNC.authorship_evidence(SYNC.Plan(self.root), NEW_ASSET, data, identity(PROOF, raw))
        raw = encode({'schema_version': 1, 'records': [row]})
        self.put(PROOF, raw)
        with self.assertRaises(ValueError):
            SYNC.authorship_evidence(SYNC.Plan(self.root), NEW_ASSET, data, identity(PROOF, raw))

    def test_new_web_registration_without_proof_refused_before_migration(self):
        self.replace(INTEGRATION, self.before)
        self.replace(WEB, self.before_web)
        registrations = copy.deepcopy(self.registrations)
        next(r for r in registrations if r['path'] == NEW_ASSET).pop('authorshipEvidence')
        with self.assertRaisesRegex(ValueError, 'authorship evidence required'):
            self.build(registrations)

    def test_exact_local_and_sanitized_authorship_identities(self):
        data = (self.root / 'source' / NEW_ASSET).read_bytes()
        raw = encode({'schema_version': 1, 'version': '0.10.0', 'records': [record(NEW_ASSET, data)],
                      'fixture': str(self.root / 'asset')})
        self.replace(PROOF, raw)
        evidence = SYNC.authorship_evidence(SYNC.Plan(self.root), NEW_ASSET, data, identity(PROOF, raw))
        public = SYNC.BASE.EXPORTER.public_report_content(PROOF, raw, root=self.root)
        self.assertNotEqual(raw, public)
        self.assertEqual(evidence, {**identity(PROOF, public), 'localSha256': SYNC.sha(raw), 'localBytes': len(raw)})
        self.put(PROOF, public)
        self.assertEqual(SYNC.authorship_evidence(SYNC.Plan(self.root), NEW_ASSET, data, evidence), evidence)

    def test_recovered_501_and_560_precede_mit_claims(self):
        registration = {'path': PREFIX + 'index.js', 'reason': 'False claim', **SYNC.INDEPENDENT_METADATA}
        with self.assertRaisesRegex(ValueError, 'Cannot reclassify'):
            self.build([registration])
        copied = (self.reference560 / 'raw/generated-js/reference-fixture.js').read_bytes()
        self.replace('source/' + NEW_ASSET, copied)
        with self.assertRaisesRegex(ValueError, 'Cannot reclassify'):
            self.build([{**registration, 'path': NEW_ASSET}])

    def test_interrupted_apply_rolls_back_and_concurrent_change_survives(self):
        plan = SYNC.Plan(self.root)
        for name in (SYNC.CURRENT, WEB):
            plan.put(name, plan.read(name) + b' ')
        replace = os.replace

        def interrupt(src, dst):
            if dst == self.root / WEB:
                raise OSError('fixture interruption')
            replace(src, dst)

        with mock.patch.object(os, 'replace', side_effect=interrupt), self.assertRaisesRegex(OSError, 'interruption'):
            SYNC.apply(plan)
        plan.assert_unchanged()
        changed = plan.observed[WEB] + b'\n'
        self.replace(WEB, changed)
        with self.assertRaisesRegex(ValueError, 'changed after planning'):
            SYNC.apply(plan)
        self.assertEqual((self.root / WEB).read_bytes(), changed)

    def test_export_requires_all_and_only_three_new_tools(self):
        self.capture()
        raw, index = self.bundle()
        with zipfile.ZipFile(io.BytesIO(raw)) as archive:
            self.assertEqual(SYNC.BASE.VERIFIER.verify_source_inputs(archive, index), self.report['required_inputs'])
        original = self.document(INTEGRATION)
        paths = {r['path'] for r in original['deliveryInputs']}
        self.assertEqual({p for p in paths if '_0100_' in p}, TOOLS)
        self.assertIn(SYNC.BASELINE_REPORT, paths)
        for missing in TOOLS:
            doc = copy.deepcopy(original)
            doc['deliveryInputs'] = [r for r in doc['deliveryInputs'] if r['path'] != missing]
            doc['sourceArchive']['requiredInputFiles'] -= 1
            raw, index = self.bundle(overrides={INTEGRATION: encode(doc)}, omit=(missing,))
            with self.subTest(missing=missing), zipfile.ZipFile(io.BytesIO(raw)) as archive, self.assertRaisesRegex(ValueError, '0.10.0 ausentes'):
                SYNC.BASE.VERIFIER.verify_source_inputs(archive, index)

    def test_delivery_only_adds_selected_extra_and_preserves_inputs(self):
        manifest = self.capture()
        before = manifest.read_bytes()
        with self.assertRaisesRegex(ValueError, 'delivery-only'):
            self.build()
        with self.assertRaises(ValueError):
            self.delivery(SYNC.PREVIOUS_INPUTS_REPORT)
        with self.assertRaisesRegex(ValueError, 'revision'):
            self.delivery(revision='other')
        self.replace(INTEGRATION, (self.root / INTEGRATION).read_bytes())
        extra = 'tools/run_0100_delivery.py'
        self.addCleanup(self.put(extra, b'# offline fixture').unlink)
        with mock.patch.dict(SYNC.BASE.DELIVERY_INPUTS):
            SYNC.include_evidence([extra])
            plan, report = self.delivery()
            self.assertEqual(set(plan.writes), {INTEGRATION})
            self.assertEqual(report['compiled_input_manifest'], SYNC.ENGINE_INPUTS_REPORT)
            self.assertFalse(report['captured_inputs_modified'])
            SYNC.apply(plan)
        self.assertIn(extra, {r['path'] for r in self.document(INTEGRATION)['deliveryInputs']})
        self.assertEqual(self.delivery()[0].writes, {})
        self.assertEqual(manifest.read_bytes(), before)
        self.replace('source/VERSION', b'0.10.1\n')
        with self.assertRaisesRegex(ValueError, 'rebuild required'):
            self.delivery()


if __name__ == '__main__':
    unittest.main()
