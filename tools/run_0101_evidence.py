#!/usr/bin/env python3
"""Bind 0.10.1 public summaries to the engine, Windows job and actual QA receipts."""
import argparse
import io
import json
from pathlib import Path
import re
import subprocess
from unittest.mock import patch
import zipfile

import check_0101_build as build
import check_0101_enhancer as enhancer
import run_0100_evidence as base
from check_0100_publication import REPO, gh
from run_0100_evidence import read, cleanup
from run_0101_delivery import (ROOT, PREFIX, VERSION, identity, package, public_text,
                               require, validate_native, validate_wire, verifier as verify)
from run_0101_ci import QA, BASE, FILES, render_workflow
from run_0101_delivery import expected_cases


def private(path):
    path = path.absolute()
    name = path.relative_to(ROOT / 'analysis')
    require(len(name.parts) >= 2 and name.parts[0].startswith('qa-0101-') and '..' not in name.parts
            and name.suffix == '.json', 'Expected private 0.10.1 evidence')
    return read(path)


def assets(report, manifest):
    table = {r['path'].removeprefix('packages/v5-web/assets/'):r['sha256'] for r in manifest['web_inputs']}
    return 'index.html' in report and all(table.get(k) == v for k,v in report.items())


def browser(path, tool, pins, manifest):
    data = private(path)
    cases = list(data['cases'])
    expected = expected_cases(tool)
    require(set(cases) == expected and len(cases) == len(expected), 'Missing or duplicate cases: '+tool)
    name = 'tools/check_0101_' + tool + '.py'
    engine = dict(data['engine'])
    for key in ('sha256', 'manifest_sha256'):
        engine[key] = engine[key].lower()
    require(data['success'] is True and data['private'] is True and data['version'] == VERSION
            and engine == dict(version=VERSION, sha256=pins['engine_sha256'],
                                       manifest_sha256=pins['compiled_inputs_sha256'])
            and data['harness_sha256'] == verify.sha256(ROOT/name) and not data.get('preview')
            and assets(data['assets'], manifest) and re.fullmatch(r'[0-9.]+', data['chromium']),
            'Incorrect compiled UI identity: '+tool)
    shots = {f.name:verify.sha256(f) for f in path.parent.glob('*.png') if package.checked_regular_file(f)}
    require(shots and shots == data['screenshots'] and not any('failure' in f for f in shots),
            'Missing or changed screenshot: '+tool)
    if tool == 'tabs':
        old = ROOT/'analysis/release-0.10.0-engine-inputs.json'
        require(data['native'] == 'mock'
                and data['legacy']['manifest_sha256'] == verify.sha256(old)
                and data['legacy']['verified_after'] == len(data['legacy']['assets'])
                and assets(data['legacy']['assets'], read(old)) and all(re.fullmatch('[a-z0-9_]+', c) for c in cases)
                and {'conversations-after.png','conversations-before.png','manual-recovery.png'} <= shots.keys(),
                'Missing actual legacy-to-current regression evidence')
    else:
        require(data['passed'] == len(expected) and data['backend'] == 'engine',
                'Incomplete browser run: '+tool)
        for case, row in data['cases'].items():
            if tool == 'ui' and case.endswith('-queue'):
                require(row['success'] is True and not row['errors'] and not row['blocked']
                        and row['checks'] == ['confirmation','variant-only','provider','model','reorder'],
                        'Incomplete queue validation: '+case)
                continue
            require(row['success'] is True and not any(row[k] for k in ('errors','unhandled','blocked')),
                    'Failed case: '+case)
            if tool == 'ui':
                require(row['recorded_posts'] == (0 if case.endswith('-draft') else 2), 'Unexpected effort POST')
            elif case in enhancer.TYPING:
                require(row['posts'] == 0, 'Stale edit was sent')
        if tool == 'enhancer':
            require(data['real_model_calls'] == 0, 'Unexpected external call')
    return dict(tool=name, harness_sha256=data['harness_sha256'], report_sha256=verify.sha256(path),
                cases=cases, passed=len(cases), distinct_assets=len(data['assets']), screenshots=len(shots),
                chromium=data['chromium'], cleanup=cleanup(data))


