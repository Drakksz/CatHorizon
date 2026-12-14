#!/usr/bin/env python3
"""Verify the pinned payload and run the native smoke on a disposable GitHub Windows VM only."""
from contextlib import contextmanager
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import uuid
import zipfile

import check_0100_native as qa


@contextmanager
def protect(host, engine, report):
    group = 'ch0100-' + uuid.uuid4().hex

    def rules(mode):
        cmd = [str(Path(os.environ['SystemRoot']) / 'System32/WindowsPowerShell/v1.0/powershell.exe'),
               '-NoProfile', '-NonInteractive', '-File', str(qa.ROOT / 'tools/run_0100_hosted.ps1'),
               '-GroupId', group, '-Mode', mode, '-DesktopExe', str(host), '-EngineExe', str(engine)]
        result = subprocess.run(cmd, capture_output=True, timeout=90)
        if result.returncode:
            trace = re.search(rb'CH0100_FIREWALL ([a-z]{1,20}) ([0-9]{1,5})', result.stderr)
            where = trace[0].decode('ascii') if trace else 'PowerShell'
            raise qa.CheckFailed(f'Firewall {mode}: {where} (exit {result.returncode})')
        if mode != 'Remove':
            return {Path(path) for path in json.loads(result.stdout)}

    try:
        protected = rules('Apply')
        qa.require({host, engine} <= protected and any(p.name.lower() == 'msedgewebview2.exe' for p in protected),
                   'Missing desktop or WebView2 block')
        report['firewall_images'] = len(protected)
        yield protected
        qa.require(protected == rules('Verify'), 'Firewall coverage changed')
        report['firewall_rechecked'] = True
    finally:
        rules('Remove')
        report['rules_removed'] = True


def extract(archive, pins):
    qa.require(qa.native.digest(archive) == pins['payload'], 'Wrong candidate ZIP')
    wanted = {'CatHorizon.exe': pins['host'], 'engine/opencode-cli.exe': pins['engine'],
              **{'engine/deps/' + name: digest for name, digest in qa.DEPS.items()}}
    target = archive.parent / 'candidate'
    target.mkdir(exist_ok=False)
    with zipfile.ZipFile(archive) as payload:
        for name, digest in wanted.items():
            qa.require(payload.namelist().count(name) == 1, 'Missing or repeated entry')
            dest = target / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            with payload.open(name) as src, dest.open('xb') as out:
                while block := src.read(1024 * 1024):
                    out.write(block)
            qa.require(qa.native.digest(dest) == digest, 'Wrong candidate file')
    return target


def main():
    expected = {'GITHUB_ACTIONS':'true', 'GITHUB_REPOSITORY':'Drakksz/CatHorizon',
                'GITHUB_REF':'refs/heads/qa/desktop-0100', 'GITHUB_EVENT_NAME':'push',
                 'QA_RUNNER':'github-hosted', 'RUNNER_OS':'Windows'}
    qa.require(sys.argv[1:] == ['--execute'] and sys.version_info[:2] == (3, 13) and
               all(os.environ.get(k) == v for k, v in expected.items()), 'Expected Windows 2025 hosted QA')
    # Elevated WebView2 ignores WEBVIEW2_* environment overrides. The companion
    # runner script pins the same port through a temporary HKLM policy.
    os.environ['CATHORIZON_FIXED_CDP_PORT'] = '49222'
    pins = {k: qa.sha256(os.environ['QA_' + k.upper()]) for k in ('payload', 'host', 'engine', 'tool')}
    qa.require(qa.native.digest(qa.__file__) == pins['tool'], 'Native test identity differs')
    target = extract(qa.ROOT / 'dist/CatHorizon-Payload.zip', pins)
    args = qa.arguments(['--execute', '--host', str(target/'CatHorizon.exe'), '--host-sha256', pins['host'],
                         '--engine', str(target/'engine/opencode-cli.exe'), '--engine-sha256', pins['engine'],
                         '--deps', str(target/'engine/deps')])
    report = dict(status='failed', step='preflight')
    summary = dict(version=qa.VERSION, pins=pins, commit=os.environ['GITHUB_SHA'], run=os.environ['GITHUB_RUN_ID'],
                   attempt=os.environ['GITHUB_RUN_ATTEMPT'], utc=datetime.now(timezone.utc).isoformat())
    try:
        qa.run(args, report, containment=protect)
    except Exception as exc:
        report['status'] = 'failed'
        summary['failure'] = qa.failure_trace(exc)
    for key in ('step', 'status', 'firewall_images', 'firewall_rechecked', 'rules_removed', 'disposable_removed'):
        if key in report:
            summary[key] = report[key]
    for phase in ('initial', 'second_process', 'activate_existing', 'reopen'):
        src = report.get(phase, {})
        summary[phase] = {k: v for k, v in src.items() if k in (
            'identity_verified', 'tcp_samples', 'blocked_external', 'blocked_submissions', 'route_errors',
            'wm_close_minimized', 'same_window', 'same_engine', 'same_document', 'draft_preserved', 'new_origin',
            'active_draft_restored', 'final_edit_restored', 'native_workspace_saved', 'exit_code', 'forced_cleanup',
            'remaining_processes', 'quit_seconds', 'total_processes')}
        if 'absent_probe' in src:
            summary[phase]['absent_exit'] = src['absent_probe'].get('exit_code')
    print('CH0100_RESULT ' + json.dumps(summary, separators=(',', ':')))
    return 0 if report['status'] == 'passed' and report['firewall_rechecked'] and report['rules_removed'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
