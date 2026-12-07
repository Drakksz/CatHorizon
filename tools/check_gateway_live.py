"""Verify a real public model through the separate gateway with a disposable profile."""
import argparse
import base64
import importlib.util
import json
from pathlib import Path
import secrets
import socket
import subprocess
import time
import urllib.error
import urllib.request

ROOT = Path(__file__).absolute().parents[1]
spec = importlib.util.spec_from_file_location('gateway_live_helpers', ROOT / 'tools/smoke_engine.py')
helpers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helpers)


def port():
    with socket.socket() as reservation:
        reservation.bind(('127.0.0.1', 0))
        return reservation.getsockname()[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--sha256', required=True)
    parser.add_argument('--config', type=Path, required=True)
    parser.add_argument('--model', default='opencode/hy4-flash-free')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    engine, original, output = args.engine.absolute(), args.config.absolute(), args.output.absolute()
    assert helpers.fingerprint(engine) == args.sha256.lower()
    original_hash = helpers.fingerprint(original)
    output.mkdir(parents=True, exist_ok=False)
    profile = output / 'profile'
    profile.mkdir()
    password = secrets.token_urlsafe(32)
    environment = helpers.prepare_environment(profile,
        json.loads((ROOT / 'analysis/v5-smoke-execution-plan.json').read_text(encoding='utf-8')), password)
    environment.pop('GAMBIARRA_GATEWAY_ENABLED', None)
    # The disposable profile has no cached public catalog; load it as on a normal first launch.
    environment.pop('OPENCODE_DISABLE_MODELS_FETCH', None)
    environment['CATHORIZON_PROFILE_ROOT'] = str(profile)
    (profile / 'integrations.json').write_text(json.dumps({'opencodeConfigFile': str(original)}), encoding='utf-8')
    gateway_port, main_port = port(), port()
    while main_port == gateway_port:
        main_port = port()
    data = Path(environment['XDG_DATA_HOME']) / 'opencode'
    data.mkdir(parents=True, exist_ok=True)
    (data / 'larpcode-settings.json').write_text(json.dumps({'localGatewayEnabled': True,
        'localGatewayPort': gateway_port, 'localGatewayModel': args.model}), encoding='utf-8')
    client = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    auth = 'Basic ' + base64.b64encode(('opencode:' + password).encode()).decode()

    def request(url, authorization, payload=None, timeout=5):
        headers = {'Accept': 'application/json', 'Authorization': authorization}
        if payload is not None:
            headers['Content-Type'] = 'application/json'
        value = urllib.request.Request(url, headers=headers,
            data=json.dumps(payload).encode() if payload is not None else None)
        try:
            response = client.open(value, timeout=timeout)
        except urllib.error.HTTPError as error:
            response = error
        with response:
            return response.status, json.loads(response.read(4 * 1024 * 1024))

    report = {'success': False, 'real_provider_inference': False, 'model_request': False, 'profile_isolated': True,
        'engine_sha256': args.sha256.lower(), 'model': args.model, 'private_provider_called': False}
    process = None
    try:
        report['stage'] = 'startup'
        process = subprocess.Popen([str(engine), 'serve', '--hostname', '127.0.0.1', '--port', str(main_port)],
            cwd=profile, env=environment, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW)
        base = f'http://127.0.0.1:{main_port}'
        until = time.monotonic() + 60
        while time.monotonic() < until:
            try:
                status, info = request(base + '/api/info', auth)
                if status == 200 and info.get('pid') == process.pid:
                    break
            except (OSError, urllib.error.URLError):
                pass
            time.sleep(.2)
        else:
            raise ValueError('Owned engine readiness failed')
        until = time.monotonic() + 30
        report['stage'] = 'catalog'
        while True:
            status, control = request(base + '/_larpcode/gateway', auth)
            models = control.get('models', [])
            if any(item['id'] == args.model for item in models) or time.monotonic() >= until:
                break
            time.sleep(.2)
        report['control_http'] = status
        report['running'] = control.get('status', {}).get('running')
        report['catalog_models'] = [item['id'] for item in models]
        assert status == 200 and control['status']['running']
        assert any(item['id'] == args.model for item in models), 'Requested public model is unavailable'
        assert not any(item['providerID'] in ('xingchi', 'freegg', 'agentrouter', 'agentrouter-gemini') for item in models)
        report.update(model_request=True, real_provider_inference=True)
        report['stage'] = 'inference'
        status, reply = request(control['status']['baseURL'] + '/chat/completions',
            'Bearer ' + control['status']['apiKey'], {'model': args.model, 'stream': False,
                'messages': [{'role': 'user', 'content': 'Responda apenas OK.'}], 'max_tokens': 64}, timeout=90)
        text = reply.get('choices', [{}])[0].get('message', {}).get('content', '')
        report.update(http=status, response_nonempty=bool(text.strip()), exact_ok=text.strip() == 'OK',
            separate_catalog=True, model_available=True, upstream_error_type=reply.get('error', {}).get('type'),
            success=status == 200 and bool(text.strip()))
        if status != 200:
            encoded = json.dumps(reply)
            report['error_codes'] = [code for code in ('client_not_allowed', 'content-blocked', 'rate_limit',
                'unauthorized', 'not found', 'insufficient_quota') if code in encoded]
    except Exception as error:
        report['error'] = type(error).__name__
    finally:
        if process:
            report['cleanup'] = helpers.stop_owned_process(process)
        report['original_jsonc_preserved'] = helpers.fingerprint(original) == original_hash
        report['success'] = report['success'] and report['original_jsonc_preserved']
        (output / 'result.json').write_text(json.dumps(report, ensure_ascii=True, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=True))
    return 0 if report['success'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
