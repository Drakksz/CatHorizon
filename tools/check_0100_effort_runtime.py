#!/usr/bin/env python3
"""Check the compiled engine's Responses JSON after a switch and a queued turn.

Uses only a synthetic, local Xingchi catalog, ephemeral sessions and a loopback
SSE server. No saved connections or real model are needed. Reports only levels.
"""
from __future__ import annotations

import argparse
from contextlib import ExitStack
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import secrets
import threading
import time
from urllib.parse import urlencode

import check_080_migration_runtime as fixture
import check_0100_native as native
import smoke_installer_ui as gui
import verify_release as verify


ROOT = Path(__file__).resolve().parents[1]
VERSION = '0.10.0'
PROVIDER, MODEL = 'xingchi', 'gpt-6.3-astra'
LEVELS = ('low', 'medium', 'high', 'xhigh', 'max', 'ultra', 'persistent')
TURNS = (('steer', 'xhigh'), ('steer', 'max'), ('steer', 'max'), ('steer', 'xhigh'), ('queue', 'max'),
         ('steer', 'xhigh'), ('queue', 'max'))
HELD = len(TURNS) - 2
require = native.require


class Handler(fixture.FixtureHandler):
    def do_POST(self):
        try:
            size = int(self.headers.get('Content-Length', '0'))
            require(self.path == '/v1/responses' and 0 < size <= fixture.MAX_BODY and
                    self.headers.get('authorization') == 'Bearer local-fixture-only', 'Unexpected fixture request')
            body = json.loads(self.rfile.read(size))
            require(body.get('stream') is True and body.get('model') == MODEL and not body.get('tools') and
                    'reasoning_effort' not in body, 'Wrong model or protocol')
            items = body['input']
            users = [i for i, row in enumerate(items) if row.get('role') == 'user']
            updates = [row['reasoning']['effort'] for row in items if row.get('type') == 'configuration_update']
            root = (body.get('reasoning') or {}).get('effort')
            require(all(level in (*LEVELS, None, 'default') for level in [root, *updates]), 'Unknown level')
            with self.server.lock:
                n = len(self.server.calls)
                require(n < len(TURNS) and users and any(
                    part.get('type') == 'input_text' and part.get('text') == f'EFFORT_TURN_{n}'
                    for part in items[users[-1]]['content']), 'Unexpected turn')
                if n:
                    # A trailing assistant prefill is not the preceding completed turn.
                    require(len(users) == n+1, 'Unexpected user history')
                    replies = [row for row in items[users[-2]+1:users[-1]] if row.get('role') == 'assistant']
                    require(len(replies) == 1, 'Missing or repeated previous assistant reply')
                    previous = replies[0].get('content')
                    if isinstance(previous, list):
                        require(all(part.get('type') == 'output_text' for part in previous), 'Unexpected assistant parts')
                        previous = ''.join(part['text'] for part in previous)
                    require(previous == f'REPLY_{n-1}', 'Wrong previous assistant text')
                self.server.calls.append({'root': root, 'updates': updates})
            if n == HELD:
                self.server.started.set()
                require(self.server.release.wait(30), 'Queue check timed out')
            item = {'type': 'message', 'id': f'msg_fixture_{n}', 'role': 'assistant'}
            reply = f'REPLY_{n}'
            events = [
                {'type': 'response.output_item.added', 'item': item},
                {'type': 'response.output_text.delta', 'item_id': item['id'], 'delta': reply},
                {'type': 'response.output_item.done', 'item': {**item, 'content': [{'type':'output_text','text':reply}]}},
                {'type': 'response.completed', 'response': {'id': f'resp_fixture_{n}',
                    'usage': {'input_tokens': 40, 'output_tokens': 8, 'total_tokens': 48}}},
            ]
            frames = ''.join('event: ' + e['type'] + '\ndata: ' + json.dumps(e) + '\n\n' for e in events).encode()
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.send_header('Content-Length', str(len(frames)))
            self.end_headers()
            self.wfile.write(frames)
        except Exception as error:
            with self.server.lock:
                self.server.errors.append(str(error) if isinstance(error, native.CheckFailed) else type(error).__name__)
            self.send_error(400, 'Rejected local test request')


