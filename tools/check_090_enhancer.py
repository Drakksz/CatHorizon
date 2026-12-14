#!/usr/bin/env python3
"""Exercise the V5 composer in Chromium against a disposable loopback API.

Run from the project root: py -3.13 -B tools/check_090_enhancer.py
Pass the same four engine pins as check_090_questions.py to serve compiled assets.
The session endpoints record synthetic submissions only. No model runs.
"""
import argparse
import hashlib
import json
import mimetypes
from datetime import datetime, timezone
from pathlib import Path
import re
import tempfile
import threading
import time
from urllib.parse import unquote, urlsplit

from playwright.sync_api import TimeoutError as PlaywrightTimeoutError, expect, sync_playwright

import check_082_chat_ui as chat
from check_090_questions import asset_reader


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'analysis/qa-090-enhancer'
SESSION = chat.ui.base.SESSION_ID  # Persisted, idle session; not the busy follow-up fixture.
SETTINGS = '/_larpcode/prompt-enhancer'
ENHANCE = SETTINGS + '/enhance'
MODEL = f'/api/session/{SESSION}/model'
PROMPT = f'/api/session/{SESSION}/prompt'
AUTO_KEY = 'cathorizon:enhancer:auto-send'
COMPACT = {'width': 626, 'height': 481}
ORIGINAL = 'Revise a documentação do projeto e indique três melhorias.'
IMPROVED = 'Revise a documentação do projeto. Liste três melhorias e justifique cada uma.'
EDITED = IMPROVED + ' Use exemplos em português.'
CATALOGS = {'max': ['high', 'xhigh', 'max', 'ultra', 'persistent'], 'xhigh': ['high', 'xhigh'], 'high': ['high']}


def require(condition, message):
    if not condition:
        raise AssertionError(message)


class Handler(chat.ChatHandler):
    @property
    def data(self):
        active = {SESSION: 'running'} if self.server.case == 'alternate' else {}
        return {**chat.ChatHandler.data, '/api/session/active': active, '/api/model': [self.server.model],
                '/api/model/default': self.server.model}

    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if path == SETTINGS:
            if self.server.case == 'loading' and not self.server.release.wait(12):
                self.server.unhandled.append(('TIMEOUT', path))
            return self.reply({'ok': True, 'enabled': True, 'mode': 'auto', 'customInstructions': self.server.rules})
        if path.startswith(('/api/', '/_larpcode/', '/_cathorizon/')):
            return super().do_GET()
        name = 'index.html' if path == '/' else path.lstrip('/')
        try:
            data = self.server.asset(name)
        except Exception as exc:
            self.server.unhandled.append((name, str(exc)))
            return self.reply({}, 404)
        return self.reply(data, content_type=mimetypes.guess_type(name)[0] or 'application/octet-stream')

    def do_POST(self):
        path = urlsplit(self.path).path
        if path not in (SETTINGS, ENHANCE, MODEL, PROMPT):
            return super().do_POST()
        body = json.loads(self.rfile.read(min(int(self.headers['Content-Length']), 65536)))
        s = self.server
        s.calls.append({'path': path, 'body': body, 'time': time.monotonic()})
        if path == SETTINGS:
            if s.behavior != 'reject-rules':
                s.rules = body['customInstructions']
            return self.reply({'ok': True, 'enabled': True, 'mode': 'auto', 'customInstructions': s.rules})
        if path == MODEL:
            return self.reply(b'', 204)
        if path == PROMPT:
            return self.reply({'data': {'id': body['id']}})
        if body.get('markOnly'):
            return self.reply({'ok': True, 'marked': s.behavior != 'reject-mark'})
        if s.behavior == 'error':
            return self.reply({'ok': False, 'error': 'fixture rejection'})
        delayed = s.behavior == 'delay'
        if delayed:
            s.started.set()
            if not s.release.wait(12):
                s.unhandled.append(('TIMEOUT', path))
        try:
            return self.reply({'ok': True, 'original': body['text'], 'enhanced': IMPROVED,
                               'turn': 'followup' if body.get('sessionID') else 'initial',
                               'mode': body['mode'], 'skipped': False})
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            if not delayed:
                raise
        finally:
            if delayed:
                s.finished.set()


