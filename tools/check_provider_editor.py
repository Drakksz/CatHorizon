#!/usr/bin/env python3
"""Exercise provider editing in the native WebView with an isolated profile and local API fixture."""
import argparse
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import json
import os
from pathlib import Path
import socket
import threading
import time
import traceback
import urllib.parse

ROOT = Path(__file__).absolute().parents[1]


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


GUI = load('provider_editor_gui', 'smoke_installer_ui.py')
helpers = load('provider_editor_helpers', 'smoke_engine.py')
RESPONSES = '@opencode/ai/providers/openai/responses'
CHAT = '@opencode/ai/providers/openai-compatible'


def main():
    from playwright.sync_api import sync_playwright
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--app', type=Path, required=True)
    parser.add_argument('--host-sha256', required=True)
    parser.add_argument('--engine-sha256', required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    app, output = args.app.absolute(), args.output.absolute()
    output.mkdir(parents=True, exist_ok=False)
    GUI.require(helpers.fingerprint(app) == args.host_sha256, 'Host checksum mismatch')
    GUI.require(helpers.fingerprint(app.parent / 'engine/opencode-cli.exe') == args.engine_sha256, 'Engine checksum mismatch')
    calls = []
    expected_keys = {}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            provider = self.path.split('/')[1]
            payload = json.loads(self.rfile.read(int(self.headers.get('content-length', 0))))
            authorized = self.headers.get('authorization') == 'Bearer ' + expected_keys.get(provider, '')
            calls.append({'provider': provider, 'path': self.path, 'model': payload.get('model'), 'new_key_used': authorized})
            if not authorized:
                self.send_error(401)
                return
            if self.path.endswith('/responses'):
                events = [
                    {'type': 'response.output_item.added', 'item': {'type': 'message', 'id': 'msg_editor'}},
                    {'type': 'response.output_text.delta', 'item_id': 'msg_editor', 'delta': 'OK'},
                    {'type': 'response.output_item.done', 'item': {'type': 'message', 'id': 'msg_editor',
                        'content': [{'type': 'output_text', 'text': 'OK'}]}},
                    {'type': 'response.completed', 'response': {'id': 'resp_editor',
                        'usage': {'input_tokens': 1, 'output_tokens': 1, 'total_tokens': 2}}},
                ]
                body = ''.join('event: ' + event['type'] + '\ndata: ' + json.dumps(event) + '\n\n' for event in events).encode()
            else:
                events = [{'id': 'editor', 'choices': [{'index': 0, 'delta': {'role': 'assistant', 'content': 'OK'}, 'finish_reason': None}]},
                    {'id': 'editor', 'choices': [{'index': 0, 'delta': {}, 'finish_reason': 'stop'}]}]
                body = (''.join('data: ' + json.dumps(event) + '\n\n' for event in events) + 'data: [DONE]\n\n').encode()
            self.send_response(200)
            self.send_header('content-type', 'text/event-stream')
            self.send_header('content-length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    imported = output / 'original.jsonc'
    providers = {name: {'name': name, 'package': RESPONSES, 'env': [name.upper() + '_API_KEY'],
        'settings': {'baseURL': f'http://127.0.0.1:{server.server_port}/{name}/v1',
            'apiKey': 'fixture-inherited', 'transport': 'http', 'encoding': 'none'},
        'models': {'editor-original': {'name': 'Original model', 'settings': {'reasoningEffort': 'high'}}}}
        for name in ('xingchi', 'freegg', 'agentrouter')}
    providers['xingchi']['package'] = '@opencode/ai/providers/openai'
    imported.write_text('// This original file must remain byte-identical.\n' + json.dumps({'providers': providers}, indent=2), encoding='utf-8')
    original_hash = helpers.fingerprint(imported)
    plan = json.loads((ROOT / 'analysis/v5-smoke-execution-plan.json').read_text(encoding='utf-8'))
    with socket.socket() as reservation:
        reservation.bind(('127.0.0.1', 0))
        port = reservation.getsockname()[1]
    # Use the existing GUI sandbox layout, including WebView2's explicit data folder.
    environment = GUI.child_environment(output, port)
    environment.update(plan['environment'])
    environment['OPENCODE_TEST_HOME'] = environment['USERPROFILE']
    environment['OPENCODE_DB'] = str(output / 'editor.sqlite')
    environment['CI'] = '1'
    environment['OPENCODE_DISABLE_FILEWATCHER'] = '0'
    environment['CATHORIZON_WARP_AUTOSTART'] = '0'
    environment['CATHORIZON_LOCAL_PROXY_AUTOSTART'] = '0'
    for provider in providers:
        environment[provider.upper() + '_API_KEY'] = 'fixture-old-environment-key'
    profile = Path(environment['LOCALAPPDATA']) / 'CatHorizon'
    profile.mkdir(exist_ok=True)
    (profile / 'integrations.json').write_text(json.dumps({'opencodeConfigFile': str(imported)}), encoding='utf-8')
    config = profile / 'config/opencode/opencode.jsonc'
    config.parent.mkdir(parents=True, exist_ok=True)
    config.write_text('// Preserve the local comment.\n' + json.dumps(plan['configuration']), encoding='utf-8')
    report = {'success': False, 'profile_isolated': True, 'remote_model_called': False,
        'scripted_api_fixture': True, 'engine_sha256': args.engine_sha256, 'checks': {}, 'providers': []}
    windows, owned = GUI.Windows(), None
    def stage(name):
        report['stage'] = name
        (output / 'progress.json').write_text(json.dumps(report, ensure_ascii=True, indent=2), encoding='utf-8')
    def expired():
        report.update(success=False, error='The provider editor verification exceeded 300 seconds.')
        if owned:
            report['cleanup'] = owned.close()
        (output / 'result.json').write_text(json.dumps(report, ensure_ascii=True, indent=2), encoding='utf-8')
        os._exit(1)
    watchdog = threading.Timer(300, expired)
    watchdog.daemon = True
    watchdog.start()
    try:
        stage('launch')
        owned = GUI.OwnedGui(windows, app, environment)
        owned.resume()
        endpoint, _ = GUI.await_cdp(windows, owned, port, time.monotonic() + 60)
        with GUI.driver_environment(environment), sync_playwright() as playwright:
            browser = playwright.chromium.connect_over_cdp(endpoint, timeout=15000)
            page = browser.contexts[0].pages[0]
            deadline = time.monotonic() + 60
            while time.monotonic() < deadline:
                pages = [candidate for context in browser.contexts for candidate in context.pages]
                candidate = next((item for item in pages if '/auth/connect/' not in item.url and
                    urllib.parse.urlsplit(item.url).hostname == '127.0.0.1' and item.locator('#root').count()), None)
                if candidate and candidate.evaluate('!!document.querySelector("#root")?.children.length'):
                    page = candidate
                    break
                page.wait_for_timeout(200)
            else:
                raise ValueError('Native provider editor did not load')
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)[:500]))
            origin = urllib.parse.urlsplit(page.url)
            settings = urllib.parse.urlunsplit((origin.scheme, origin.netloc, '/settings', 'tab=providers', ''))
            page.goto(settings, wait_until='domcontentloaded')
            section = page.locator('[data-component="custom-providers-section"]')
            section.wait_for(state='visible', timeout=20000)
            for provider in providers:
                row = section.locator(f'[data-cathorizon-provider-row="{provider}"]')
                row.wait_for(state='visible', timeout=20000)
                for round_index in (1, 2):
                    stage(f'{provider}-edit-{round_index}')
                    row.locator('[data-cathorizon-provider-action="edit"]').click()
                    form = page.locator('[data-cathorizon-provider-form]')
                    form.wait_for(state='visible', timeout=10000)
                    field = lambda name: form.locator(f'[data-cathorizon-provider-field="{name}"]')
                    GUI.require(field('apiKey').get_attribute('type') == 'password', 'API key input is not masked')
                    GUI.require(field('package').input_value() == providers[provider]['package'], 'An existing provider package disappeared from the selector')
                    key = f'fixture-{provider}-{round_index}'
                    expected_keys[provider] = key
                    field('apiKey').fill(key)
                    field('models').fill('editor-original\neditor-added')
                    details = form.locator('[data-cathorizon-model-details]')
                    if not details.evaluate('(element) => element.open'):
                        details.locator('summary').click()
                    model = form.locator('[data-cathorizon-model="editor-added"]')
                    model.locator('[data-cathorizon-model-field="name"]').fill(f'Edited {provider} {round_index}')
                    package = CHAT if provider == 'agentrouter' else RESPONSES
                    model.locator('[data-cathorizon-model-field="package"]').select_option(package)
                    if round_index == 1:
                        page.screenshot(path=str(output / f'{provider}-editor.png'), full_page=False)
                    with page.expect_response(lambda response: response.url.endswith('/_larpcode/custom-providers') and response.request.method == 'POST') as saved:
                        page.locator('[data-cathorizon-provider-action="save"]').click()
                    GUI.require(saved.value.status == 200 and saved.value.json().get('ok'), 'Editor save failed')
                    form.wait_for(state='hidden', timeout=10000)
                    stage(f'{provider}-generate-{round_index}')
                    reply = page.evaluate('''async model => {
                      const until=Date.now()+20000;
                      while(Date.now()<until){
                        const response=await fetch('/api/experimental/generate/text',{method:'POST',
                          headers:{'content-type':'application/json'},body:JSON.stringify({model,prompt:'OK'})});
                        const body=await response.json();
                        if(response.ok&&body.data?.text?.trim())return {passed:true,http:response.status};
                        await new Promise(resolve=>setTimeout(resolve,250));
                      }
                      return {passed:false};
                    }''', {'providerID': provider, 'id': 'editor-added'})
                    GUI.require(reply['passed'], 'Edited model or key did not reach the generation route')
                    GUI.require(calls[-1]['new_key_used'] and calls[-1]['provider'] == provider, 'Stale provider credential used')
                    GUI.require(calls[-1]['model'] == 'editor-added', 'The edited model ID did not reach the provider')
                    GUI.require(calls[-1]['path'].endswith('/chat/completions' if provider == 'agentrouter' else '/responses'), 'Wrong model protocol used')
                    report['providers'].append({'provider': provider, 'round': round_index, 'new_key_used': True,
                        'edited_model_used': True, 'protocol': package, 'http': reply['http']})
                page.screenshot(path=str(output / f'{provider}-settings.png'), full_page=False)
            local_text = config.read_text(encoding='utf-8')
            report['checks'] = {'six_key_updates_and_model_calls': len(report['providers']) == 6,
                'original_jsonc_preserved': helpers.fingerprint(imported) == original_hash,
                'local_comment_preserved': '// Preserve the local comment.' in local_text,
                'no_javascript_errors': not errors, 'local_api_received_six_updates': len(calls) >= 6}
            report['page_errors'] = errors
            report['success'] = all(report['checks'].values())
            report['cleanup'] = owned.close()
            owned = None
    except Exception as error:
        report['error'] = str(error)
        report['traceback'] = traceback.format_exc()[-5000:]
        if owned:
            report['owned_windows'] = windows.windows(owned.pid)
    finally:
        watchdog.cancel()
        if owned:
            report['cleanup'] = owned.close()
        server.shutdown()
        server.server_close()
        (output / 'result.json').write_text(json.dumps(report, ensure_ascii=True, indent=2), encoding='utf-8')
    print(json.dumps(report, ensure_ascii=True))
    return 0 if report['success'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
