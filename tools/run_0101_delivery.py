#!/usr/bin/env python3
"""Verify the 0.10.1 release, compare the Git index and stage only the public attachments."""
import json
from pathlib import Path
from unittest.mock import patch
import zipfile

import run_0100_delivery as previous
from run_0100_delivery import (ARTIFACTS, DISTRIBUTION, GUIDES, check_snapshot, identity, package,
                               public_text, require, verifier, export)
from check_0101_build import VERSION, ROOT, PREFIX
from check_0101_runtime import SCENARIOS, wire

FREEZE = PREFIX + 'docs-final.json'
NOTES = PREFIX + 'release-notes.md'
VALIDATION = f'analysis/version-{VERSION}-validation.md'
DOCUMENTS = (*GUIDES, VALIDATION, NOTES)
REPORTS = tuple(p.replace('0.10.0', VERSION) for p in previous.REPORTS)
EXTRA_TOOLS = tuple('tools/' + name for name in (
    'sync_0101_provenance.py', 'test_0101_provenance.py', 'register_0101_inputs.py', 'check_0101_baseline.py',
    'check_0101_build.py', 'check_0101_native.py', 'check_0101_hosted.py', 'run_0101_hosted.ps1',
    'check_0101_runtime.py', 'check_0101_ui.py', 'check_0101_tabs.py', 'check_0101_enhancer.py',
    'check_0101_updater.ts', 'run_0101_delivery.py', 'run_0101_evidence.py', 'check_0101_publication.py',
    'run_0101_ci.py', 'check_0101_cleanup.py'))


TAB_CASES = {'startup_200','startup_503','startup_404','close_during_lookup','legacy_to_current',
             'legacy_preview_loss_reproduced','preview_home','opt_in_recovery_then_close_all',
             'legacy_close_not_auto_opened','legacy_empty_opt_in_then_close_all',
             'reused_port_after_close_and_edit','reload_after_rejected_close'}


def expected_cases(tool):
    if tool == 'tabs':
        return TAB_CASES
    if tool == 'ui':
        from check_0101_ui import ROUTES, CASES
        return {f'{route}-{case}' for route in ROUTES for case in CASES}
    require(tool == 'enhancer', 'Unexpected test suite')
    from check_0101_enhancer import CASES
    return set(CASES)


def validate_native(smoke):
    require(smoke.get('version') == VERSION and smoke['status'] == 'passed' and smoke['step'] == 'complete'
            and smoke['firewall_rechecked'] and smoke['rules_removed'] and smoke['disposable_removed'],
            'Incomplete Windows isolation or cleanup')
    for name in ('initial', 'reopen'):
        phase = smoke[name]
        require(all(phase[k] is True for k in ('identity_verified', 'no_internal_buttons', 'system_close_minimized',
                                                'exit_confirmed','normal_confirmation','native_workspace_saved')) and phase['tcp_samples'] > 0
                and not phase['blocked_submissions'] and not phase['route_errors'] and phase['exit_code'] == 0
                and phase['absent_exit'] == 3 and phase['forced_cleanup'] is False and not phase['remaining_processes'],
                'Native close, exit or persistence check failed: '+name)
    require(all(smoke['initial'][k] is True for k in ('alt_f4_minimized','maximized_restored','exit_cancelled','shortcut_cancelled'))
            and all(smoke['reopen'][k] is True for k in ('new_origin','active_draft_restored','final_edit_restored'))
            and all(smoke[p][k] is True for p in ('second_process','activate_existing') for k in
                    ('wm_close_minimized','same_window','same_document','same_engine','draft_preserved')),
            'Incomplete native activation or recovery evidence')


def validate_wire(result):
    require(result['success'] and result['version'] == VERSION and result['gateway_posts'] == SCENARIOS
            and result['queued_during_active_turn'] and result['phase'] == 'complete' and
            result['turns'] == [dict(delivery=mode, requested=level, assistant=level, root=level, updates=[])
                                for mode,level in wire.TURNS], 'Gateway retries or queued effort differ')


def settings():
    return patch.multiple(previous, VERSION=VERSION, PREFIX=PREFIX, FREEZE=FREEZE, NOTES=NOTES, VALIDATION=VALIDATION,
                          DOCUMENTS=DOCUMENTS, REPORTS=REPORTS, EXTRA_TOOLS=EXTRA_TOOLS, __doc__=__doc__)


