#!/usr/bin/env python3
"""Exercise the 0.10.1 V5 send paths with synthetic API traffic only.

py -3.13 -B tools/check_0101_enhancer.py
Use --engine, --engine-sha256, --compiled-inputs and --compiled-inputs-sha256
together for pinned compiled static assets. No upstream model is contacted.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import threading
import time
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

from check_0100_queue import QueueApi, EDIT, EDITOR, INBOX, POSTS, queued, deleted
from check_0100_ui import fixture, asset_reader, require


VERSION = '0.10.1'
OUTPUT = fixture.ROOT / 'analysis/qa-0101-enhancer'
SESSION, SETTINGS, ENHANCE, PROMPT = fixture.SESSION, fixture.SETTINGS, fixture.ENHANCE, fixture.PROMPT
# Session metadata only. The Enhancer has its own transports; the browser
# fixture never contacts them or a configured model.
PROVIDER = {'id': '12zx', 'name': '12ZX'}
MODEL = {'providerID': PROVIDER['id'], 'modelID': 'gpt-6.3-astra'}
DRAFT = 'faz um painel de vendas'
LOCAL = 'Faça um painel de vendas.'
REMOTE = 'Crie um painel para acompanhar as vendas.'
EDITED = ' com dados do mês de março'
UPSTREAM_ERROR = {'error': {'type': 'upstream_error', 'code': 'upstream_error', 'message': 'private_fixture_detail'}}
TYPING = ('typing-502', 'typing-late', 'typing-settings', 'typing-mark')
EDITS = ('edit', 'edit-steer', 'edit-off')
TOGGLE = '[data-slot=gambiarra-prompt-enhancer-toggle]:visible'
SUBMIT = '[data-action=composer-submit]:visible'
CASES = ('echo', 'timeout', 'unavailable', 'toggle-reload', 'rejected-save', 'stale-off', 'stale-on',
         'cancel', 'direct', 'queue', 'queue-key', *EDITS, 'switch-edit', 'manual', 'auto', 'literal', 'raw',
         'post-error', 'invalid-settings', 'disabled-on-preview', 'upstream_error', 'upstream-timeout',
         'preview-timeout', 'session-502', 'local-502', 'local-upstream-timeout', 'local-408', 'local-typed',
         *TYPING)


class Api(QueueApi):
    @property
    def data(self):
        return {**super().data, '/api/provider': [PROVIDER],
                '/api/session/active': {SESSION: 'running'} if self.server.busy else {}}

    def settings(self):
        return dict(ok=True, enabled=self.server.enabled, mode='auto', customInstructions='')

    def delayed(self, result, status=200):
        s = self.server
        s.started.set()
        try:
            if not s.release.wait(32 if s.case == 'preview-timeout' else 12):
                s.unhandled.append(('timeout', urlsplit(self.path).path))
            self.reply(result, status)
        except ConnectionError:
            pass  # The editor cancelled the request before the reply.
        finally:
            s.finished.set()

    def do_GET(self):
        if urlsplit(self.path).path == SETTINGS:
            self.server.reads += 1
            if getattr(self.server, 'invalid_settings', False):
                return self.reply({'ok': False, 'enabled': False})
            if getattr(self.server, 'hold_settings', False):
                return self.delayed(self.settings())
            return self.reply(self.settings())
        return super().do_GET()

    def do_POST(self):
        url = urlsplit(self.path)
        s = self.server
        if url.path == PROMPT and s.case in ('post-error', 'session-502'):
            s.calls.append(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
            if s.case == 'session-502':
                return self.delayed(UPSTREAM_ERROR, 502)
            return self.reply({'error': 'synthetic session failure'}, 503)
        if url.path not in (ENHANCE, SETTINGS):
            return super().do_POST()
        body = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))) or b'{}')
        if url.path == SETTINGS:
            value = parse_qs(url.query).get('enabled', [None])[0]
            enabled = body.get('enabled') if value is None else value == '1'
            s.writes.append(enabled)
            if s.case == 'rejected-save':
                return self.reply({**self.settings(), 'ok': False})
            if isinstance(enabled, bool):
                s.enabled = enabled
            return self.reply(self.settings())
        if body.get('markOnly'):
            s.marks.append(body)
            if s.case == 'typing-mark':
                return self.delayed({'ok': True, 'marked': True})
            return self.reply({'ok': True, 'marked': True})
        s.attempts.append(body)
        if s.case == 'disabled-on-preview':
            s.enabled = False
        if not s.enabled and not body.get('force'):
            return self.reply({'ok': False, 'errorCode': 'enhancer_disabled'})
        if s.case in ('upstream_error', 'upstream-timeout'):
            s.upstream_type = UPSTREAM_ERROR['error']['type'] if s.case == 'upstream_error' else 'request_timeout'
            failure = UPSTREAM_ERROR if s.case == 'upstream_error' else {
                'error': {'type': 'request_timeout', 'code': 'request_timeout', 'message': 'private_fixture_detail'}}
            return self.reply(failure, 502 if s.case == 'upstream_error' else 504)
        if s.case == 'typing-502':
            return self.delayed(UPSTREAM_ERROR, 502)
        draft = body['text']
        result = dict(ok=True, original=draft, enhanced=REMOTE, engine='kilo-auto', skipped=False,
                      mode='auto', turn='followup' if body.get('sessionID') else 'initial')
        if s.case in ('timeout', 'unavailable', 'echo'):
            result.update(engine='local-compiler', fallbackReason=s.case if s.case != 'echo' else 'unchanged',
                          enhanced=LOCAL)
        if s.case == 'local-502':
            result.update(engine='local-compiler', fallbackReason='upstream_error', fallbackStatus=502, enhanced=LOCAL)
        if s.case == 'local-typed':
            result.update(engine='local-compiler', fallbackReason='upstream_error', enhanced=LOCAL)
        if s.case in ('local-upstream-timeout', 'local-408'):
            result.update(engine='local-compiler', fallbackReason='upstream_timeout', enhanced=LOCAL,
                          fallbackStatus=408 if s.case == 'local-408' else 504)
        if s.case in ('echo', 'literal'):
            result.update(skipped=True, enhanced=draft, skipReason='unchanged' if s.case == 'echo' else 'literal_prompt')
            if s.case == 'literal':
                result.update(engine='bypass')
        if s.case in ('cancel', 'direct', 'typing-late', 'preview-timeout'):
            return self.delayed(result)
        return self.reply(result)


def exercise(page, s, output):
    case = s.case
    page.goto(s.origin, wait_until='load')
    page.get_by_role('button', name='Nova sessão', exact=True).first.click()
    fixture.chat.ui.base.open_session(page, SESSION)
    toggle = page.locator(TOGGLE)
    editor = page.locator(EDITOR)
    submit = page.locator(SUBMIT)
    banner = page.locator('.gb-pe-banner:visible')
    mode = page.get_by_role('button', name=re.compile('^Modo do Prompt Enhancer'))

    def state():
        expect(mode).to_be_enabled()
        expect(toggle).to_have_attribute('aria-pressed', str(s.enabled).lower())

    def posted():
        return page.expect_response(lambda r: r.request.method == 'POST' and urlsplit(r.url).path == PROMPT)

    def sent(text, delivery=None, marked=True):
        expect(banner).to_have_count(0)
        expect(editor).to_have_text('')
        require(len(s.calls) == 1, 'Expected one session admission')
        post = s.calls[0]
        require(post['text'] == text and post['metadata']['displayText'] == text, 'Wrong reviewed draft')
        if delivery:
            require(post['delivery'] == delivery, 'Wrong delivery after review')
        if marked:
            require(post['metadata'].get('promptEnhancerReviewed') is True, 'Lost review marker at admission')
        marks = [{'text': text, 'sessionID': SESSION, 'markOnly': True}] if marked and s.enabled else []
        require(s.marks == marks, 'Wrong number, scope or content of review marks')

    state()
    expect(page.locator('[data-action=composer-model]:visible')).to_contain_text(PROVIDER['name'])
    expect(page.locator('[data-action=composer-model]:visible')).to_contain_text('GPT-6.3 Astra')
    if case in ('echo', 'manual', 'auto', 'upstream_error', 'upstream-timeout', 'preview-timeout', *TYPING):
        mode.click()
        page.get_by_text('Envio automático: desligado', exact=True).click()
        require(page.evaluate('k => localStorage.getItem(k)', fixture.AUTO_KEY) == 'true', 'Missing explicit opt-in')
        state()
    if case in ('toggle-reload', 'rejected-save'):
        with page.expect_response(lambda r: r.request.method == 'POST' and urlsplit(r.url).path == SETTINGS):
            toggle.click()
        if case == 'rejected-save':
            expect(page.get_by_text('Não foi possível alterar o Enhancer. Tente novamente.')).to_be_visible()
        state()
        page.reload(wait_until='load')
        state()
        require(s.writes == [True] and s.enabled == (case == 'toggle-reload'), 'Toggle was not persisted correctly')
        require(page.evaluate('k => localStorage.getItem(k)', fixture.AUTO_KEY) is None, 'Activation changed auto-send')
    if case in ('stale-off', 'stale-on'):
        # Another mounted editor changed the shared preference after this one loaded.
        s.enabled = not s.enabled
    if case in EDITS:
        page.locator(EDIT).click()
        expect(editor).to_have_text('pending')
    draft = {'literal': 'Responda só JSON.', 'raw': DRAFT + ' #raw'}.get(case, DRAFT)
    editor.fill(draft)
    if case == 'edit-off':
        with deleted(page, s.items[0]):
            editor.press('Enter')
        sent(draft, 'queue', marked=False)
        require(not s.attempts and 'promptEnhancerReviewed' not in s.calls[0]['metadata'],
                'OFF incorrectly marked the unreviewed queue edit')
        return
    if case in TYPING:
        s.hold_settings = case == 'typing-settings'
        editor.press('Enter')
        if case == 'typing-mark':
            expect(banner).to_have_attribute('data-phase', 'countdown')
            editor.press('Enter')
        phase = {'typing-settings': 'loading', 'typing-mark': 'sending'}.get(case, 'reformulating')
        expect(banner).to_have_attribute('data-phase', phase)
        expect(submit).to_be_disabled()
        require(s.started.wait(3), 'Missing held request')
        expect(editor).to_have_attribute('contenteditable', 'true', timeout=1500)
        editor.press('Control+End')
        page.keyboard.insert_text(EDITED)
        expected = (REMOTE if case == 'typing-mark' else draft) + EDITED
        expect(editor).to_have_text(expected)
        expect(banner).to_have_count(0)
        if case == 'typing-502':
            page.screenshot(path=output / 'typing-502-pending.png', animations='disabled')
        if case == 'typing-late':
            # A late result still belongs to the old attempt after edit + undo.
            editor.fill(draft)
            expected = draft
        s.release.set()
        require(s.finished.wait(3), 'The held reply was not released')
        fixture.expect_no_send(page)
        expect(editor).to_have_text(expected)
        expect(banner).to_have_count(0)
        require(len(s.attempts) == int(case != 'typing-settings') and len(s.marks) == int(case == 'typing-mark')
                and not s.calls and EDITED not in json.dumps([s.attempts, s.marks], ensure_ascii=False),
                'A late response submitted the draft or disclosed a newer edit')
        return
    if case in ('upstream_error', 'upstream-timeout', 'preview-timeout'):
        started = time.monotonic()
        if case in ('upstream_error', 'upstream-timeout'):
            with page.expect_response(lambda r: urlsplit(r.url).path == ENHANCE) as failed:
                submit.click()
            expected_status = 502 if case == 'upstream_error' else 504
            expected_type = 'upstream_error' if case == 'upstream_error' else 'request_timeout'
            require(failed.value.status == expected_status and s.upstream_type == expected_type,
                    'Fixture did not serve the expected typed upstream failure')
            notice = page.get_by_text(re.compile(
                r'Enhancer indisponível \(HTTP 502\)' if case == 'upstream_error'
                else r'Tempo esgotado no provedor \(HTTP 504\)'))
        else:
            editor.press('Enter')
            expect(banner).to_have_attribute('data-phase', 'reformulating')
            notice = page.get_by_text(re.compile('Tempo esgotado no Enhancer'))
        expect(notice).to_be_visible(timeout=27000 if case == 'preview-timeout' else 3000)
        s.elapsed = round(time.monotonic() - started, 3)
        if case == 'preview-timeout':
            require(21.5 <= s.elapsed < 28, 'Unexpected preview deadline')
            s.release.set()
            require(s.finished.wait(3), 'Late preview was not released')
        expect(page.get_by_text('private_fixture_detail')).to_have_count(0)
        expect(banner).to_have_count(0)
        expect(editor).to_have_text(draft)
        expect(editor).to_be_editable()
        page.screenshot(path=output / f'{case}.png', animations='disabled')
        fixture.expect_no_send(page)
        require(len(s.attempts) == 1 and not s.calls and not s.marks, 'Failed preview sent or retried the draft')
        return
    if case in ('invalid-settings', 'disabled-on-preview'):
        s.invalid_settings = case == 'invalid-settings'
        editor.press('Enter')
        message = ('Não foi possível carregar o Enhancer. Tente novamente ou use #raw para enviar sem revisão.'
                   if s.invalid_settings else 'O Enhancer foi desligado. Confirme o envio do original.')
        expect(page.get_by_text(message)).to_be_visible()
        expect(editor).to_have_text(draft)
        expect(editor).to_have_attribute('contenteditable', 'true')
        require(len(s.attempts) == int(case == 'disabled-on-preview') and not s.marks and not s.calls,
                'Unconfirmed preference sent a prompt')
        return
    if case in ('rejected-save', 'raw', 'literal', 'stale-on'):
        if case == 'stale-on':
            editor.press('Enter')
            expect(page.get_by_text('O Enhancer foi desligado. Confirme o envio do original.')).to_be_visible()
            expect(editor).to_have_text(draft)
            require(not s.attempts and not s.calls and not s.marks, 'Stale ON disclosed the draft')
            state()
        with posted():
            editor.press('Enter')
        sent(draft, marked=False)
        require(len(s.attempts) == int(case == 'literal'), 'Unexpected enhancement for OFF or explicit bypass')
        return

    alternate = page.locator('[data-action=composer-alternate-delivery]:visible')
    delivery = None
    if case in ('queue', 'queue-key'):
        delivery = 'queue' if 'fila' in alternate.inner_text().lower() else 'steer'
        if case == 'queue':
            alternate.click()
        else:
            editor.press('Control+Enter')
    elif case == 'manual':
        editor.press('Control+Shift+e')
    elif case in ('timeout', 'toggle-reload', 'direct'):
        submit.click()
    else:
        editor.press('Enter')
    if case in ('cancel', 'direct'):
        expect(banner).to_have_attribute('data-phase', 'reformulating')
        require(s.started.wait(3), 'Missing delayed request')
        expect(submit).to_be_disabled()
        page.locator('form[data-component=composer]').evaluate('f => f.requestSubmit()')
        if case == 'cancel':
            page.keyboard.press('Escape')
            expect(banner).to_have_count(0)
            expect(editor).to_have_text(draft)
            editor.fill('Outro pedido')
        else:
            with posted():
                banner.get_by_role('button', name='Enviar direto').click()
        s.release.set()
        require(s.finished.wait(3), 'Late response was not released')
        page.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
        require(len(s.attempts) == 1, 'Duplicate enhancement')
        if case == 'cancel':
            expect(editor).to_have_text('Outro pedido')
            require(not s.calls and not s.marks, 'Cancelled draft escaped')
        else:
            sent(draft)
        return

    expect(banner).to_have_attribute('data-phase', 'countdown' if case == 'auto' else 'ready')
    proposal = DRAFT if case == 'echo' else LOCAL if case in ('timeout', 'unavailable') or case.startswith('local-') else REMOTE
    expect(editor).to_have_text(proposal)
    expect(editor).to_have_attribute('contenteditable', 'true')
    require(not s.calls and not s.marks and len(s.attempts) == 1, 'Sent without confirmation or duplicated preview')
    require(s.attempts[0] == {'text': draft, 'sessionID': SESSION, 'directory': fixture.chat.ui.DIRECTORY,
                              'mode': 'auto', 'force': case == 'manual'}, 'Unexpected draft or context')
    if case in ('echo', 'timeout', 'unavailable') or case.startswith('local-'):
        page.set_viewport_size(fixture.COMPACT)
        expect(banner).to_contain_text('Local')
        expect(banner).to_contain_text({'echo': 'Sem alteração', 'timeout': 'tempo esgotado',
                                       'unavailable': 'IA indisponível', 'local-502': 'IA indisponível (HTTP 502)',
                                       'local-408': 'tempo esgotado no provedor (HTTP 408)', 'local-typed': 'IA indisponível',
                                       'local-upstream-timeout': 'tempo esgotado no provedor (HTTP 504)'}[case])
        if case == 'local-typed':
            expect(banner).not_to_contain_text('HTTP')
        for button in banner.get_by_role('button').all():
            button.click(trial=True)
        fixture.capture(page, output / f'{case}.png')
    if case in ('manual', 'echo'):
        fixture.expect_no_send(page)
    if case == 'session-502':
        with posted() as failed:
            editor.press('Enter')
            expect(editor).to_have_text('')
            require(s.started.wait(3), 'No pending session request')
            editor.fill('Próximo pedido ainda em edição')
            s.release.set()
        require(failed.value.status == 502, 'Expected HTTP 502 from the session')
        fixture.expect_no_send(page)
        expect(editor).to_have_text('Próximo pedido ainda em edição')
        fixture.capture(page, output / 'session-502-new-draft.png')
        require(len(s.calls) == len(s.attempts) == len(s.marks) == 1 and s.calls[0]['text'] == proposal,
                'Failed session admission replayed the confirmed prompt or sent a newer edit')
        return
    if case == 'post-error':
        with posted() as failed:
            editor.press('Enter')
        require(failed.value.status == 503, 'Unexpected session response')
        expect(banner).to_have_count(0)
        expect(editor).to_have_text(proposal)
        expect(editor).to_have_attribute('contenteditable', 'true')
        require(len(s.calls) == len(s.attempts) == len(s.marks) == 1,
                'A failed admission replayed the confirmed draft')
        return
    if case == 'switch-edit':
        page.locator(EDIT).click()
        expect(editor).to_have_text('pending')
        expect(banner).to_have_count(0)
        require(not s.calls and not s.marks, 'Review affected a different queue item')
        return
    if case == 'toggle-reload':
        banner.get_by_role('button', name='Restaurar original').click()
        expect(editor).to_have_text(draft)
        toggle.click()
        expect(toggle).to_have_attribute('aria-pressed', 'false')
        page.reload(wait_until='load')
        state()
        require(s.writes == [True, False], 'OFF was lost on reload')
        editor.fill(draft)
        with posted():
            submit.click()
        sent(draft, marked=False)
        require(len(s.attempts) == 1, 'OFF triggered a new enhancement')
        return
    if case in EDITS:
        if case == 'edit-steer':
            proposal += ' Mantenha as colunas.'
            editor.press('Control+End')
            page.keyboard.insert_text(' Mantenha as colunas.')
            expect(editor).to_have_text(proposal)
        fixture.capture(page, output / f'{case}-review.png')
        with deleted(page, s.items[0]):
            editor.press('Control+Enter' if case == 'edit-steer' else 'Enter')
        delivery = 'steer' if case == 'edit-steer' else 'queue'
        require(len(s.items) == 1 and s.calls[0]['metadata']['custom'] == {'keep': 'pending'},
                'Edited queue item was duplicated or unrelated metadata was lost')
    elif case == 'auto':
        with posted():
            expect(banner).to_have_count(0, timeout=7500)
    else:
        with posted():
            if case in ('echo', 'queue-key'):
                editor.press('Enter')
            elif case == 'timeout':
                submit.click()
            else:
                banner.get_by_role('button', name='Enviar', exact=True).click()
    sent(proposal, delivery)
    require(len(s.attempts) == 1, 'Confirmed proposal was rewritten again')


def run_case(browser, asset, case, output):
    row = dict(errors=[], blocked=[])
    with fixture.chat.ui.Fixture() as s, browser.new_context(locale='pt-BR', viewport=fixture.chat.DESKTOP,
            service_workers='block', accept_downloads=False) as context:
        s.RequestHandlerClass = Api
        s.origin = f'http://127.0.0.1:{s.server_port}/'
        s.asset, s.case, s.calls, s.attempts, s.marks, s.writes, s.reads = asset, case, [], [], [], [], 0
        s.started, s.release, s.finished = threading.Event(), threading.Event(), threading.Event()
        s.enabled = case not in ('toggle-reload', 'rejected-save', 'stale-off', 'manual', 'edit-off')
        s.busy = case in ('queue', 'queue-key', *EDITS, 'switch-edit')
        s.items = []
        if case in (*EDITS, 'switch-edit'):
            target = queued('pending', variant='high', **MODEL)
            target['payload']['metadata'].pop('promptEnhancerReviewed')
            s.items.append(target)
        s.model = {**fixture.chat.MODEL, **MODEL, 'provider': PROVIDER, 'id': MODEL['modelID'], 'name': 'GPT-6.3 Astra'}
        s.models = [s.model]
        s.sessions[SESSION].update(agent='build', status='running' if s.busy else 'idle', model={
            'provider': PROVIDER, 'providerID': PROVIDER['id'], 'id': s.model['id']})
        s.studio_state['promptEnhancer'] = {'enabled': False}
        s.jb['enabled'] = False

        def guard(route):
            req = route.request
            path = urlsplit(req.url).path
            if req.url.startswith(s.origin) and (req.method == 'GET' or
                    req.method == 'POST' and path in POSTS | {SETTINGS, ENHANCE, fixture.MODEL} or
                    req.method == 'DELETE' and path == INBOX + '/msg_pending' and case in EDITS):
                return route.continue_()
            row['blocked'].append(req.method + ' ' + path)
            route.abort()

        context.route('**/*', guard)
        context.route_web_socket('**/*', lambda sock: (row['blocked'].append('socket'), sock.close()))
        worker = threading.Thread(target=s.serve_forever, args=(.05,), daemon=True)
        worker.start()
        try:
            page = context.new_page()
            page.set_default_timeout(9000)
            page.on('pageerror', lambda err: row['errors'].append(str(err)[:400]))
            def console(message):
                if message.type != 'error':
                    return
                expected = {'post-error': (PROMPT, '503'), 'session-502': (PROMPT, '502'),
                            'upstream_error': (ENHANCE, '502'), 'upstream-timeout': (ENHANCE, '504'),
                            'typing-502': (ENHANCE, '502')}.get(case)
                if (expected and urlsplit(message.location.get('url', '')).path == expected[0]
                        and expected[1] in message.text):
                    row.setdefault('expected_http_errors', []).append(int(expected[1]))
                    return
                row['errors'].append(message.text[:400])
            page.on('console', console)
            try:
                exercise(page, s, output)
            except Exception as exc:
                row['errors'].append(f'{type(exc).__name__}: {str(exc)[:650]}')
                page.screenshot(path=output / f'{case}-failure.png')
            finally:
                page.close()
        finally:
            s.release.set()
            s.shutdown()
            worker.join()
        row.update(reads=s.reads, writes=s.writes, attempts=len(s.attempts), marks=len(s.marks), posts=len(s.calls),
                   unhandled=s.unhandled, deliveries=[c.get('delivery') for c in s.calls])
        if s.calls:
            row['reviewed'] = [c.get('metadata', {}).get('promptEnhancerReviewed') is True for c in s.calls]
            row['model_preserved'] = all(all(c.get('metadata', {}).get('model', {}).get(k) == v
                                               for k, v in MODEL.items()) for c in s.calls)
            if not row['model_preserved']:
                row['errors'].append('Unexpected provider or model at admission')
        if hasattr(s, 'elapsed'):
            row['elapsed_s'] = s.elapsed
        if hasattr(s, 'upstream_type'):
            row['upstream_type'] = s.upstream_type
    row['success'] = not (row['blocked'] or row['errors'] or row['unhandled'])
    print(case, 'PASS' if row['success'] else json.dumps(row), flush=True)
    return row


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.add_argument('--case', action='append', choices=CASES)
    parser.set_defaults(version=VERSION, assets=fixture.chat.ui.base.ASSETS)
    args = parser.parse_args()
    pins = (args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256)
    if any(p is not None for p in pins) and not (all(pins) and all(re.fullmatch('[a-fA-F0-9]{64}', p) for p in pins[1::2])):
        parser.error('Supply engine and compiled inputs together with both full SHA-256 hashes')
    backend = 'engine' if args.engine else 'source'
    now = datetime.now(timezone.utc)
    output = OUTPUT / f'{backend}-{now:%Y%m%d-%H%M%S-%f}'
    require(output.resolve() == output, 'Linked QA output refused')
    output.mkdir(parents=True, exist_ok=False)
    print('Private evidence:', output, flush=True)
    cases = tuple(dict.fromkeys(args.case or CASES))
    report = dict(private=True, version=VERSION, backend=backend, utc=now.isoformat(), cases={}, assets={}, success=False,
                  synthetic_session_model=MODEL, real_model_calls=0,
                  scope='V5 composer; static assets only; synthetic loopback API; no provider or installed profile',
                  harness_sha256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest())
    if not args.engine:
        # Record source identities separately: the browser fixture mocks the API.
        report['source_identities'] = {}
        for name in ('core/src/gambiarra-prompt-enhancer.ts', 'core/src/cathorizon-prompt-enhancer.ts',
                     'server/src/handlers/gambiarra-prompt-enhancer.ts', 'core/test/cathorizon-0101-enhancer.test.ts'):
            data = (fixture.ROOT / 'source/packages' / name).read_bytes()
            report['source_identities']['packages/' + name] = {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
    cache, lock = {}, threading.Lock()
    try:
        with asset_reader(args, output, report) as read, sync_playwright() as pw:
            def asset(name):
                with lock:
                    if name not in cache:
                        cache[name] = read(name)
                        report['assets'][name] = hashlib.sha256(cache[name]).hexdigest()
                    return cache[name]

            with pw.chromium.launch(args=['--disable-background-networking', '--disable-sync', '--no-proxy-server',
                                         '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']) as browser:
                report['chromium'] = browser.version
                for case in cases:
                    report['cases'][case] = run_case(browser, asset, case, output)
            for path in ('index.html', '_assets/logo-_3Tz97HL.js', '_assets/route-DBga2CR2.js',
                         '_assets/cathorizon-enhancer-machine.js'):
                require(path in cache, 'Missing asset ' + path)
            if not args.engine:
                report['changed_assets'] = [name for name, data in cache.items() if read(name) != data]
                require(not report['changed_assets'], 'Source assets changed during the run')
        report['passed'] = sum(row['success'] for row in report['cases'].values())
        report['success'] = report['passed'] == len(cases)
    finally:
        report['screenshots'] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(output.glob('*.png'))}
        (output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"{report['passed']}/{len(cases)} cases, {len(cache)} assets, {len(report['screenshots'])} screenshots")
    return int(not report['success'])


if __name__ == '__main__':
    raise SystemExit(main())