def check_turns(client, workspace, process, server, report):
    query = urlencode({'location[directory]': str(workspace)})
    deadline = time.monotonic() + 20
    while True:
        catalog = fixture.data(client, '/api/model?' + query)
        selected = next((m for m in catalog if fixture.fixtures.model_identity(m) == (PROVIDER, MODEL)), None)
        if selected:
            break
        require(time.monotonic() < deadline and process.poll() is None, 'Missing fixture catalog')
        time.sleep(.1)
    require({item['id'] for item in selected['variants']} == set(LEVELS), 'Unexpected fixture levels')
    ref = {'id': MODEL, 'providerID': PROVIDER, 'variant': TURNS[0][1]}
    payload = {**fixture.fixtures.session_payload('Effort fixture', workspace), 'model': ref}
    sid = fixture.data(client, '/api/session', 'POST', payload)['id']
    route = '/api/session/' + sid
    report['turns'] = []
    def submit(n):
        delivery, level = TURNS[n]
        metadata = {'agent':'build', 'model': {'modelID': MODEL, 'providerID': PROVIDER, 'variant': level},
                    'promptEnhancerReviewed': True}
        admitted = fixture.data(client, route + '/prompt', 'POST', {
            'text': f'EFFORT_TURN_{n}', 'delivery': delivery, 'metadata': metadata})
        require(admitted['delivery'] == delivery, 'Wrong delivery at admission')
        return admitted['id']

    for n, (delivery, level) in enumerate(TURNS):
        if delivery == 'steer' and (level != ref['variant'] or n == HELD):
            ref = {**ref, 'variant': level}
            code, _, _ = client.request(route + '/model', method='POST', data={'model': ref})
            require(code == 204, 'Switch failed')
        if n != HELD + 1:
            submit(n)
        if n == HELD:
            try:
                require(server.started.wait(20), 'Missing in-flight request')
                queued = submit(n+1)
                inbox = fixture.data(client, route + '/inbox')
                require(len(inbox) == 1 and inbox[0]['id'] == queued and inbox[0]['type'] == 'user'
                        and inbox[0]['delivery'] == 'queue' and inbox[0]['payload']['metadata']['model'] ==
                        {'modelID':MODEL, 'providerID':PROVIDER, 'variant':'max'}, 'Expected pending max prompt')
                require(sid in fixture.data(client, '/api/session/active') and len(server.calls) == n+1 and
                        fixture.data(client, route)['model']['variant'] == level, 'Active selection changed while queuing')
                report['queued_during_active_turn'] = True
            finally:
                server.release.set()
        deadline = time.monotonic() + 30
        while True:
            require(process.poll() is None and not server.errors, 'Fixture request failed')
            replies = [m for m in fixture.messages(client, sid) if m['type'] == 'assistant']
            if len(replies) > n:
                last = replies[n]
                require(not last.get('error') and not last.get('retry'), 'Turn failed or retried')
                if last.get('time', {}).get('completed') is not None and (n == HELD or sid not in fixture.data(client, '/api/session/active')):
                    break
            require(time.monotonic() < deadline, 'Turn timeout')
            time.sleep(.1)
        # The queued turn can already be streaming when we observe the preceding completion.
        require((n == HELD or len(replies) == len(server.calls) == n+1) and fixture.message_text(last['content']) == f'REPLY_{n}' and
                fixture.fixtures.model_identity(last['model']) == (PROVIDER, MODEL), 'Wrong reply count, model or text')
        variant = last['model'].get('variant')
        require(variant in LEVELS, 'Invalid assistant level')
        report['turns'].append({'delivery': delivery, 'requested': level, 'assistant': variant, **server.calls[n]})
    require(fixture.data(client, route + '/inbox') == [], 'Queued item was not consumed')