def check_release(directory: Path, snapshot):
    for name in DISTRIBUTION:
        package.checked_regular_file(directory / name)
    metadata = {n:verifier.sha256(directory/n) for n in DISTRIBUTION if n not in ARTIFACTS}
    verified = verifier.verify(directory)
    release = json.loads(public_text((directory/'release.json').read_bytes(), 'release.json'))
    integrity = json.loads(public_text((directory/'integrity-verification.json').read_bytes(), 'integrity'))
    hashes = {item['name']:item['sha256'] for item in verified['artifacts']}
    require(release['name'] == 'CatHorizon' and release['version'] == VERSION and release['integrityVerified'] is True
            and release['integrityReport'] == 'integrity-verification.json' and integrity == {**verified,'directory':'.'}
            and {row['path'] for row in release['artifacts']} == set(ARTIFACTS)
            and release['validatedInstallerSha256'] == hashes['CatHorizon-Setup.exe'], 'Release identity mismatch')
    compiled = verified['sources']['compiled_build_inputs']
    with zipfile.ZipFile(directory/'CatHorizon-Payload.zip') as payload:
        files = verifier.records_by_path(verifier.read_json_entry(payload,'package-manifest.json'), 'payload')
        package_hash = identity(payload.read('package-manifest.json'))['sha256']
    with zipfile.ZipFile(directory/'CatHorizon-Source.zip') as archive, settings():
        manifest = verifier.read_json_entry(archive,'source-manifest.json')
        rows = verifier.records_by_path(manifest, 'source archive')
        attachments = previous.public_attachments(archive, rows)
        require(len(attachments) + len(DISTRIBUTION) == 28, 'Wrong attachment count')
        def report(key):
            data = verifier.read_json_entry(archive, PREFIX+key+'.json')
            require(data['version'] == VERSION and not data.get('private'), 'Wrong report: '+key)
            return data
        native, wizard, smoke = report('native-build'), report('setup-ui'), report('native-smoke')
        require(wizard['success'] and wizard['installation_executed'] is False and wizard['product_modified'] is False
                and wizard['checks_passed'] == len(wizard['checks']) == 13 and all(v is True for v in wizard['checks'].values())
                and wizard['setup_sha256'] == hashes['CatHorizon-Setup.exe'] and wizard['manifest_sha256'] == package_hash
                and wizard['payload_sha256'] == hashes['CatHorizon-Payload.zip'], 'Wizard does not match Setup')
        require(files['CatHorizon.exe']['sha256'] == native['sha256'] == smoke['host_sha256'] and
                files['CatHorizon.exe']['size'] == native['bytes'] and smoke['success'] and
                smoke['engine_sha256'] == compiled['engine']['sha256'] and smoke['payload_sha256'] == wizard['payload_sha256']
                and smoke['tool_sha256'] == rows['tools/check_0101_native.py']['sha256'], 'Native binaries or checks differ')
        validate_native(smoke)
        ui, contracts = report('compiled-ui'), report('compiled-contracts')
        runtime = contracts['effort_fixture']
        for result in (ui, contracts, runtime):
            require(result['success'] is True and result['engine_sha256'] == compiled['engine']['sha256'] and
                    result['compiled_inputs_sha256'] == compiled['sha256'], 'Compiled QA identity mismatch')
        for name,tool in (('editor','ui'),('tabs','tabs'),('enhancer','enhancer')):
            item = ui[name]
            expected = expected_cases(tool)
            require(item['passed'] == len(item['cases']) == len(expected) and set(item['cases']) == expected
                    and item['screenshots'] > 0 and
                    item['harness_sha256'] == rows['tools/check_0101_'+tool+'.py']['sha256'], 'Incomplete browser QA: '+name)
        require(contracts['passed'] == contracts['total'] == 24 and runtime['harness_sha256'] ==
                rows['tools/check_0101_runtime.py']['sha256'], 'Incomplete API or effort QA')
        validate_wire(runtime)
        team = report('team')['auxiliaries']
        require(len(team) == 5 and {x['number'] for x in team} == set(range(1,6)) and
                all(x['status'] == 'completed' and x['result'] for x in team), 'Incomplete team record')
    require(all(verifier.sha256(directory/n) == digest for n,digest in metadata.items()), 'Metadata changed during verification')
    summary = dict(version=VERSION, artifacts=verified['artifacts'], metadata_sha256=metadata, payload_files=len(files),
                   source_files=len(rows), frozen_documents=len(DOCUMENTS), inputs=verified['sources']['v5_inputs_verified'])
    if snapshot:
        summary['snapshot'] = check_snapshot(snapshot, manifest)
    return summary, attachments


if __name__ == '__main__':
    with settings(), patch.object(previous, 'check_release', check_release):
        previous.main()
