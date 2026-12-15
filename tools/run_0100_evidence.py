#!/usr/bin/env python3
"""Build the public 0.10.0 QA summaries strictly from verified local results.

The original browser reports, screenshots and installer environment stay private.
Run after --select-manifest. Without --write this only checks the selected inputs.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path
import re
import zipfile

import check_0100_build as build
import package_release as package
import verify_release as verify
from run_0100_delivery import PREFIX, ROOT, VERSION, require, public_text


def read(path):
    package.checked_regular_file(path)
    return json.loads(path.read_bytes().decode('utf-8-sig'))


def private(path):
    path = path.absolute()
    require(path.is_relative_to(ROOT / 'analysis') and path.relative_to(ROOT / 'analysis').parts[0].startswith('qa-0100-')
            and '..' not in path.parts and path.suffix == '.json', 'Expected a private QA report')
    return read(path)


def cleanup(report):
    data = report['cleanup']
    require(data['exited'] is True and data['tree_termination_confirmed'] is True, 'Incomplete engine cleanup')
    return {key: data[key] for key in ('exited','tree_termination_confirmed','forced_owned_job') if key in data}


def browser(path, tool, cases, pins, web):
    data = private(path)
    require(data['version'] == VERSION and data['success'] is True and data['private'] is True and
            data['engine'] == dict(version=VERSION, sha256=pins['engine_sha256'], manifest_sha256=pins['compiled_inputs_sha256'])
            and data['harness_sha256'] == verify.sha256(ROOT / tool), 'Wrong browser evidence: ' + tool)
    require(list(data['cases']) == cases and data['assets'] and all(web[key] == sha for key, sha in data['assets'].items()),
            'Unexpected browser suite or asset bytes')
    require(re.fullmatch(r'[0-9.]+', data['chromium']), 'Invalid Chromium version')
    shots = {p.name:verify.sha256(p) for p in path.parent.glob('*.png') if package.checked_regular_file(p)}
    if tool.endswith('_ui.py'):
        require(data['backend'] == 'engine' and data['passed'] == len(cases) and data['screenshots'] == shots
                and len(shots) == 26, 'Missing compiled editor evidence')
        for case, result in data['cases'].items():
            require(result['success'] is True and not result['errors'] and not result['blocked'] and not result['unhandled']
                    and result['recorded_posts'] == (0 if case == 'startup' else 2), 'Unexpected editor result')
    else:
        require(data['native'] == 'mock' and set(shots) == {'session.png','draft.png','preview.png','reused.png'},
                'Missing tab evidence')
    return dict(tool=tool, harness_sha256=data['harness_sha256'], report_sha256=verify.sha256(path),
                cases=cases, passed=len(cases), distinct_assets=len(data['assets']), screenshots=len(shots),
                chromium=data['chromium'], cleanup=cleanup(data))


def wizard(path, directory, pins, native):
    data = private(path)
    setup, payload = directory / 'CatHorizon-Setup.exe', directory / 'CatHorizon-Payload.zip'
    setup_hash = build.identity(setup)['sha256']
    payload_hash = build.identity(payload)['sha256']
    checked = verify.verify_archive(payload, 'package-manifest.json')
    require(checked['version'] == VERSION and checked['engine_sha256'] == pins['engine_sha256'] and
            verify.verify_embedded_payload(setup, payload)['exact_bytes_embedded'], 'Wrong setup or engine')
    with zipfile.ZipFile(payload) as source:
        files = verify.records_by_path(verify.read_json_entry(source, 'package-manifest.json'), 'payload')
        require(files['CatHorizon.exe']['sha256'] == native['sha256'], 'Wrong host in payload')
        manifest = hashlib.sha256(source.read('package-manifest.json')).hexdigest()
    product = data['expected_product']
    require(data['phase'] == 'complete' and data['status'] == 'passed' and not data['errors'] and
            data['product_modified'] is False and data['installation_executed'] is False and
            data['input']['actual_sha256'] == data['input']['expected_sha256'] == data['snapshot']['sha256'] == setup_hash and
            data['input']['unchanged_after_run'] and data['snapshot']['unchanged_after_run'] and
            product['version'] == VERSION and product['payload_sha256'] == payload_hash and
            product['manifest_sha256'] == manifest and product['exact_bytes_embedded'] and data['cleanup']['root_stopped'],
            'Wrong wizard identity or result')
    checks = data['checks']
    require(len(checks) == 13 and all(v is True and re.fullmatch('[a-z0-9_]+', k) for k,v in checks.items()),
            'Incomplete wizard checks')
    return dict(version=VERSION, tool='tools/smoke_installer_ui.py', report_sha256=verify.sha256(path), setup_sha256=setup_hash,
                payload_sha256=payload_hash, manifest_sha256=manifest, checks_passed=len(checks), checks=checks,
                installation_executed=False, product_modified=False,
                cleanup={k:data['cleanup'][k] for k in ('wm_close_sent','forced_owned_job','root_exit_code','root_stopped')},
                scope='Real WebView2 wizard, installation action intercepted. No installation or network setup.', success=True)


def collect(args):
    build.inputs()
    build.build(args.build, False)
    directory = ROOT / 'source/.cathorizon-build' / args.build
    report = directory / 'build-result.json'
    result = read(report)
    selected = ROOT / (PREFIX + 'engine-inputs.json')
    facts = read(ROOT / (PREFIX + 'engine-verification.json'))
    cli = directory / 'cli/cli-windows-x64'
    require(facts == {**verify.verify_build_inputs_file(selected, cli/'bin/opencode.exe', ROOT/'source', VERSION),
                      'success':True} and facts['sha256'] == verify.sha256(cli/'cathorizon-source-inputs.json'),
            'Canonical build and verification mismatch')
    pins = dict(engine_sha256=facts['engine']['sha256'], compiled_inputs_sha256=facts['sha256'])
    web = {row['path'].removeprefix('packages/v5-web/assets/'):row['sha256'] for row in read(selected)['web_inputs']}
    native = read(ROOT / (PREFIX + 'native-build.json'))
    require(native['version'] == VERSION and build.identity(ROOT/'dist/native/CatHorizon.exe') ==
            {k:native[k] for k in ('bytes','sha256')}, 'Unexpected native binary')
    engine = {key: result[key] for key in ('baseCommit','buildRevision','variant','target','bun','started','finished',
                                          'success','exitCode','testsRun','productStarted','dependenciesInstalled')}
    engine.update(local_build_result_sha256=verify.sha256(report), verification=PREFIX+'engine-verification.json',
                  command='powershell -NoProfile -File tools/build_source.ps1 -Target Cli -Version 0.10.0',
                  artifacts=[dict(path=name, **facts['engine']) for name in ('cathorizon.exe','opencode.exe')])
    ui = dict(**pins, engine_build_revision=args.build, success=True, full_manual_screenshot_review=False,
              installed_application_tested=False, remote_inference_tested=False,
              scope='Pinned compiled V5 static assets in Chromium. Synthetic session API, models and desktop bridge.',
              editor=browser(args.editor, 'tools/check_0100_ui.py',
                             ['startup','max','xhigh','high','disabled','return','levels','manual','manual-max','small'], pins, web),
              tabs=browser(args.tabs, 'tools/check_0100_tabs.py',
                           ['four_fresh_contexts','preview_and_origin_reuse','missing_selection','isolated_preview'], pins, web))
    api = private(args.api)
    require(api['engine_sha256'] == pins['engine_sha256'] and api['success'] is True and api['isolated_profile'] is True
            and api['remote_model_calls'] == api['real_pc_actions'] == 0 and len(api['checks']) == 24
            and all(c['passed'] is True for c in api['checks']), 'Incomplete engine API checks')
    effort = private(args.effort)
    require(all(effort[k] == v for k,v in pins.items()) and effort['success'] is True and effort['version'] == VERSION
            and effort['queued_during_active_turn'] is True and not effort['errors'] and
            effort['harness_sha256'] == verify.sha256(ROOT/'tools/check_0100_effort_runtime.py'), 'Wrong effort evidence')
    from check_0100_effort_runtime import TURNS
    require(effort['turns'] == [dict(delivery=mode, requested=level, assistant=level, root=level, updates=[])
                                for mode,level in TURNS], 'Responses wire mismatch')
    wire = {k:effort[k] for k in ('version','utc','harness_sha256','turns','queued_during_active_turn','success')}
    wire.update(pins, report_sha256=verify.sha256(args.effort), cleanup=cleanup(effort),
                scope='Synthetic Xingchi Responses SSE. Medium default, same session, idle and busy queue; no upstream inference.')
    contracts = dict(**pins, runtime_tool='tools/check_current_runtime.py', version_argument='--version '+VERSION,
                     report_sha256=verify.sha256(args.api), timestamp=api['timestamp'], passed=len(api['checks']),
                     total=len(api['checks']), isolated_profile=True, remote_model_calls=0, real_pc_actions=0,
                     scope='Includes repeated HTTP status checks, PID/version, authentication, modes, rules, OFF and pairing.',
                     cleanup=cleanup(api), effort_fixture=wire, success=True)
    return {'engine-build':engine, 'compiled-ui':ui, 'compiled-contracts':contracts,
            'setup-ui':wizard(args.wizard, args.candidate, pins, native)}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--build', required=True)
    for name in ('editor','tabs','api','effort','wizard','candidate'):
        parser.add_argument('--'+name, type=Path, required=True)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    results = collect(args)
    outputs = {}
    for name, fields in results.items():
        path = ROOT / (PREFIX + name + '.json')
        document = dict(schema_version=1, responsible='coordinator', **fields)
        document.setdefault('version', VERSION)
        public_text(json.dumps(document).encode(), name)
        require(not path.exists() or read(path) == document, 'Existing, different report: ' + name)
        outputs[path] = document
    for path, document in outputs.items():
        if args.write and not path.exists():
            package.write_json(path, document)
        print(path.name, build.identity(path) if args.write else 'checked')
