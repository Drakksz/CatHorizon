#!/usr/bin/env python3
"""Freeze public documents or verify and stage the CatHorizon 0.10.0 release offline.

Use --freeze-docs alone before the delivery-only seal. After packaging, pass the
release directory and optionally --snapshot github (after Git staging). --output
requires a staged snapshot and a new directory. No publication or installation.
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import zipfile

import make_source_archive as export
import package_release as package
import verify_release as verifier
from run_090_delivery import ARTIFACTS, DISTRIBUTION, check_snapshot, identity, public_text, require, stage


ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.10.0'
PREFIX = f'analysis/release-{VERSION}-'
FREEZE = PREFIX + 'docs-final.json'
VALIDATION = f'analysis/version-{VERSION}-validation.md'
NOTES = PREFIX + 'release-notes.md'
GUIDES = ('AGENTS.md', 'README.md', 'USO.md', 'ENTREGA.md', 'docs/README.md', 'docs/source-map.md')
DOCUMENTS = (*GUIDES, VALIDATION, NOTES)
REPORTS = tuple(PREFIX + name + '.json' for name in (
    'adaptations', 'baseline', 'compiled-contracts', 'compiled-ui', 'docs-final', 'engine-build',
    'engine-inputs', 'engine-verification', 'independent-authorship', 'native-build', 'native-smoke',
    'provenance', 'setup-ui', 'team',
)) + (VALIDATION, NOTES)
EXTRA_TOOLS = (
    'tools/check_0100_build.py', 'tools/check_0100_effort_runtime.py', 'tools/check_0100_hosted.py',
    'tools/check_0100_native.py', 'tools/check_0100_publication.py', 'tools/check_0100_queue.py',
    'tools/check_0100_tabs.py', 'tools/check_0100_ui.py', 'tools/check_0100_updater.ts',
    'tools/run_0100_delivery.py', 'tools/run_0100_evidence.py', 'tools/run_0100_hosted.ps1',
    'tools/sync_0100_provenance.py', 'tools/test_0100_effort.cjs', 'tools/test_0100_provenance.py',
)


def freeze_documents():
    subjects = []
    for name in DOCUMENTS:
        path = ROOT / name
        package.checked_regular_file(path)
        data = export.public_report_content(name, path.read_bytes(), root=ROOT)
        public_text(data, name)
        subjects.append({'path': name, **identity(data)})
    target = ROOT / FREEZE
    package.checked_directory(target.parent)
    package.write_json(target, {'schema_version': 1, 'version': VERSION, 'phase': 'pre-publication-freeze',
                                'recorded_at_utc': datetime.now(timezone.utc).isoformat(), 'subjects': subjects})
    return {'path': FREEZE, 'subjects': len(subjects), **identity(target.read_bytes())}


def public_attachments(archive, rows):
    """Keep the original document paths in the freeze, but export unique, flat names."""
    private = re.compile(r'analysis/(?:qa-|provenance-\d+\.\d+\.\d+-preimage-|github-preparation\.json)', re.I)
    require(not any(private.match(name) for name in rows), 'Private QA in source ZIP')
    integration = verifier.read_json_entry(archive, 'source/packages/v5-recovery/integration.json')
    declared = {item['path'] for item in integration['deliveryInputs']}
    missing = set(EXTRA_TOOLS) - declared
    require(not missing, 'Missing delivery tools: ' + ', '.join(sorted(missing)))
    attachments = {}
    subjects = []
    for name in (*GUIDES, *REPORTS):
        data = archive.read(name)
        public_text(data, name)
        if name in DOCUMENTS:
            subjects.append({'path': name, **identity(data)})
        filename = name.removeprefix('analysis/').replace('/', '-')
        require(filename not in attachments, 'Duplicate attachment: ' + filename)
        attachments[filename] = data
    frozen = verifier.read_json_entry(archive, FREEZE)
    require(frozen['version'] == VERSION and frozen['phase'] == 'pre-publication-freeze' and
            frozen['subjects'] == subjects, 'Frozen release documents differ')
    return attachments


def check_release(directory, snapshot):
    for name in DISTRIBUTION:
        package.checked_regular_file(directory / name)
    metadata = {name: verifier.sha256(directory / name) for name in DISTRIBUTION if name not in ARTIFACTS}
    verified = verifier.verify(directory)
    release = json.loads(public_text((directory / 'release.json').read_bytes(), 'release.json'))
    integrity = json.loads(public_text((directory / 'integrity-verification.json').read_bytes(), 'integrity report'))
    require(release['name'] == 'CatHorizon' and release['version'] == VERSION and release['integrityVerified'] is True,
            f'Expected a finished CatHorizon {VERSION} build')
    require(release['integrityReport'] == 'integrity-verification.json', 'Unexpected integrity report name')
    require(integrity == {**verified, 'directory': '.'}, 'Distribution verification report differs from fresh verification')
    require({item['path'] for item in release['artifacts']} == set(ARTIFACTS), 'Non-portable artifact names')
    hashes = {item['name']: item['sha256'] for item in verified['artifacts']}
    require(release['validatedInstallerSha256'] == hashes['CatHorizon-Setup.exe'], 'Setup differs from the tested installer')
    with zipfile.ZipFile(directory / 'CatHorizon-Payload.zip') as payload:
        files = verifier.records_by_path(verifier.read_json_entry(payload, 'package-manifest.json'), 'payload')
        payload_manifest = hashlib.sha256(payload.read('package-manifest.json')).hexdigest()
    with zipfile.ZipFile(directory / 'CatHorizon-Source.zip') as archive:
        manifest = verifier.read_json_entry(archive, 'source-manifest.json')
        rows = verifier.records_by_path(manifest, 'source archive')
        attachments = public_attachments(archive, rows)
        wizard = verifier.read_json_entry(archive, PREFIX + 'setup-ui.json')
        native = verifier.read_json_entry(archive, PREFIX + 'native-build.json')
        require(wizard['success'] is True and wizard['version'] == native['version'] == VERSION and
                wizard['installation_executed'] is False and wizard['product_modified'] is False and
                wizard['checks_passed'] == len(wizard['checks']) == 13 and all(v is True for v in wizard['checks'].values()) and
                wizard['manifest_sha256'] == payload_manifest and
                wizard['setup_sha256'] == hashes['CatHorizon-Setup.exe'] and
                wizard['payload_sha256'] == hashes['CatHorizon-Payload.zip'], 'Wizard evidence differs')
        require(files['CatHorizon.exe']['sha256'] == native['sha256'] and files['CatHorizon.exe']['size'] == native['bytes'],
                'Native host differs from the tested build')
        compiled = verified['sources']['compiled_build_inputs']
        ui = verifier.read_json_entry(archive, PREFIX + 'compiled-ui.json')
        contracts = verifier.read_json_entry(archive, PREFIX + 'compiled-contracts.json')
        for suffix, qa in (('compiled-ui', ui), ('compiled-contracts', contracts)):
            require(qa.get('private', False) is False, 'Private QA result; supply a public summary: ' + suffix)
            require(qa['success'] is True and qa['version'] == VERSION and qa['engine_sha256'] == compiled['engine']['sha256']
                    and qa['compiled_inputs_sha256'] == compiled['sha256'], 'QA evidence differs: ' + suffix)
        require(contracts['passed'] == contracts['total'] == 24 and ui['editor']['passed'] == 10
                and 'manual-max' in ui['editor']['cases']
                and ui['tabs']['passed'] == 4, 'Incomplete API or UI evidence')
        effort = contracts['effort_fixture']
        require(effort['success'] is True and effort['engine_sha256'] == compiled['engine']['sha256']
                and effort['compiled_inputs_sha256'] == compiled['sha256']
                and effort['harness_sha256'] == rows['tools/check_0100_effort_runtime.py']['sha256']
                and effort['queued_during_active_turn'] is True
                and [(t['delivery'], t['requested']) for t in effort['turns']] == [
                    ('steer', 'xhigh'), ('steer', 'max'), ('steer', 'max'), ('steer', 'xhigh'), ('queue', 'max'),
                    ('steer', 'xhigh'), ('queue', 'max')]
                and all(t['requested'] == t['root'] == t['assistant'] and t['updates'] == [] for t in effort['turns']),
                'Compiled effort regression check failed')
        # check_0100_native.py writes a private result.json. Its manifest describes
        # the disposable stage, so bind the public summary to the two binaries.
        smoke = verifier.read_json_entry(archive, PREFIX + 'native-smoke.json')
        require(smoke.get('private', False) is False, 'Private native smoke result; supply a public summary')
        require(smoke.get('success') is True and ('status' not in smoke or smoke['status'] == 'passed')
                and smoke.get('version') == VERSION and smoke.get('host_sha256') == native['sha256']
                and smoke.get('engine_sha256') == compiled['engine']['sha256']
                and smoke.get('payload_sha256') == hashes['CatHorizon-Payload.zip']
                and smoke.get('tool_sha256') == rows['tools/check_0100_native.py']['sha256'], 'Native smoke evidence differs')
        require(smoke['firewall_rechecked'] is True and smoke['rules_removed'] is True and smoke['disposable_removed'] is True
                and all(smoke[p]['identity_verified'] is True and smoke[p]['tcp_samples'] > 0
                        and smoke[p]['exit_code'] == 0 and smoke[p]['forced_cleanup'] is False
                        and smoke[p]['native_workspace_saved'] is True and smoke[p]['remaining_processes'] == 0
                        and smoke[p]['absent_exit'] == 3 for p in ('initial', 'reopen'))
                and all(smoke[p][k] is True for p in ('second_process', 'activate_existing')
                        for k in ('wm_close_minimized', 'same_window', 'same_engine', 'same_document', 'draft_preserved'))
                and all(smoke['reopen'][k] is True for k in ('new_origin', 'active_draft_restored', 'final_edit_restored')),
                'Incomplete Windows lifecycle evidence')
    require(all(verifier.sha256(directory / name) == digest for name, digest in metadata.items()),
            'Distribution metadata changed during verification')
    summary = {'version': VERSION, 'artifacts': verified['artifacts'], 'metadata_sha256': metadata, 'payload_files': len(files),
               'source_files': len(rows), 'frozen_documents': len(DOCUMENTS), 'inputs': verified['sources']['v5_inputs_verified']}
    if snapshot:
        summary['snapshot'] = check_snapshot(snapshot, manifest)
    return summary, attachments


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path, nargs='?')
    parser.add_argument('--freeze-docs', action='store_true')
    parser.add_argument('--snapshot', type=Path)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    if args.freeze_docs:
        if args.directory or args.snapshot or args.output:
            parser.error('Use --freeze-docs alone, before packaging')
        print(json.dumps(freeze_documents()))
        return
    if not args.directory or args.output and not args.snapshot:
        parser.error('Supply the distribution directory; --output also requires a staged --snapshot')
    directory = args.directory.absolute()
    summary, attachments = check_release(directory, args.snapshot.absolute() if args.snapshot else None)
    if args.output:
        report = directory / 'final-delivery.json'
        require(not os.path.lexists(report), 'A delivery record already exists')
        assets = stage(directory, args.output.absolute(), summary, attachments)
        summary['assets_verified'] = len(assets)
        package.write_json(report, {**summary, 'schema_version': 1, 'assets': assets, 'success': True,
                                    'scope': 'Local export only', 'recorded_at_utc': datetime.now(timezone.utc).isoformat()})
    print(json.dumps(summary, ensure_ascii=False))


if __name__ == '__main__':
    main()
