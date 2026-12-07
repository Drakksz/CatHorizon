"""Run local profile persistence and production hooks in an isolated profile."""
from pathlib import Path
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).absolute().parents[1]
BUN = Path(os.environ['LOCALAPPDATA']) / 'npm-cache/_npx/9ec17c29a94a501f/node_modules/bun/bin/bun.exe'
run = Path(tempfile.mkdtemp(prefix='cathorizon-generation-', dir=Path(os.environ['LOCALAPPDATA']) / 'Temp/opencode'))
environment = {key: value for key, value in os.environ.items() if key.upper() in {
    'SYSTEMROOT', 'WINDIR', 'COMSPEC', 'PATHEXT', 'PROCESSOR_ARCHITECTURE', 'NUMBER_OF_PROCESSORS', 'SYSTEMDRIVE',
}}
environment['PATH'] = str(BUN.parent) + os.pathsep + str(Path(os.environ['SystemRoot']) / 'System32')
for name in ['HOME', 'USERPROFILE', 'OPENCODE_TEST_HOME', 'APPDATA', 'LOCALAPPDATA', 'XDG_CONFIG_HOME',
             'XDG_DATA_HOME', 'XDG_CACHE_HOME', 'XDG_STATE_HOME', 'OPENCODE_CONFIG_DIR', 'TEMP', 'TMP', 'TMPDIR']:
    directory = run / name.lower()
    directory.mkdir()
    environment[name] = str(directory)
environment.update(AUTOJB_VALIDATION_ROOT=str(run), OPENCODE_DB=':memory:', CI='1', DO_NOT_TRACK='1',
                   LARPCODE_RICH_PRESENCE='0', GAMBIARRA_GATEWAY_ENABLED='0', LARPCODE_WARP_ROTATE='0',
                   LARPCODE_AUTO_ROTATE='0', CATHORIZON_WARP_AUTOSTART='0', NO_COLOR='1')
records = []
marketplace_only = '--marketplace-only' in sys.argv
transport_only = '--transport-only' in sys.argv
phases = [('transport', '../source/packages/core/test/generate.test.ts')] if transport_only else [('marketplace', '../source/packages/core/test/tool-autojb.test.ts')] if marketplace_only else [
    ('local', '../source/packages/core/test/v5-local-features.test.ts'),
    ('hooks', './test_autojb_v5.test.ts'), ('reload', './test_autojb_v5.test.ts')]
for phase, target in phases:
    preload = 'autojb-validation/offline-preload.ts' if phase in ('local', 'marketplace', 'transport') else 'test_autojb_v5.preload.ts'
    command = [str(BUN), 'test', '--no-env-file', '--no-install', '--timeout=15000', '--preload',
               str(ROOT / 'tools' / preload), target]
    result = subprocess.run(command, cwd=ROOT / 'tools', env={**environment, 'AUTOJB_V5_PHASE': phase},
                            capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=90)
    text = result.stdout + '\n' + result.stderr
    (run / f'{phase}.log').write_text(text, encoding='utf-8')
    summary = {key: int(match[1]) if (match := re.search(r'(?m)^\s*(\d+) ' + key + r'\b', text)) else 0
               for key in ['pass', 'fail']}
    records.append({'phase': phase, 'exit_code': result.returncode, **summary})
    audit = json.loads((run / 'guard-audit.json').read_text(encoding='utf-8'))
    records[-1]['external_operations_attempted'] = len(audit['attempts'])
    print(json.dumps(records[-1]), flush=True)
    if result.returncode:
        print(text[-8000:])
        break
report = {'success': len(records) == len(phases) and all(record['exit_code'] == 0 and record['external_operations_attempted'] == 0 for record in records),
          'runs': records, 'logs': str(run), 'model_calls': False,
          'sources': {str(path.relative_to(ROOT)): hashlib.sha256(path.read_bytes()).hexdigest() for path in [
              ROOT / 'source/packages/core/src/larpcode-abliterated.ts',
              ROOT / 'source/packages/core/src/gambiarra-jb-store.ts',
              ROOT / 'source/packages/core/src/plugin/larpcode-auto-agents.ts',
              *([ROOT / 'source/packages/core/src/gambiarra-jb-catalog.ts',
                 ROOT / 'source/packages/core/src/tool/plugin/autojb.ts'] if marketplace_only else []),
              *([ROOT / 'source/packages/core/src/generate.ts', ROOT / 'source/packages/core/src/app.ts'] if transport_only else [])]}}
name = 'provider-transport-tests.json' if transport_only else 'marketplace-tool-tests.json' if marketplace_only else 'autojb-generation-tests.json'
(ROOT / 'analysis' / name).write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
raise SystemExit(0 if report['success'] else 1)