def capture(page, path, *selectors):
    """Keep the composer and any portal visible, without scrolling the page to take the shot."""
    page.evaluate('document.fonts.ready')
    clip = page.evaluate('''selectors => {
        const boxes = selectors.map(s => document.querySelector(s).getBoundingClientRect());
        const x = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.left))) - 12);
        const y = Math.max(0, Math.floor(Math.min(...boxes.map(b => b.top))) - 12);
        return {x, y, width: Math.min(innerWidth, Math.ceil(Math.max(...boxes.map(b => b.right))) + 12) - x,
                      height: Math.min(innerHeight, Math.ceil(Math.max(...boxes.map(b => b.bottom))) + 12) - y};
    }''', ['form[data-component=composer]', *selectors])
    page.screenshot(path=path, clip=clip, animations='disabled')


def verify_request(call, manual):
    body = call['body']
    require(call['path'] == ENHANCE and body.get('text') == ORIGINAL and body.get('force') is manual
            and body.get('mode') == 'auto' and body.get('sessionID') == SESSION
            and body.get('directory') == chat.ui.DIRECTORY and not body.get('markOnly'),
            f'Wrong enhance context or input: {body}')


def verify_send(calls, text, variant=None):
    # Without a variant change, the existing session model is already correct.
    paths = [ENHANCE, MODEL, PROMPT] if variant else [ENHANCE, PROMPT]
    require([c['path'] for c in calls] == paths, f'Unexpected send sequence: {calls}')
    mark, prompt = calls[0]['body'], calls[-1]['body']
    require(mark == {'text': text, 'markOnly': True, 'sessionID': SESSION}, 'Expected one mark in this session')
    require(prompt.get('text') == text, 'Session did not receive the reviewed text')
    expected_model = {'modelID': chat.MODEL['id'], 'providerID': chat.PROVIDER['id']}
    if variant:
        switch = calls[1]['body']
        model = {'id': chat.MODEL['id'], 'providerID': chat.PROVIDER['id'], 'variant': variant}
        require(switch.get('model') == model, f'Unexpected session model: {switch}')
        expected_model['variant'] = variant
    metadata = prompt.get('metadata', {})
    require(metadata.get('promptEnhancerReviewed') is True, 'Review marker missing at admission')
    require(metadata.get('model') == expected_model and metadata.get('displayText') == text,
            f'Unexpected prompt metadata: {metadata}')


def expect_no_send(page):
    """Observe a complete five-second auto-send window with an unedited review."""
    try:
        page.wait_for_event('request', predicate=lambda req: req.method == 'POST' and
                            urlsplit(req.url).path in (ENHANCE, MODEL, PROMPT), timeout=5500)
    except PlaywrightTimeoutError:
        return
    raise AssertionError('Review sent without explicit confirmation')


