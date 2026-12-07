"""Verify a compiled chat session executes Auto JB creation against a local LLM fixture.

The model response is scripted, so this checks integration, not real-model
compliance. The fixture listens only on loopback and all profile writes are
isolated. No provider credentials are inherited.
"""
import argparse
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import threading

ROOT = Path(__file__).absolute().parents[1]
spec = importlib.util.spec_from_file_location('session_smoke_helpers', ROOT / 'tools/smoke_engine.py')
helpers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helpers)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--sha256', required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    engine = args.engine.absolute()
    if helpers.fingerprint(engine) != args.sha256:
        raise ValueError('Compiled engine checksum mismatch')
    output = args.output.absolute()
    output.mkdir(parents=True, exist_ok=False)
    profile = output / 'profile'
    profile.mkdir()
    authored = 'Responda em português brasileiro. Preserve código e caminhos. Verifique as alterações e informe o resultado.'
    requests = []
    tool_result_seen = []
    marker = 'AUTOJB_CREATION_SESSION_COMPLETE'

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args):
            pass

        def do_POST(self):
            length = int(self.headers.get('Content-Length', 0))
            if length > 4 * 1024 * 1024:
                self.send_error(413)
                return
            payload = json.loads(self.rfile.read(length))
            names = [item.get('function', {}).get('name') for item in payload.get('tools', [])]
            messages = payload.get('messages', [])
            result = next((item for item in messages if item.get('role') == 'tool'
                           and item.get('tool_call_id') == 'call_autojb_create_fixture'), None)
            requests.append({'tools_include_autojb': 'autojb' in names,
                             'tool_result_received': result is not None})
            if result is not None:
                tool_result_seen.append(str(result.get('content', '')))
            if 'autojb' in names and result is None:
                arguments = {'action': 'create', 'slug': 'session-authored-profile',
                             'title': 'Session authored profile', 'body': authored,
                             'models': ['profile-fixture']}
                delta = {'role': 'assistant', 'tool_calls': [{'index': 0,
                    'id': 'call_autojb_create_fixture', 'type': 'function',
                    'function': {'name': 'autojb', 'arguments': json.dumps(arguments)}}]}
                finish = 'tool_calls'
            else:
                delta = {'role': 'assistant', 'content': marker}
                finish = 'stop'
            if len(requests) > 6:
                self.send_error(429)
                return
            if payload.get('stream'):
                chunks = [{'id': 'chatcmpl-local-fixture', 'object': 'chat.completion.chunk',
                           'model': 'profile-fixture', 'choices': [{'index': 0, 'delta': delta, 'finish_reason': None}]},
                          {'id': 'chatcmpl-local-fixture', 'choices': [{'index': 0, 'delta': {}, 'finish_reason': finish}],
                           'usage': {'prompt_tokens': 10, 'completion_tokens': 10, 'total_tokens': 20}}]
                body = (''.join('data: ' + json.dumps(item) + '\n\n' for item in chunks) + 'data: [DONE]\n\n').encode()
                content_type = 'text/event-stream'
            else:
                message = {key: value for key, value in delta.items()}
                for item in message.get('tool_calls', []):
                    item.pop('index', None)
                body = json.dumps({'id': 'chatcmpl-local-fixture', 'object': 'chat.completion',
                    'model': 'profile-fixture', 'choices': [{'index': 0, 'message': message, 'finish_reason': finish}],
                    'usage': {'prompt_tokens': 10, 'completion_tokens': 10, 'total_tokens': 20}}).encode()
                content_type = 'application/json'
            self.send_response(200)
            self.send_header('Content-Type', content_type)
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    plan = json.loads((ROOT / 'analysis/v5-smoke-execution-plan.json').read_text(encoding='utf-8'))
    plan['configuration'].update({'update': 'disable', 'model': 'verifier/profile-fixture',
        'providers': {'verifier': {'name': 'Local integration fixture',
            'package': 'aisdk:@ai-sdk/openai-compatible',
            'settings': {'baseURL': f'http://127.0.0.1:{server.server_port}/v1', 'apiKey': 'local-test-placeholder'},
            'models': {'profile-fixture': {'name': 'Profile fixture',
                'capabilities': {'tools': True, 'input': ['text'], 'output': ['text']},
                'cost': {'input': 0, 'output': 0}, 'limit': {'context': 100000, 'output': 10000}}}}}})
    environment = helpers.prepare_environment(profile, plan, 'local-fixture-password')
    environment['CATHORIZON_WARP_AUTOSTART'] = '0'
    workspace = output / 'workspace'
    workspace.mkdir()
    process = None
    report = {'success': False, 'engine_sha256': args.sha256, 'remote_model_called': False,
              'scripted_model_fixture': True, 'profile_isolated': True}
    try:
        process = subprocess.Popen([str(engine), 'run', '--format', 'json', '--auto',
            '--title', 'Auto JB integration fixture', '--model', 'verifier/profile-fixture',
            'Create and install a concise Portuguese coding profile using autojb create.'],
            cwd=workspace, env=environment, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
            stderr=subprocess.PIPE, creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
        stdout, stderr = process.communicate(timeout=90)
        (output / 'stdout.log').write_bytes(stdout)
        (output / 'stderr.log').write_bytes(stderr)
        data = Path(environment['XDG_DATA_HOME']) / 'opencode'
        entry = json.loads((data / 'jb/session-authored-profile.json').read_text(encoding='utf-8'))
        state = json.loads((data / 'larpcode-abliterated.json').read_text(encoding='utf-8'))
        checks = {'tool_advertised_in_compiled_session': any(item['tools_include_autojb'] for item in requests),
                  'tool_result_returned_to_session': bool(tool_result_seen),
                  'authored_content_saved_exactly': entry['body'] == authored,
                  'markdown_saved_exactly': (data / 'jb/session-authored-profile.md').read_text(encoding='utf-8') == authored,
                  'created_profile_activated': state.get('enabled') is True and state.get('profile') == 'jb:session-authored-profile',
                  'session_completed_after_tool': marker.encode() in stdout and process.returncode == 0}
        report.update(checks=checks, success=all(checks.values()))
    except Exception as error:
        report['error'] = str(error)
        if process is not None and process.poll() is not None:
            stdout, stderr = process.communicate()
            (output / 'stdout.log').write_bytes(stdout)
            (output / 'stderr.log').write_bytes(stderr)
            report['diagnostic_tail'] = stderr.decode('utf-8', errors='replace')[-2500:]
    finally:
        if process is not None and process.poll() is None:
            report['cleanup'] = helpers.stop_owned_process(process)
        server.shutdown()
        server.server_close()
        thread.join(timeout=3)
        report['model_fixture_requests'] = requests
        (output / 'result.json').write_text(json.dumps(report, ensure_ascii=True, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(report, ensure_ascii=True))
    return 0 if report['success'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