def hosted(run, pins):
    endpoint = f'repos/{REPO}/actions/runs/{run}'
    job = json.loads(gh(endpoint))
    commit = job['head_sha']
    require(job['head_branch'] == 'qa/desktop-0101' and job['event'] == 'push' and job['id'] == run
            and job['actor']['login'] == 'Drakksz' and job['conclusion'] == 'success'
            and job['path'] == '.github/workflows/desktop-0101.yml'
            and commit == subprocess.check_output(['git','-C',str(QA),'rev-parse','HEAD']).decode().strip(),
            'Wrong hosted run or commit')
    for name in (*BASE, *FILES):
        blob = subprocess.check_output(['git','-C',str(QA),'cat-file','blob',commit+':tools/'+name])
        require(identity(blob) == build.identity(ROOT/'tools'/name), 'Hosted QA files changed: '+name)
    workflow = subprocess.check_output(['git','-C',str(QA),'cat-file','blob',commit+':'+job['path']])
    asset, = re.findall(rb"(?m)^      QA_ASSET: '([1-9][0-9]*)'$", workflow)
    config = {'QA_'+key.upper():value for key,value in pins.items()}
    require(workflow == render_workflow({**config, 'QA_ASSET':asset.decode()}), 'Workflow differs from reviewed template')
    logs = gh(endpoint+'/logs')
    results = []
    with zipfile.ZipFile(io.BytesIO(logs)) as archive:
        for item in archive.infolist():
            require(item.file_size <= 8 * 1024 * 1024, 'Hosted log exceeds bound')
            for raw in archive.read(item).splitlines():
                if b'CH0101_RESULT {' in raw:
                    results.append(json.loads(raw.split(b'CH0101_RESULT ',1)[1]))
    require(results and all(item == results[0] for item in results), 'Missing or conflicting Windows evidence')
    data = results[0]
    require(data['pins'] == pins and data['commit'] == commit and data['run'] == str(run)
            and data['attempt'] == str(job['run_attempt']), 'Hosted test input mismatch')
    validate_native(data)
    summary = {k:data[k] for k in ('version','status','step','run','attempt','commit','utc','firewall_images',
                                   'firewall_rechecked','rules_removed','disposable_removed')}
    for phase in ('initial','reopen','second_process','activate_existing'):
        require(all(re.fullmatch('[a-z0-9_]+', k) and type(v) in (bool,int,float) for k,v in data[phase].items()),
                'Only numeric and boolean phase metrics are public')
        summary[phase] = data[phase]
    summary.update({k+'_sha256':v for k,v in pins.items()}, success=True, workflow_sha256=identity(workflow)['sha256'],
                   scope='Windows VM: native SC_CLOSE, Alt+F4, --request-exit, confirmation, cross-origin draft. '
                         'No mouse interaction with Explorer, personal installation or provider inference.')
    return summary