def exercise(page, server, case, output, result):
    editor = page.locator('[data-component=composer-editor]')
    banner = page.locator('.gb-pe-banner')
    toggle = page.locator('[data-slot=gambiarra-prompt-enhancer-toggle]')
    mode = page.get_by_role('button', name=re.compile('^Modo do Prompt Enhancer'))
    calls = server.calls

    def step(name):
        result['checks'].append(name)

    def review(phase='ready'):
        expect(banner).to_have_attribute('data-phase', phase)
        expect(banner.locator('.gb-pe-banner-mode')).to_contain_text('Pedido inicial' if case in ('initial', 'loading') else 'Continuação')
        expect(editor).to_have_attribute('contenteditable', 'true')
        expect(editor).to_have_text(IMPROVED)
        expect(banner.get_by_role('button', name='Restaurar original')).to_be_visible()
        expect(banner.get_by_role('button', name='Enviar', exact=True)).to_be_enabled()

    def restore():
        banner.get_by_role('button', name='Restaurar original').click()
        expect(banner).to_have_count(0)
        expect(editor).to_have_text(ORIGINAL)

    def unchanged():
        require(all(c['path'] == ENHANCE and not c['body'].get('markOnly') for c in calls),
                'Unexpected marking or submission before confirmation')

    def compare(current, action='Voltar ao editor'):
        banner.get_by_role('button', name='Comparar').click()
        dialog = page.get_by_role('dialog', name='Comparar versões')
        expect(dialog).to_be_visible()
        expect(dialog.locator('pre')).to_have_text([ORIGINAL, current])
        require(dialog.evaluate('el => el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().bottom <= innerHeight + 1'),
                'Comparison dialog does not fit')
        page.screenshot(path=output / f'{case}-compare.png', animations='disabled')
        dialog.get_by_role('button', name=action).click()
        expect(dialog).to_be_hidden()
        unchanged()

    page.goto(f'http://127.0.0.1:{server.server_port}/', wait_until='domcontentloaded')
    page.get_by_role('button', name='Nova sessão', exact=True).first.click()
    if case in ('initial', 'loading'):
        page.set_viewport_size({'width': 360, 'height': 481})
        editor.fill(ORIGINAL)
        if case == 'loading':
            editor.press('Enter')
            expect(banner).to_have_attribute('data-phase', 'loading')
            expect(page.locator('[data-action=composer-submit]:visible')).to_be_disabled()
            require(not calls, 'Sent before reading preferences')
            server.release.set()
        else:
            expect(mode).to_be_enabled()
            editor.press('Control+Shift+e')
        review()
        require(len(calls) == 1 and not calls[0]['body'].get('sessionID') and calls[0]['body']['force'] is (case == 'initial'),
                'First draft inherited a session')
        if case == 'loading':
            restore()
            step('first_enter_waits_for_preferences')
            return
        compare(IMPROVED, 'Restaurar original')
        expect(editor).to_have_text(ORIGINAL)
        expect(banner).to_have_count(0)
        step('first_draft_compact_comparison_restore')
        return
    chat.ui.base.open_session(page, SESSION)
    expect(toggle).to_have_attribute('aria-pressed', 'true')
    expect(mode).to_be_enabled()
    expect(page.locator('[data-action=composer-model]')).to_have_text('AgentRouter / Gemini 4 Ultra Max')
    require(page.evaluate('key => localStorage.getItem(key)', AUTO_KEY) is None, 'Unexpected auto-send preference')
    if case in CATALOGS:
        pill = page.locator('.gb-effort-pill')
        pill.click()
        dialog = page.get_by_role('dialog', name='Effort')
        dialog.get_by_role('button', name='Ultra Max', exact=True).click()
        label = 'Ultra Max · ' + case
        expect(dialog.locator('.gb-effort-pop-value')).to_have_text(label)
        expect(dialog.get_by_role('slider')).to_have_attribute('aria-valuetext', label)
        expect(pill).to_have_attribute('aria-label', re.compile(re.escape(label) + '$'))
        expect(pill.locator('.gb-effort-label')).to_have_text(label)
        require(page.evaluate("localStorage.getItem('gambiarra:effort-tier')") == 'ultra_max', 'Tier not saved')
        capture(page, output / f'effort-{case}.png', '.gb-effort-popover')
        page.keyboard.press('Escape')
        expect(dialog).to_have_count(0)
        step('ultra_max_label_and_preference')
    if case in ('high', 'auto', 'rules'):
        page.set_viewport_size(COMPACT)
    editor.fill(ORIGINAL)
    expect(editor).to_have_text(ORIGINAL)

    if case == 'rules':
        rules = 'Mantenha os nomes próprios.\nUse frases curtas.'
        dialog = page.locator('.ch-enhancer-rules')
        field = dialog.get_by_role('textbox', name='Regras personalizadas do Enhancer')
        save = dialog.get_by_role('button', name='Salvar', exact=True)

        def open_rules(action):
            mode.click()
            page.locator('.ch-enhancer-menu').get_by_text(action + ' regras personalizadas…', exact=True).click()
            expect(field).to_be_editable()
            expect(field).to_have_attribute('maxlength', '16000')
            save.click(trial=True)

        open_rules('Adicionar')
        field.fill(rules)
        server.behavior = 'reject-rules'
        save.click()
        error = dialog.get_by_role('alert')
        expect(error).to_have_text('As regras não foram salvas. Tente novamente.')
        expect(error).to_be_in_viewport(ratio=1)
        expect(field).to_have_value(rules)
        expect(save).to_be_enabled()
        page.screenshot(path=output / 'compact-rules-retry.png', animations='disabled')
        step('failed_save_preserves_rules')
        server.behavior = 'success'
        save.click()
        expect(dialog).to_be_hidden()
        open_rules('Editar')
        expect(error).to_have_count(0)
        expect(field).to_have_value(rules)
        page.screenshot(path=output / 'compact-rules.png', animations='disabled')
        dialog.get_by_role('button', name='Limpar', exact=True).click()
        expect(field).to_have_value('')
        save.click()
        expect(dialog).to_be_hidden()
        expect(editor).to_have_text(ORIGINAL)
        require([(c['path'], c['body']) for c in calls] == [(SETTINGS, {'customInstructions': value})
                for value in (rules, rules, '')] and server.rules == '', 'Unexpected preference or prompt write')
        step('retry_reopen_and_clear_rules_without_sending')
        return

    if case == 'alternate':
        alternate = page.locator('[data-action=composer-alternate-delivery]:visible')
        expected = 'queue' if 'fila' in alternate.inner_text().lower() else 'steer'
        alternate.click()
        review()
        require(len(calls) == 1, 'Alternate delivery bypassed review')
        verify_request(calls[0], False)
        with page.expect_response(lambda r: urlsplit(r.url).path == PROMPT):
            banner.get_by_role('button', name='Enviar', exact=True).click()
        verify_send(calls[1:], IMPROVED)
        require(calls[-1]['body']['delivery'] == expected, 'Review changed the delivery option')
        step('alternate_delivery_kept_across_review')
        return

    if case == 'cancel':
        server.behavior = 'delay'
        editor.press('Control+Shift+e')
        expect(banner).to_have_attribute('data-phase', 'reformulating')
        require(server.started.wait(3), 'Delayed request never arrived')
        banner.get_by_role('button', name='Cancelar').click()
        expect(banner).to_have_count(0)
        expect(editor).to_have_text(ORIGINAL)
        draft = ORIGINAL + ' Preserve os títulos.'
        editor.fill(draft)
        server.release.set()
        require(server.finished.wait(3), 'Late response was not released')
        page.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
        expect(editor).to_have_text(draft)
        expect(banner).to_have_count(0)
        require(len(calls) == 1, 'Cancelled request was retried')
        verify_request(calls[0], True)
        unchanged()
        step('cancel_late_reply_preserves_new_draft')
        server.behavior = 'error'
        editor.fill(ORIGINAL)
        editor.press('Enter')
        expect(page.get_by_text('Não foi possível melhorar o texto. O original foi mantido.')).to_be_visible()
        expect(editor).to_have_text(ORIGINAL)
        expect(editor).to_have_attribute('contenteditable', 'true')
        expect(banner).to_have_count(0)
        require(len(calls) == 2, 'Unexpected failed requests')
        verify_request(calls[1], False)
        unchanged()
        step('failed_enhance_preserves_original')
        return

    if case == 'auto':
        mode.click()
        menu = page.locator('.ch-enhancer-menu')
        item = menu.get_by_text('Envio automático: desligado', exact=True)
        expect(item).to_be_visible()
        expect(menu.get_by_text('Melhorar rascunho agora')).to_be_visible()
        actions = menu.locator('.gb-rich-menu-action')
        expect(actions).to_have_count(3)
        for action in actions.all():
            action.click(trial=True)
        item.scroll_into_view_if_needed()
        capture(page, output / 'compact-menu.png', '.ch-enhancer-menu')
        box = result['menu'] = menu.evaluate('''m => {
            const r = m.getBoundingClientRect();
            return {x:r.x, y:r.y, right:r.right, bottom:r.bottom, overflow:m.scrollWidth-m.clientWidth};
        }''')
        require(box['x'] >= -1 and box['y'] >= -1 and box['right'] <= COMPACT['width'] + 1
                and box['bottom'] <= COMPACT['height'] + 1 and box['overflow'] <= 1, f'Clipped compact menu: {box}')
        item.click()
        expect(menu).to_be_hidden()
        require(page.evaluate('key => localStorage.getItem(key)', AUTO_KEY) == 'true', 'Auto-send not persisted')
        expect(toggle).to_have_attribute('title', re.compile('Envio automático'))
        step('compact_menu_opt_in')

    if case in ('max', 'auto'):
        editor.press('Control+Shift+e')
        review()
        require(len(calls) == 1, 'Shortcut should request one review')
        verify_request(calls[0], True)
        restore()
        unchanged()
        step('manual_shortcut_review_and_restore')

    index = len(calls)
    editor.press('Enter')
    review('countdown' if case == 'auto' else 'ready')
    require(len(calls) == index + 1, 'Unexpected automatic enhancement count')
    verify_request(calls[index], False)
    unchanged()
    if case == 'auto':
        capture(page, output / 'compact-countdown.png')
        for button in banner.get_by_role('button').all():
            button.click(trial=True)
        banner.get_by_role('button', name='Pausar').click()
        review()
        expect_no_send(page)
        restore()
        unchanged()
        step('pause_auto_send')
        with page.expect_response(lambda r: urlsplit(r.url).path == PROMPT, timeout=10000):
            editor.press('Enter')
            review('countdown')
        expect(banner).to_have_count(0)
        verify_request(calls[index + 1], False)
        elapsed = result['auto_elapsed_s'] = round(calls[index + 2]['time'] - calls[index + 1]['time'], 3)
        require(elapsed >= 4.9, f'Premature auto-send after {elapsed}s')
        verify_send(calls[index + 2:], IMPROVED)
        step('automatic_single_submission_after_countdown')
        return

    expect(banner).to_contain_text('Revise antes de enviar')
    if case == 'max':
        expect_no_send(page)
        review()
        step('no_default_send_after_countdown_window')
    editor.press('Control+End')
    page.keyboard.insert_text(EDITED[len(IMPROVED):])
    expect(editor).to_have_text(EDITED)
    expect(banner).to_have_attribute('data-phase', 'ready')
    if case in ('max', 'high'):
        capture(page, output / ('desktop-review.png' if case == 'max' else 'compact-review.png'))
        compare(EDITED)
        expect(editor).to_have_text(EDITED)
        step('comparison_keeps_user_edits')
        banner.get_by_role('button', name='Restaurar original').click(trial=True)
    unchanged()
    step('default_editable_review')
    send = banner.get_by_role('button', name='Enviar', exact=True)
    if case == 'reject-mark':
        server.behavior = case
        send.click()
        expect(page.get_by_text('Envio interrompido. Seu rascunho foi mantido.')).to_be_visible()
        expect(editor).to_have_text(EDITED)
        expect(editor).to_have_attribute('contenteditable', 'true')
        expect(banner).to_have_attribute('data-phase', 'ready')
        require(len(calls) == 2 and calls[1]['path'] == ENHANCE
                and calls[1]['body'] == {'text': EDITED, 'markOnly': True, 'sessionID': SESSION}, 'Rejected mark must not send')
        step('mark_error_preserves_edit_without_send')
        return

    with page.expect_response(lambda r: urlsplit(r.url).path == PROMPT):
        if case == 'xhigh':
            editor.press('Enter')
        else:
            send.click()
    expect(banner).to_have_count(0)
    expect(editor).to_have_text('')
    verify_send(calls[index + 1:], EDITED, case)
    step('single_mark_then_session_model_and_edited_prompt')