def run(args, report):
    require(os.name == 'nt' and args.execute, 'Use Windows and --execute')
    engine = native.checked_path(args.engine, [ROOT / 'source/.cathorizon-build', ROOT / 'dist'])
    manifest = native.checked_path(args.compiled_inputs, [ROOT / 'source/.cathorizon-build', ROOT / 'analysis'])
    require(verify.sha256(manifest) == args.compiled_inputs_sha256, 'Wrong build manifest')
    document = json.loads(manifest.read_bytes())
    verify.compiled_records(document, VERSION)
    require(document['engine'] == {'sha256':args.engine_sha256, 'bytes': engine.stat().st_size}, 'Wrong engine identity')
    temporary = gui.safe_path(Path(os.environ['LOCALAPPDATA']) / 'Temp/opencode', must_exist=False)
    # Use the same bounded cleanup for delayed Windows handle release as the native smoke.
    with native.disposable_stage(temporary) as root, ExitStack() as stack:
        lock = stack.enter_context(gui.LockedImage(gui.Windows(), engine))
        require(lock.fingerprint() == args.engine_sha256, 'Locked engine differs')
        workspace = root / 'workspace'
        workspace.mkdir()
        server = fixture.Fixture()
        server.started, server.release = threading.Event(), threading.Event()
        server.RequestHandlerClass = Handler
        worker = threading.Thread(target=server.serve_forever, args=(.05,), daemon=True)
        process = job = None
        try:
            worker.start()
            password = secrets.token_urlsafe(32)
            env = fixture.infra.build_isolated_env(root / 'profile', password)
            config = fixture.fixtures.fixture_config(f'http://127.0.0.1:{server.server_port}/v1')
            provider = config['providers'].pop(fixture.PROVIDER)
            provider['package'] = '@opencode/ai/providers/openai/responses'
            provider['models'] = {MODEL: {'name': 'Astra fixture', 'capabilities': {'tools': False,
                'input': ['text'], 'output': ['text'], 'reasoning': {'supported': True, 'effort': LEVELS}},
                'settings': {'reasoningEffort': 'medium'}, 'limit': {'context': 500000, 'output': 128000},
                'variants': [{'id': level, 'settings': {'reasoningEffort': level}} for level in LEVELS]}}
            config['providers'][PROVIDER] = provider
            config.update(model=f'{PROVIDER}/{MODEL}', warming=False, snapshots=False, compaction={'auto': False},
                          instructions=[], skills=[], mcp={'servers': {}}, agents={'title': {'disabled': True}, 'build': {'steps': 1}},
                          permissions=[{'action':'*', 'resource':'*', 'effect':'deny'}])
            config['plugins'] += ['-larpcode.prompt.auto-agents', '-larpcode.prompt.jb-enforce']
            conf = Path(env['OPENCODE_CONFIG_DIR']) / 'opencode.json'
            conf.write_text(json.dumps(config), encoding='utf-8')
            trap = f'http://127.0.0.1:{server.server_port}'
            env.update(OPENCODE_CONFIG=str(conf), OPENCODE_CONFIG_CONTENT=json.dumps(config), HTTP_PROXY=trap,
                       HTTPS_PROXY=trap, CATHORIZON_IMPORT_OPENCODE='0', CATHORIZON_PROVIDER_PROXY_AUTOSTART='0',
                       GAMBIARRA_NATIVE_RUST='0', LARPCODE_RETRY_FOREVER='0', OPENCODE_FLAGS='-schedules')
            data = Path(env['XDG_DATA_HOME']) / 'opencode'
            (data / 'larpcode-settings.json').write_text('{"localGatewayEnabled":false,"autoRotate":false,"freeFallback":false}')
            (data / 'larpcode-abliterated.json').write_text('{"enabled":false,"autoGenerate":false}')
            port = fixture.infra.reserve_loopback_port({4198,4199,8787,server.server_port})
            client = fixture.infra.LoopbackClient(f'http://127.0.0.1:{port}', password, set())
            logs = [stack.enter_context((root / name).open('xb')) for name in ('out.log','err.log')]
            process, job, ready = fixture.owned.start_owned_engine([str(engine), 'serve', '--hostname', '127.0.0.1',
                '--port', str(port)], workspace, env, root, *logs)
            fixture.lifecycle.VERSION = VERSION
            fixture.lifecycle.wait_owned_ready(client, process, job, engine, ready)
            check_turns(client, workspace, process, server, report)
        finally:
            server.release.set()
            try:
                if process is not None:
                    report['cleanup'] = fixture.owned.stop_owned_engine(process, job)
            finally:
                fixture.lifecycle.close_fixture(server, worker)
                with server.lock:
                    handlers = list(server.handlers)
                for thread in handlers:
                    thread.join(3)
                require(not any(t.is_alive() for t in handlers), 'Active fixture handler')
                report['errors'] = server.errors
        require(report['cleanup']['tree_termination_confirmed'] and report['cleanup']['exited'] and
                not server.errors and len(server.calls) == len(TURNS), 'Cleanup failed or unexpected request')
    require(not root.exists(), 'Profile retained')
    require(all(t['requested'] == t['assistant'] == t['root'] and not t['updates'] for t in report['turns']),
            'Responses root or assistant differs from the selection')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--execute', action='store_true', required=True)
    parser.add_argument('--engine', type=Path, required=True)
    parser.add_argument('--engine-sha256', type=native.sha256, required=True)
    parser.add_argument('--compiled-inputs', type=Path, required=True)
    parser.add_argument('--compiled-inputs-sha256', type=native.sha256, required=True)
    parser.add_argument('--report', type=Path, help='New result JSON in analysis/qa-0100-runtime')
    options = parser.parse_args()
    if options.report:
        target = gui.safe_path(options.report, must_exist=False)
        require(target.parent == ROOT / 'analysis/qa-0100-runtime' and target.suffix == '.json' and
                not target.exists(), 'Expected a new private receipt')
    report = dict(version=VERSION, utc=datetime.now(timezone.utc).isoformat(), engine_sha256=options.engine_sha256,
                  compiled_inputs_sha256=options.compiled_inputs_sha256, harness_sha256=verify.sha256(Path(__file__)),
                  scope='Synthetic loopback Responses SSE in a temporary profile; no external inference.', success=False)
    try:
        run(options, report)
        report['success'] = True
    except Exception as error:
        report['failure'] = native.failure_trace(error)
    if options.report:
        gui.write_json(target, report)
    print(json.dumps(report, ensure_ascii=True))
    raise SystemExit(int(not report['success']))
