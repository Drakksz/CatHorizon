#!/usr/bin/env python3
"""Check the native CatHorizon gateway UI with disposable profiles and local APIs.

Use --app HOST --host-sha256 HASH --engine-sha256 HASH --output NEW_DIRECTORY.
The host must have engine/opencode-cli.exe beside it. No existing profile,
provider credential, installed application or remote model service is used.
"""
import argparse
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
import os
from pathlib import Path
import secrets
import socket
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

ROOT = Path(__file__).absolute().parents[1]
OWN = 'cathorizon-fixture'
PRIVATE = ('xingchi', 'freegg', 'agentrouter', 'agentrouter-gemini')
SECTION = '[data-component="local-gateway-section"]'


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def free_port():
    with socket.socket() as reservation:
        reservation.bind(('127.0.0.1', 0))
        return reservation.getsockname()[1]


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_CONNECT(self):
        self.server.unexpected += 1
        self.send_error(403)

    def do_GET(self):
        self.server.unexpected += 1
        self.send_error(403)

    def do_POST(self):
        size = int(self.headers.get('content-length', 0))
        if self.path != '/own/v1/chat/completions' or not 0 < size < 1024 * 1024:
            self.server.unexpected += 1
            self.send_error(400)
            return
        payload = json.loads(self.rfile.read(size))
        authorized = self.headers.get('authorization') == 'Bearer ' + self.server.key
        model = payload.get('model')
        self.server.calls.append({'authorized': authorized, 'model': model if model in ('gateway-a', 'gateway-b') else '[unexpected]'})
        if not authorized or model not in ('gateway-a', 'gateway-b'):
            self.send_error(401)
            return
        body = ('data: ' + json.dumps({'id': 'gateway-fixture', 'object': 'chat.completion.chunk',
            'choices': [{'index': 0, 'delta': {'role': 'assistant', 'content': 'OK'}, 'finish_reason': 'stop'}]})
            + '\n\ndata: [DONE]\n\n').encode()
        self.send_response(200)
        self.send_header('content-type', 'text/event-stream')
        self.send_header('content-length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--app', type=Path, required=True)
    parser.add_argument('--host-sha256', required=True)
    parser.add_argument('--engine-sha256', required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    app, output = args.app.absolute(), args.output.absolute()
    output.mkdir(parents=True, exist_ok=False)
    report = {'success': False, 'profile_isolated': True, 'remote_model_called': False,
              'checks': {}, 'rotations': [], 'host_sha256': args.host_sha256, 'engine_sha256': args.engine_sha256}
    guard, finished = threading.RLock(), threading.Event()
    holder, resources = {}, ExitStack()
    server = worker = watchdog = None

    def check(label, passed):
        report['checks'][label] = bool(passed)
        if not passed:
            raise ValueError(label)

    def stage(name):
        with guard:
            if not finished.is_set():
                report['stage'] = name
                (output / 'progress.json').write_text(json.dumps(report, ensure_ascii=True, indent=2), encoding='utf-8')

    def close_owned():
        with guard:
            owned = holder.pop('owned', None)
            if owned:
                report['cleanup'] = owned.close()

    def finish(error=None):
        with guard:
            if finished.is_set():
                return
            finished.set()
            if error:
                report.update(success=False, error=error)
            try:
                close_owned()
            except Exception as failure:
                report.update(success=False, cleanup_error=type(failure).__name__)
            report['success'] = bool(report.get('success') and report.get('cleanup', {}).get('root_stopped'))
            (output / 'result.json').write_text(json.dumps(report, ensure_ascii=True, indent=2) + '\n', encoding='utf-8')

    def expired():
        finish('Gateway UI verification exceeded 210 seconds.')
        os._exit(1)

    try:
        GUI = load('gateway_ui_windows', 'smoke_installer_ui.py')
        from playwright.sync_api import sync_playwright
        windows = GUI.Windows()
        host_lock = resources.enter_context(GUI.LockedImage(windows, app))
        engine_lock = resources.enter_context(GUI.LockedImage(windows, app.parent / 'engine/opencode-cli.exe'))
        check('approved-host-and-engine', host_lock.fingerprint() == args.host_sha256.lower()
              and engine_lock.fingerprint() == args.engine_sha256.lower())
        server = ThreadingHTTPServer(('127.0.0.1', 0), Fixture)
        server.daemon_threads = True
        server.key, server.calls, server.unexpected = secrets.token_urlsafe(24), [], 0
        worker = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': .1}, daemon=True)
        worker.start()
        cdp_port, gateway_port = free_port(), free_port()
        while gateway_port == cdp_port:
            gateway_port = free_port()
        environment = GUI.child_environment(output, cdp_port)
        plan = json.loads((ROOT / 'analysis/v5-smoke-execution-plan.json').read_text(encoding='utf-8'))
        environment.update(plan['environment'])
        environment.pop('GAMBIARRA_GATEWAY_ENABLED', None)
        environment.pop('GAMBIARRA_GATEWAY_PORT', None)
        environment.update(OPENCODE_TEST_HOME=environment['USERPROFILE'], OPENCODE_DB=str(output / 'gateway.sqlite'),
            CI='1', CATHORIZON_WARP_AUTOSTART='0', CATHORIZON_LOCAL_PROXY_AUTOSTART='0')
        proxy = f'http://127.0.0.1:{server.server_port}'
        environment.update(HTTP_PROXY=proxy, HTTPS_PROXY=proxy, ALL_PROXY=proxy)
        profile = Path(environment['LOCALAPPDATA']) / 'CatHorizon'
        config = profile / 'config/opencode/opencode.jsonc'
        providers = {name: {'name': name, 'package': '@opencode/ai/providers/openai-compatible',
            'settings': {'baseURL': proxy + ('/own/v1' if name == OWN else '/private/' + name + '/v1'),
                         'apiKey': server.key if name == OWN else 'fixture-private-' + name, 'transport': 'http', 'encoding': 'none'},
            'models': {model: {'name': model} for model in (('gateway-a', 'gateway-b') if name == OWN else ('private-model',))}}
            for name in (OWN, *PRIVATE)}
        config.write_text('// Disposable gateway UI configuration.\n' + json.dumps({**plan['configuration'],
            'enabled_providers': [OWN, *PRIVATE], 'providers': providers}), encoding='utf-8')
        state_file = profile / 'data/opencode/larpcode-settings.json'
        state_file.parent.mkdir(parents=True, exist_ok=True)
        state_file.write_text(json.dumps({'localGatewayEnabled': True, 'localGatewayPort': gateway_port,
                                        'localGatewayModel': OWN + '/gateway-a'}), encoding='utf-8')
        watchdog = threading.Timer(210, expired)
        watchdog.daemon = True
        watchdog.start()
        stage('launch')
        with guard:
            holder['owned'] = GUI.OwnedGui(windows, app, environment)
            owned = holder['owned']
            owned.resume()
        endpoint, _ = GUI.await_cdp(windows, owned, cdp_port, time.monotonic() + 60)
        client = urllib.request.build_opener(urllib.request.ProxyHandler({}), GUI.NoRedirect())

        def gateway(key, route='/v1/models', payload=None):
            request = urllib.request.Request(f'http://127.0.0.1:{gateway_port}' + route,
                headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'},
                data=json.dumps(payload).encode() if payload is not None else None)
            try:
                response = client.open(request, timeout=10)
            except urllib.error.HTTPError as failure:
                response = failure
            with response:
                body = response.read(1024 * 1024)
                return response.status, json.loads(body) if body else {}

        def owned_listener():
            listeners = windows.listeners(gateway_port)
            return bool(listeners) and all(row['address'] == '127.0.0.1' and row['pid'] in owned.pids() for row in listeners)

        with GUI.driver_environment(environment), sync_playwright() as playwright:
            browser = playwright.chromium.connect_over_cdp(endpoint, timeout=15000)
            deadline, page = time.monotonic() + 45, None
            while time.monotonic() < deadline:
                pages = [item for context in browser.contexts for item in context.pages]
                page = next((item for item in pages if urllib.parse.urlsplit(item.url).hostname == '127.0.0.1'
                             and '/auth/connect/' not in item.url and item.locator('#root').count()
                             and item.evaluate('!!document.querySelector("#root")?.children.length')), None)
                if page:
                    break
                if pages:
                    pages[0].wait_for_timeout(150)
                else:
                    time.sleep(.15)
            check('native-ui-loaded', page is not None)
            page.set_default_timeout(15000)
            errors = []
            page.on('pageerror', lambda _: errors.append(True))
            info = page.evaluate('async () => (await fetch("/api/info")).json()')
            check('engine-pid-in-owned-job', info.get('pid') in owned.pids())
            origin = urllib.parse.urlsplit(page.url)
            settings_url = urllib.parse.urlunsplit((origin.scheme, origin.netloc, '/settings', 'tab=providers', ''))
            stage('catalog-ready')
            # A listening sidecar does not mean its location plugins have populated models.
            # Observe the canonical catalog before the panel takes its initial snapshot.
            page.wait_for_function('''async directory => {
                const url = new URL('/api/model', location.href);
                url.searchParams.set('location[directory]', directory);
                const reply = await fetch(url, {signal: AbortSignal.timeout(5000)});
                const body = await reply.json();
                return reply.ok && ['gateway-a', 'gateway-b'].every(id =>
                    (body.data ?? []).some(model => model.providerID === 'cathorizon-fixture' && model.id === id));
            }''', arg=str(config.parent), timeout=30000, polling=250)
            page.goto(settings_url, wait_until='domcontentloaded')
            section = page.locator(SECTION)
            section.wait_for(state='visible')
            field = lambda name: section.locator(f'[data-cathorizon-gateway="{name}"]')
            page.wait_for_function('s => document.querySelector(s)?.dataset.cathorizonGatewayState === "running"', arg=SECTION, timeout=30000)
            check('title-own-key-and-isolated-port', section.locator('h3').inner_text() == 'Servidor de APIs CatHorizon'
                  and field('port').input_value() == str(gateway_port) and field('apiKey').get_attribute('type') == 'password'
                  and field('enabled').locator('input[role="switch"]').is_checked() and owned_listener())
            initial_key = field('apiKey').input_value()
            check('generated-own-key-separate', initial_key.startswith('cathorizon-') and len(initial_key) >= 16
                  and initial_key not in [server.key, *('fixture-private-' + name for name in PRIVATE)])
            until = time.monotonic() + 15
            while True:
                model_ids = field('model').locator('option').evaluate_all('(items) => items.map(x => x.value)')
                if {OWN + '/gateway-a', OWN + '/gateway-b'} <= set(model_ids) or time.monotonic() >= until:
                    break
                page.wait_for_timeout(250)
                page.reload(wait_until='domcontentloaded')
                section.wait_for(state='visible')
                field('model').wait_for(state='visible')
            report['observed_model_ids'] = model_ids
            report['observed_default_model'] = field('model').input_value()
            check('only-own-pool-in-model-selector', set(model_ids) == {'', OWN + '/gateway-a', OWN + '/gateway-b'}
                  and field('model').input_value() == OWN + '/gateway-a')
            section.screenshot(path=str(output / 'gateway-before.png'), mask=[field('apiKey')])

            def click_save(action):
                with page.expect_response(lambda reply: urllib.parse.urlsplit(reply.url).path == '/_larpcode/gateway'
                                           and reply.request.method == 'POST') as saved_response:
                    action()
                reply = saved_response.value
                body = reply.json()
                check('control-save-accepted', reply.status == 200 and body.get('ok') is True)
                page.wait_for_function('s => !["loading", "saving"].includes(document.querySelector(s)?.dataset.cathorizonGatewayState)', arg=SECTION)
                return body

            old_key = initial_key
            for index in (1, 2):
                stage('key-rotation-' + str(index))
                key = 'cathorizon-fixture-' + secrets.token_hex(18)
                field('apiKey').fill(key)
                if index == 1:
                    field('model').select_option(OWN + '/gateway-b')
                result = click_save(lambda: field('save').click())
                check('saved-key-and-model-' + str(index), result['status']['apiKey'] == key
                      and result['status']['defaultModel'] == OWN + '/gateway-b')
                check('gateway-owned-before-request-' + str(index), owned_listener())
                old_status, _ = gateway(old_key)
                current_status, catalog = gateway(key)
                status, reply = gateway(key, '/v1/chat/completions', {'model': OWN + '/gateway-b',
                    'messages': [{'role': 'user', 'content': 'OK'}], 'stream': False})
                check('old-401-new-200-and-chat-ok-' + str(index), old_status == 401 and current_status == 200
                      and status == 200 and reply.get('choices', [{}])[0].get('message', {}).get('content', '').strip() == 'OK'
                      and {item['id'] for item in catalog.get('data', [])} == {OWN + '/gateway-a', OWN + '/gateway-b'})
                report['rotations'].append({'round': index, 'old_key_http': old_status, 'new_key_http': current_status, 'chat_http': status, 'response_exact_ok': True})
                old_key = key
            stage('reload-persistence')
            page.reload(wait_until='domcontentloaded')
            section.wait_for(state='visible')
            page.wait_for_function('s => document.querySelector(s)?.dataset.cathorizonGatewayState === "running"', arg=SECTION)
            check('panel-reload-preserves-key-model-port', field('apiKey').input_value() == old_key
                  and field('model').input_value() == OWN + '/gateway-b' and field('port').input_value() == str(gateway_port))
            for enabled in (False, True):
                stage('enable' if enabled else 'disable')
                result = click_save(lambda: field('enabled').locator('[data-slot="switch-control"]').click())
                check('enabled-state-' + str(enabled), result['status']['enabled'] is enabled and result['status']['running'] is enabled)
                check('listener-state-' + str(enabled), owned_listener() if enabled else not windows.listeners(gateway_port))
            persisted = json.loads(state_file.read_text(encoding='utf-8'))
            check('saved-file-preserves-own-settings', persisted.get('localGatewayApiKey') == old_key
                  and persisted.get('localGatewayModel') == OWN + '/gateway-b' and persisted.get('localGatewayEnabled') is True)
            check('masked-ui-no-visible-key', field('apiKey').get_attribute('type') == 'password' and old_key not in section.inner_text())
            section.screenshot(path=str(output / 'gateway-after.png'), mask=[field('apiKey')])
            check('two-local-fixture-calls', len(server.calls) == 2 and all(item['authorized'] and item['model'] == 'gateway-b' for item in server.calls))
            check('no-private-or-remote-fixture-routes', server.unexpected == 0)
            check('no-javascript-errors', not errors)
            report['fixture_calls'] = server.calls
            report['success'] = all(report['checks'].values())
            close_owned()
    except Exception as error:
        # Playwright exceptions can contain fill() arguments; retain only the type and stage.
        report.update(success=False, error=type(error).__name__)
    finally:
        if watchdog:
            watchdog.cancel()
        finish()
        resources.close()
        if server:
            if worker:
                server.shutdown()
                worker.join(timeout=2)
            server.server_close()
    print(json.dumps(report, ensure_ascii=True))
    return 0 if report['success'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