def run_case(browser, case, output, asset):
    result = {'checks': [], 'errors': [], 'blocked': [], 'variants': CATALOGS.get(case, CATALOGS['max'])}
    with chat.ui.Fixture() as server:
        server.RequestHandlerClass = Handler
        server.asset = asset
        server.case = case
        server.rules = ''
        if case == 'alternate':
            server.sessions[SESSION].update(status='running')
        server.model = {**chat.MODEL, 'variants': [{'id': name} for name in result['variants']]}
        if case == 'xhigh':
            server.model['variants'].append({'id': 'max', 'settings': {'disabled': True}})
        server.sessions[SESSION].update(agent='build', model={'provider': chat.PROVIDER,
                                        'providerID': chat.PROVIDER['id'], 'id': chat.MODEL['id']})
        server.studio_state['promptEnhancer'] = {'enabled': True}
        server.behavior, server.calls = 'success', []
        server.started, server.release, server.finished = threading.Event(), threading.Event(), threading.Event()
        origin = f'http://127.0.0.1:{server.server_port}/'

        def guard(route):
            if route.request.url.startswith(origin):
                return route.continue_()
            result['blocked'].append('non-fixture HTTP request')
            route.abort()

        def block_socket(socket):
            result['blocked'].append('websocket')
            socket.close()

        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        context = browser.new_context(locale='pt-BR', viewport=chat.DESKTOP, service_workers='block')
        try:
            context.route('**/*', guard)
            context.route_web_socket('**/*', block_socket)
            context.add_init_script("localStorage.setItem('cathorizon.onboarding.v1.state','skipped')")
            page = context.new_page()
            page.set_default_timeout(8000)
            page.on('pageerror', lambda e: result['errors'].append(str(e)))
            page.on('console', lambda msg: result['errors'].append(msg.text) if msg.type == 'error' else None)
            try:
                exercise(page, server, case, output, result)
            except Exception as exc:
                result['errors'].append(f'{type(exc).__name__}: {exc}')
                page.screenshot(path=output / f'{case}-failure.png')
        finally:
            server.release.set()
            context.close()
            server.shutdown()
            worker.join()
        result.update(calls=server.calls, unhandled=server.unhandled)
        result['success'] = not (result['errors'] or result['blocked'] or server.unhandled)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', type=Path)
    parser.add_argument('--engine-sha256')
    parser.add_argument('--compiled-inputs', type=Path)
    parser.add_argument('--compiled-inputs-sha256')
    parser.set_defaults(version='0.9.0', assets=chat.ui.base.ASSETS)
    args = parser.parse_args()
    pins = (args.engine, args.engine_sha256, args.compiled_inputs, args.compiled_inputs_sha256)
    if any(pins) and not all(pins):
        parser.error('Supply both engine and manifest paths with their SHA-256 pins')
    OUTPUT.mkdir(parents=True, exist_ok=True)
    require(OUTPUT.resolve() == OUTPUT, 'Refusing linked QA directory')
    output = Path(tempfile.mkdtemp(prefix='run-', dir=OUTPUT))
    print(output, flush=True)
    subject = chat.ui.base.ASSETS / '_assets/logo-_3Tz97HL.js'
    digest = hashlib.sha256(subject.read_bytes()).hexdigest()
    report = {'schema_version': 1, 'private': True, 'scope': 'V5; synthetic loopback API only',
              'backend': 'engine' if args.engine else 'source',
              'utc': datetime.now(timezone.utc).isoformat(), 'logo_sha256': digest,
              'harness_sha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(), 'cases': {}}
    cache, lock = {}, threading.Lock()
    with asset_reader(args, output, report) as read, sync_playwright() as pw:
        def asset(name):
            with lock:
                if name not in cache:
                    cache[name] = read(name)
                return cache[name]

        browser = pw.chromium.launch(args=['--disable-background-networking', '--disable-sync', '--no-proxy-server',
                                           '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        report['chromium'] = browser.version
        try:
            for case in ('initial', 'loading', 'alternate', 'rules', *CATALOGS, 'cancel', 'reject-mark', 'auto'):
                result = report['cases'][case] = run_case(browser, case, output, asset)
                print(case, 'PASS' if result['success'] else 'FAIL', json.dumps(result['errors']),
                      result['blocked'], result['unhandled'], flush=True)
        finally:
            browser.close()
    report['unchanged'] = digest == hashlib.sha256(subject.read_bytes()).hexdigest() == hashlib.sha256(cache['_assets/logo-_3Tz97HL.js']).hexdigest()
    report['screenshots'] = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(output.glob('*.png'))}
    report['success'] = report['unchanged'] and all(r['success'] for r in report['cases'].values())
    (output / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return 0 if report['success'] else 1


if __name__ == '__main__':
    raise SystemExit(main())
