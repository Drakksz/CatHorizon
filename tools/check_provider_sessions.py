"""Test real chat sessions through configured providers with disposable profiles."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import importlib.util
import json
import os
from pathlib import Path
import subprocess

ROOT = Path(__file__).absolute().parents[1]
spec = importlib.util.spec_from_file_location('provider_session_helpers', ROOT / 'tools/smoke_engine.py')
helpers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helpers)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--sha256', required=True)
    parser.add_argument('--config', type=Path, required=True)
    parser.add_argument('--models', required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    engine, source, output = args.engine.absolute(), args.config.absolute(), args.output.absolute()
    if helpers.fingerprint(engine) != args.sha256:
        raise ValueError('Engine checksum mismatch')
    original_hash = helpers.fingerprint(source)
    output.mkdir(parents=True, exist_ok=False)
    plan = json.loads((ROOT / 'analysis/v5-smoke-execution-plan.json').read_text(encoding='utf-8'))
    models = args.models.split(',')

    def check(item):
        index, model = item
        directory = output / str(index)
        directory.mkdir()
        environment = helpers.prepare_environment(directory, plan, 'local-provider-check-password')
        environment['OPENCODE_CONFIG'] = str(source)
        for key in ('XINGCHI_API_KEY', 'FREEGG_API_KEY', 'AGENTROUTER_API_KEY', 'CODEX_GATEWAY_API_KEY'):
            if os.environ.get(key):
                environment[key] = os.environ[key]
        workspace = directory / 'workspace'
        workspace.mkdir()
        process = subprocess.Popen([str(engine), 'run', '--format', 'json', '--archived',
            '--title', 'Provider connection check', '--model', model, 'Responda apenas OK.'],
            cwd=workspace, env=environment, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
            stderr=subprocess.PIPE, creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
        report = {'model': model, 'passed': False, 'profile_isolated': True}
        try:
            stdout, stderr = process.communicate(timeout=100)
            text, errors = stdout.decode('utf-8', 'replace'), stderr.decode('utf-8', 'replace')
            for key in ('XINGCHI_API_KEY', 'FREEGG_API_KEY', 'AGENTROUTER_API_KEY', 'CODEX_GATEWAY_API_KEY'):
                if environment.get(key):
                    text, errors = text.replace(environment[key], '[REDACTED]'), errors.replace(environment[key], '[REDACTED]')
            (directory / 'stdout.private.log').write_text(text, encoding='utf-8')
            (directory / 'stderr.private.log').write_text(errors, encoding='utf-8')
            events = []
            for line in text.splitlines():
                try:
                    events.append(json.loads(line))
                except ValueError:
                    pass
            nonempty = any(event.get('type') == 'text' and event.get('part', {}).get('text', '').strip() for event in events)
            failures = [event.get('error', {}) for event in events if event.get('type') == 'error']
            report.update(exit_code=process.returncode, response_nonempty=nonempty,
                event_types=[event.get('type') for event in events],
                passed=process.returncode == 0 and nonempty and not failures)
            if failures:
                report['error'] = {key: failures[0][key] for key in ('type', 'status') if key in failures[0]}
                message = str(failures[0].get('message', ''))
                for key in ('XINGCHI_API_KEY', 'FREEGG_API_KEY', 'AGENTROUTER_API_KEY', 'CODEX_GATEWAY_API_KEY'):
                    if environment.get(key):
                        message = message.replace(environment[key], '[REDACTED]')
                report['error']['message'] = message[:300]
        except subprocess.TimeoutExpired:
            report['error'] = 'The chat session exceeded 100 seconds.'
            report['cleanup'] = helpers.stop_owned_process(process)
        return report

    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(check, enumerate(models)))
    preserved = helpers.fingerprint(source) == original_hash
    report = {'success': preserved and all(row['passed'] for row in results),
        'engine_sha256': args.sha256, 'original_jsonc_preserved': preserved,
        'real_provider_inference': True, 'results': results}
    (output / 'result.json').write_text(json.dumps(report, ensure_ascii=True, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=True))
    return 0 if report['success'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