def collect(args):
    with build.bindings():
        build.base.inputs()
        build.base.build(args.build, False)
    root = ROOT/'source/.cathorizon-build'/args.build
    cli = root/'cli/cli-windows-x64'
    selected = ROOT/(PREFIX+'engine-inputs.json')
    manifest = read(selected)
    facts = read(ROOT/(PREFIX+'engine-verification.json'))
    require(facts == {**verify.verify_build_inputs_file(selected,cli/'bin/opencode.exe',ROOT/'source',VERSION),
                      'success': True} and facts['sha256'] == verify.sha256(cli/'cathorizon-source-inputs.json'),
            'Build receipt mismatch')
    pins = dict(engine_sha256=facts['engine']['sha256'], compiled_inputs_sha256=facts['sha256'])
    raw = read(root/'build-result.json')
    engine = {k:raw[k] for k in ('baseCommit','buildRevision','variant','target','bun','started','finished',
                                 'success','exitCode','testsRun','productStarted','dependenciesInstalled')}
    engine.update(local_build_result_sha256=verify.sha256(root/'build-result.json'),
                  verification=PREFIX+'engine-verification.json',
                  command='powershell -NoProfile -File tools/build_source.ps1 -Target Cli -Version '+VERSION,
                  artifacts=[dict(path=n, **facts['engine']) for n in ('cathorizon.exe','opencode.exe')])
    ui = dict(**pins, engine_build_revision=args.build, success=True, installed_application_tested=False,
              remote_inference_tested=False, scope='Pinned V5 assets in Chromium against synthetic local APIs.',
              editor=browser(args.editor,'ui',pins,manifest), tabs=browser(args.tabs,'tabs',pins,manifest),
              enhancer=browser(args.enhancer,'enhancer',pins,manifest))
    api = private(args.api)
    require(api['engine_sha256'] == pins['engine_sha256'] and api['success'] is True and api['isolated_profile'] is True
            and api['remote_model_calls'] == api['real_pc_actions'] == 0 and len(api['checks']) == 24
            and all(c['passed'] is True for c in api['checks']), 'Incomplete engine API checks')
    runtime = private(args.runtime)
    validate_wire(runtime)
    require(all(runtime[k] == v for k,v in pins.items()) and not runtime['errors'] and
            runtime['harness_sha256'] == verify.sha256(ROOT/'tools/check_0101_runtime.py'), 'Wrong wire evidence')
    wire = {key:runtime[key] for key in ('version','utc','turns','gateway_posts','harness_sha256',
                                         'queued_during_active_turn','phase','success')}
    wire.update(pins, report_sha256=verify.sha256(args.runtime), cleanup=cleanup(runtime),
                scope='Synthetic loopback Responses HTTP and SSE with fixed model and effort; no external inference.')
    contracts = dict(**pins, runtime_tool='tools/check_current_runtime.py', version_argument='--version '+VERSION,
                     report_sha256=verify.sha256(args.api), timestamp=api['timestamp'], passed=len(api['checks']),
                     total=len(api['checks']), isolated_profile=True, remote_model_calls=0, real_pc_actions=0,
                     cleanup=cleanup(api), effort_fixture=wire, success=True)
    native = read(ROOT/(PREFIX+'native-build.json'))
    require(native['version'] == VERSION and build.identity(build.HOST) == {k:native[k] for k in ('bytes','sha256')},
            'Unexpected native binary')
    with patch.multiple(base, private=private, VERSION=VERSION):
        wizard = base.wizard(args.wizard,args.candidate,pins,native)
    result = {'engine-build':engine,'compiled-ui':ui,'compiled-contracts':contracts,'setup-ui':wizard}
    if args.run:
        result['native-smoke'] = hosted(args.run, dict(host=native['sha256'], engine=pins['engine_sha256'],
                                        payload=wizard['payload_sha256'], tool=verify.sha256(ROOT/'tools/check_0101_native.py')))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--build', required=True)
    for flag in ('editor','tabs','enhancer','api','runtime','wizard','candidate'):
        parser.add_argument('--'+flag, required=True, type=Path)
    parser.add_argument('--run', type=int)
    parser.add_argument('--write', action='store_true')
    args = parser.parse_args()
    if args.write and not args.run:
        parser.error('A completed hosted --run is required to write receipts')
    outputs = {}
    for name, data in collect(args).items():
        target = ROOT/(PREFIX+name+'.json')
        document = dict(schema_version=1, responsible='coordinator', **data)
        document.setdefault('version', VERSION)
        public_text(json.dumps(document, ensure_ascii=False).encode(), name)
        require(not target.exists() or read(target) == document, 'Preserve existing report: '+name)
        outputs[target] = document
    for path, data in outputs.items():
        if args.write and not path.exists():
            package.write_json(path, data)
        print(path.name, build.identity(path) if args.write else 'checked')
