#!/usr/bin/env python3
"""Hosted Windows-only 0.10.1 test of the uploaded candidate with a disposable profile."""
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import sys
import uuid

import check_0100_hosted as base
from check_0101_native import VERSION, bindings, qa, require


@contextmanager
def protect(host, engine, report):
    group = 'ch0100-' + uuid.uuid4().hex  # Same temp prefix as the shared native harness.
    script = qa.ROOT / 'tools/run_0101_hosted.ps1'
    def rules(mode):
        cmd = [str(Path(os.environ['SystemRoot']) / 'System32/WindowsPowerShell/v1.0/powershell.exe'),
               '-NoProfile', '-NonInteractive', '-File', str(script), '-GroupId', group, '-Mode', mode,
               '-DesktopExe', str(host), '-EngineExe', str(engine)]
        result = subprocess.run(cmd, capture_output=True, timeout=90)
        require(result.returncode == 0, 'Hosted isolation failed: ' + mode)
        if mode != 'Remove':
            return {Path(path) for path in json.loads(result.stdout)}
    try:
        protected = rules('Apply')
        require({host, engine} <= protected and any(p.name.lower() == 'msedgewebview2.exe' for p in protected),
                'Missing desktop or WebView2 block')
        report['firewall_images'] = len(protected)
        yield protected
        require(protected == rules('Verify'), 'Firewall coverage changed')
        report['firewall_rechecked'] = True
    finally:
        rules('Remove')
        report['rules_removed'] = True


def main():
    expected = {'GITHUB_ACTIONS':'true', 'GITHUB_REPOSITORY':'Drakksz/CatHorizon',
                'GITHUB_REF':'refs/heads/qa/desktop-0101', 'GITHUB_EVENT_NAME':'push',
                'QA_RUNNER':'github-hosted', 'RUNNER_OS':'Windows', 'GITHUB_ACTOR':'Drakksz'}
    require(sys.argv[1:] == ['--execute'] and sys.version_info[:2] == (3, 13) and
            all(os.environ.get(k) == v for k, v in expected.items()), 'Disposable Windows runner required')
    os.environ['CATHORIZON_FIXED_CDP_PORT'] = '49222'
    pins = {k: qa.sha256(os.environ['QA_' + k.upper()]) for k in ('payload', 'host', 'engine', 'tool')}
    require(qa.native.digest(qa.ROOT / 'tools/check_0101_native.py') == pins['tool'], 'Test harness differs')
    target = base.extract(qa.ROOT / 'dist/CatHorizon-Payload.zip', pins)
    args = qa.arguments(['--execute', '--host', str(target/'CatHorizon.exe'), '--host-sha256', pins['host'],
                         '--engine', str(target/'engine/opencode-cli.exe'), '--engine-sha256', pins['engine'],
                         '--deps', str(target/'engine/deps')])
    report = dict(status='failed', step='preflight')
    summary = dict(version=VERSION, pins=pins, commit=os.environ['GITHUB_SHA'], run=os.environ['GITHUB_RUN_ID'],
                   attempt=os.environ['GITHUB_RUN_ATTEMPT'], utc=datetime.now(timezone.utc).isoformat())
    try:
        with bindings():
            qa.run(args, report, containment=protect)
    except Exception as exc:
        report['status'] = 'failed'
        summary['failure'] = qa.failure_trace(exc)
    for key in ('step','status','firewall_images','firewall_rechecked','rules_removed','disposable_removed'):
        if key in report:
            summary[key] = report[key]
    for phase in ('initial','second_process','activate_existing','reopen'):
        src = report.get(phase, {})
        summary[phase] = {k:v for k,v in src.items() if k in (
            'identity_verified','tcp_samples','blocked_external','blocked_submissions','route_errors',
            'wm_close_minimized','same_window','same_engine','same_document','draft_preserved','new_origin',
            'active_draft_restored','final_edit_restored','native_workspace_saved','exit_code','forced_cleanup',
            'remaining_processes','quit_seconds','total_processes','no_internal_buttons','system_close_minimized','normal_confirmation',
            'maximized_restored','alt_f4_minimized','exit_confirmed','exit_cancelled','shortcut_cancelled')}
        if 'absent_probe' in src:
            summary[phase]['absent_exit'] = src['absent_probe'].get('exit_code')
    print('CH0101_RESULT ' + json.dumps(summary, separators=(',', ':')))
    return int(report['status'] != 'passed' or not report['firewall_rechecked'] or not report['rules_removed'])


if __name__ == '__main__':
    raise SystemExit(main())
